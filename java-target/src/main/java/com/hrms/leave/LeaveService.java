package com.hrms.leave;

import com.hrms.common.ApiException;
import com.hrms.leave.LeaveDtos.*;
import com.hrms.security.HrmsUser;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** PKG_LEAVE. Balances are charged to the start-date year for both the check and the update (BR-LV-010 fix). */
@Service
public class LeaveService {

    static final int MAX_DAYS_IN_PAST = 5;
    private static final BigDecimal HALF = new BigDecimal("0.5");
    private static final String REQUEST_VIEW = """
        select r.request_id, r.emp_id, e.first_name || ' ' || e.last_name as emp_name, r.leave_type_id, t.leave_type_name,
          r.start_date, r.end_date, r.total_days, r.half_day_flag = 'Y' as half_day, r.half_day_period, r.status, r.reason,
          r.approver_emp_id, r.created_date
        from hrms.leave_requests r
        join hrms.employees e on e.emp_id = r.emp_id
        join hrms.leave_types t on t.leave_type_id = r.leave_type_id
        """;

    private record LeaveType(long leaveTypeId, boolean accrues, boolean requiresApproval, long minTenureDays) {
    }

    private record Requester(String employmentStatus, LocalDate hireDate, String locationCode, Long managerEmpId) {
    }

    private record Request(long requestId, long empId, long leaveTypeId, LocalDate startDate, BigDecimal totalDays,
                           String status, Long approverEmpId, boolean accrues) {
    }

    private final JdbcClient db;
    private final Clock clock;

    public LeaveService(JdbcClient db, Clock clock) {
        this.db = db;
        this.clock = clock;
    }

    /** BR-LV-002..012. */
    @Transactional
    public LeaveRequestView submit(LeaveRequestInput in, HrmsUser user) {
        Requester emp = db.sql("select employment_status, hire_date, location_code, manager_emp_id from hrms.employees where emp_id = ?")
            .param(user.empId()).query(Requester.class).optional()
            .filter(e -> "ACTIVE".equals(e.employmentStatus()))
            .orElseThrow(() -> ApiException.badRequest("Employee is not active."));
        LeaveType type = db.sql("""
                select leave_type_id, accrual_flag = 'Y' as accrues, requires_approval = 'Y' as requires_approval,
                  coalesce(min_tenure_days, 0) as min_tenure_days
                from hrms.leave_types where leave_type_id = ? and active_flag = 'Y'""")
            .param(in.leaveTypeId()).query(LeaveType.class).optional()
            .orElseThrow(() -> ApiException.badRequest("Invalid leave type."));
        LocalDate today = LocalDate.now(clock);
        if (emp.hireDate().plusDays(type.minTenureDays()).isAfter(today)) {
            throw ApiException.badRequest("Minimum tenure of " + type.minTenureDays() + " days not met for this leave type.");
        }
        if (in.startDate().isAfter(in.endDate())) {
            throw ApiException.badRequest("Start date must be on or before end date.");
        }
        if (in.startDate().isBefore(today.minusDays(MAX_DAYS_IN_PAST))) {
            throw ApiException.badRequest("Start date cannot be more than " + MAX_DAYS_IN_PAST + " days in the past.");
        }
        if (in.halfDay() && !in.startDate().equals(in.endDate())) {
            throw ApiException.badRequest("A half-day request must start and end on the same day.");
        }
        BigDecimal days = businessDays(in.startDate(), in.endDate(), emp.locationCode());
        if (days.signum() == 0) {
            throw ApiException.badRequest("The selected dates contain no business days.");
        }
        if (in.halfDay()) {
            days = HALF;
        }
        int overlaps = db.sql("""
                select count(*) from hrms.leave_requests
                where emp_id = ? and status in ('PENDING', 'APPROVED') and start_date <= ? and end_date >= ?""")
            .params(user.empId(), in.endDate(), in.startDate()).query(Integer.class).single();
        if (overlaps > 0) {
            throw ApiException.conflict("The request overlaps an existing pending or approved request.");
        }
        int year = in.startDate().getYear();
        if (type.accrues()) {
            ensureBalance(user.empId(), type.leaveTypeId(), year);
            BigDecimal available = db.sql("select available from hrms.leave_balances where emp_id = ? and leave_type_id = ? and calendar_year = ?")
                .params(user.empId(), type.leaveTypeId(), year).query(BigDecimal.class).single();
            if (available.compareTo(days) < 0) {
                throw ApiException.badRequest("Insufficient leave balance. Available: " + available.stripTrailingZeros().toPlainString() + " days.");
            }
        }
        // BR-LV-012 fix: types without approval go straight to APPROVED instead of failing in approve_leave_request.
        String status = type.requiresApproval() ? "PENDING" : "APPROVED";
        long id = db.sql("select nextval('hrms.seq_leave_request')").query(Long.class).single();
        db.sql("""
                insert into hrms.leave_requests (request_id, emp_id, leave_type_id, start_date, end_date, total_days, half_day_flag,
                  half_day_period, status, reason, approver_emp_id, approval_date, created_by, created_date)
                values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""")
            .params(id, user.empId(), type.leaveTypeId(), in.startDate(), in.endDate(), days, in.halfDay() ? "Y" : "N",
                in.halfDay() ? in.halfDayPeriod() : null, status, in.reason(), emp.managerEmpId(),
                "APPROVED".equals(status) ? today : null, by(user), java.sql.Timestamp.from(clock.instant()))
            .update();
        if (type.accrues()) {
            adjust(user.empId(), type.leaveTypeId(), year, "PENDING".equals(status) ? "pending" : "used", days);
        }
        return get(id);
    }

    /** BR-LV-013, plus the approver check the legacy code lacked. */
    @Transactional
    public LeaveRequestView approve(long requestId, HrmsUser user) {
        Request r = decidable(requestId, user, "approved");
        db.sql("update hrms.leave_requests set status = 'APPROVED', approval_date = ?, modified_by = ? where request_id = ?")
            .params(LocalDate.now(clock), by(user), requestId).update();
        if (r.accrues()) {
            adjust(r.empId(), r.leaveTypeId(), r.startDate().getYear(), "pending", r.totalDays().negate());
            adjust(r.empId(), r.leaveTypeId(), r.startDate().getYear(), "used", r.totalDays());
        }
        return get(requestId);
    }

    /** BR-LV-014. */
    @Transactional
    public LeaveRequestView reject(long requestId, String reason, HrmsUser user) {
        Request r = decidable(requestId, user, "rejected");
        db.sql("update hrms.leave_requests set status = 'REJECTED', approval_date = ?, approval_comments = ?, modified_by = ? where request_id = ?")
            .params(LocalDate.now(clock), reason, by(user), requestId).update();
        if (r.accrues()) {
            adjust(r.empId(), r.leaveTypeId(), r.startDate().getYear(), "pending", r.totalDays().negate());
        }
        return get(requestId);
    }

    /** BR-LV-015. */
    @Transactional
    public LeaveRequestView cancel(long requestId, String reason, HrmsUser user) {
        Request r = load(requestId);
        boolean allowed = r.empId() == user.empId() || Long.valueOf(user.empId()).equals(r.approverEmpId())
            || user.can("LEAVE", "APPROVE");
        if (!allowed) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You cannot cancel this request.");
        }
        cancelRequest(r, reason, by(user));
        return get(requestId);
    }

    /** BR-EMP-017/018: terminated employees' pending requests are cancelled and the pending days released. */
    @Transactional
    public void cancelPendingFor(long empId, String reason) {
        db.sql("select request_id from hrms.leave_requests where emp_id = ? and status = 'PENDING'").param(empId)
            .query(Long.class).list().forEach(id -> cancelRequest(load(id), reason, "SYSTEM"));
    }

    public List<LeaveRequestView> myRequests(HrmsUser user) {
        return db.sql(REQUEST_VIEW + " where r.emp_id = ? order by r.start_date desc, r.request_id desc")
            .param(user.empId()).query(LeaveRequestView.class).list();
    }

    public List<LeaveRequestView> pendingApprovals(HrmsUser user) {
        return db.sql(REQUEST_VIEW + " where r.status = 'PENDING' and r.emp_id <> :me and (r.approver_emp_id = :me or :all) order by r.start_date")
            .param("me", user.empId()).param("all", user.can("LEAVE", "APPROVE")).query(LeaveRequestView.class).list();
    }

    /** The user, their direct reports and their peers (same manager). */
    public List<LeaveRequestView> teamCalendar(YearMonth month, HrmsUser user) {
        return db.sql(REQUEST_VIEW + """
                where r.status in ('PENDING', 'APPROVED') and r.start_date <= :last and r.end_date >= :first
                  and (e.emp_id = :me or e.manager_emp_id = :me
                       or e.manager_emp_id = (select manager_emp_id from hrms.employees where emp_id = :me))
                order by r.start_date, r.request_id""")
            .param("me", user.empId()).param("first", month.atDay(1)).param("last", month.atEndOfMonth())
            .query(LeaveRequestView.class).list();
    }

    public List<LeaveBalanceView> balances(HrmsUser user) {
        return db.sql("""
                select b.leave_type_id, t.leave_type_name, b.calendar_year as year, b.opening_balance, b.accrued, b.used,
                  b.adjustment, b.pending, b.available
                from hrms.leave_balances b join hrms.leave_types t on t.leave_type_id = b.leave_type_id
                where b.emp_id = ? and b.calendar_year = ? order by b.leave_type_id""")
            .params(user.empId(), LocalDate.now(clock).getYear()).query(LeaveBalanceView.class).list();
    }

    public BigDecimal previewDays(LocalDate start, LocalDate end, boolean halfDay, HrmsUser user) {
        if (start.isAfter(end)) {
            return BigDecimal.ZERO;
        }
        String location = db.sql("select location_code from hrms.employees where emp_id = ?").param(user.empId())
            .query(String.class).optional().orElse(null);
        BigDecimal days = businessDays(start, end, location);
        return halfDay && days.signum() > 0 ? HALF : days;
    }

    /** BR-LV-005: Mon–Fri minus location or company-wide holidays (observed dates are not derived, TD-023 kept). */
    BigDecimal businessDays(LocalDate start, LocalDate end, String locationCode) {
        Set<LocalDate> holidays = new HashSet<>(db.sql("""
                select holiday_date from hrms.holidays
                where active_flag = 'Y' and holiday_date between ? and ? and (location_code is null or location_code = ?)""")
            .params(start, end, locationCode).query(LocalDate.class).list());
        int days = 0;
        for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1)) {
            if (d.getDayOfWeek() != DayOfWeek.SATURDAY && d.getDayOfWeek() != DayOfWeek.SUNDAY && !holidays.contains(d)) {
                days++;
            }
        }
        return BigDecimal.valueOf(days);
    }

    /** BR-LV-016, idempotent: a (employee, type, date) already in LEAVE_ACCRUAL_LOG is skipped. */
    @Transactional
    public int runMonthlyAccrual(LocalDate accrualDate, String runBy) {
        record Candidate(long empId, long leaveTypeId, BigDecimal accrualRate, BigDecimal maxBalance) {
        }
        List<Candidate> candidates = db.sql("""
                select e.emp_id, t.leave_type_id, t.accrual_rate, t.max_balance
                from hrms.employees e cross join hrms.leave_types t
                where e.employment_status = 'ACTIVE' and t.accrual_flag = 'Y' and t.active_flag = 'Y'
                  and e.hire_date + coalesce(t.min_tenure_days, 0)::int <= ?
                  and not exists (select 1 from hrms.leave_accrual_log l
                                  where l.emp_id = e.emp_id and l.leave_type_id = t.leave_type_id and l.accrual_date = ?)
                order by e.emp_id, t.leave_type_id""")
            .params(accrualDate, accrualDate).query(Candidate.class).list();
        int year = accrualDate.getYear();
        int processed = 0;
        for (Candidate c : candidates) {
            ensureBalance(c.empId(), c.leaveTypeId(), year);
            BigDecimal available = db.sql("select available from hrms.leave_balances where emp_id = ? and leave_type_id = ? and calendar_year = ?")
                .params(c.empId(), c.leaveTypeId(), year).query(BigDecimal.class).single();
            BigDecimal amount = c.accrualRate();
            if (c.maxBalance() != null) {
                amount = amount.min(c.maxBalance().subtract(available)).max(BigDecimal.ZERO);
            }
            if (amount.signum() > 0) {
                adjust(c.empId(), c.leaveTypeId(), year, "accrued", amount);
            }
            db.sql("""
                    insert into hrms.leave_accrual_log (accrual_id, emp_id, leave_type_id, accrual_date, accrual_amount, balance_after, created_by)
                    values (nextval('hrms.seq_leave_accrual'), ?, ?, ?, ?, ?, ?)""")
                .params(c.empId(), c.leaveTypeId(), accrualDate, amount, available.add(amount), runBy).update();
            processed++;
        }
        return processed;
    }

    /** BR-LV-017: remaining balance (excluding pending), capped at CARRYOVER_MAX, becomes next year's opening balance. Re-runs overwrite. */
    @Transactional
    public int processCarryover(int fromYear, String runBy) {
        record Remaining(long empId, long leaveTypeId, BigDecimal amount, Integer expiryMonths) {
        }
        List<Remaining> rows = db.sql("""
                select b.emp_id, b.leave_type_id,
                  least(greatest(b.opening_balance + b.accrued - b.used + b.adjustment, 0), coalesce(t.carryover_max, 0)) as amount,
                  t.carryover_expiry as expiry_months
                from hrms.leave_balances b join hrms.leave_types t on t.leave_type_id = b.leave_type_id
                join hrms.employees e on e.emp_id = b.emp_id
                where b.calendar_year = ? and t.accrual_flag = 'Y' and e.employment_status <> 'TERMINATED'""")
            .param(fromYear).query(Remaining.class).list();
        for (Remaining r : rows) {
            ensureBalance(r.empId(), r.leaveTypeId(), fromYear + 1);
            LocalDate expiry = r.expiryMonths() == null ? null : LocalDate.of(fromYear + 1, 1, 1).plusMonths(r.expiryMonths()).minusDays(1);
            db.sql("""
                    update hrms.leave_balances set opening_balance = ?, carryover_from_prev = ?, carryover_expiry_dt = ?, modified_by = ?
                    where emp_id = ? and leave_type_id = ? and calendar_year = ?""")
                .params(r.amount(), r.amount(), expiry, runBy, r.empId(), r.leaveTypeId(), fromYear + 1).update();
        }
        return rows.size();
    }

    /** BR-LV-018 fix (TD-012): only the unused part of the carryover expires, and only once. */
    @Transactional
    public int expireCarryover(LocalDate asOf, String runBy) {
        return db.sql("""
                update hrms.leave_balances
                set adjustment = adjustment - greatest(carryover_from_prev - used, 0), carryover_from_prev = 0, modified_by = ?
                where carryover_expiry_dt <= ? and carryover_from_prev > 0""")
            .params(runBy, asOf).update();
    }

    // --- helpers ---------------------------------------------------------------------------------------------------

    private LeaveRequestView get(long requestId) {
        return db.sql(REQUEST_VIEW + " where r.request_id = ?").param(requestId).query(LeaveRequestView.class).single();
    }

    private Request load(long requestId) {
        return db.sql("""
                select r.request_id, r.emp_id, r.leave_type_id, r.start_date, r.total_days, r.status, r.approver_emp_id,
                  t.accrual_flag = 'Y' as accrues
                from hrms.leave_requests r join hrms.leave_types t on t.leave_type_id = r.leave_type_id
                where r.request_id = ? for update of r""")
            .param(requestId).query(Request.class).optional()
            .orElseThrow(() -> ApiException.notFound("Leave request not found."));
    }

    private Request decidable(long requestId, HrmsUser user, String verb) {
        Request r = load(requestId);
        if (r.empId() == user.empId()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You cannot decide your own leave request.");
        }
        if (!Long.valueOf(user.empId()).equals(r.approverEmpId()) && !user.can("LEAVE", "APPROVE")) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the employee's manager can decide this request.");
        }
        if (!"PENDING".equals(r.status())) {
            throw ApiException.conflict("Only pending requests can be " + verb + ".");
        }
        return r;
    }

    private void cancelRequest(Request r, String reason, String by) {
        if (!"PENDING".equals(r.status()) && !"APPROVED".equals(r.status())) {
            throw ApiException.conflict("Only pending or approved requests can be cancelled.");
        }
        db.sql("update hrms.leave_requests set status = 'CANCELLED', cancel_reason = ?, cancelled_date = ?, modified_by = ? where request_id = ?")
            .params(reason, LocalDate.now(clock), by, r.requestId()).update();
        if (r.accrues()) {
            adjust(r.empId(), r.leaveTypeId(), r.startDate().getYear(), "PENDING".equals(r.status()) ? "pending" : "used",
                r.totalDays().negate());
        }
    }

    private void ensureBalance(long empId, long leaveTypeId, int year) {
        db.sql("""
                insert into hrms.leave_balances (balance_id, emp_id, leave_type_id, calendar_year, created_by)
                select nextval('hrms.seq_leave_balance'), ?, ?, ?, 'SYSTEM'
                where not exists (select 1 from hrms.leave_balances where emp_id = ? and leave_type_id = ? and calendar_year = ?)""")
            .params(empId, leaveTypeId, year, empId, leaveTypeId, year).update();
    }

    private void adjust(long empId, long leaveTypeId, int year, String column, BigDecimal delta) {
        ensureBalance(empId, leaveTypeId, year);
        // column is one of a fixed set of internal names, never user input
        db.sql("update hrms.leave_balances set " + column + " = " + column + " + ? where emp_id = ? and leave_type_id = ? and calendar_year = ?")
            .params(delta, empId, leaveTypeId, year).update();
    }

    private static String by(HrmsUser user) {
        return user.email().length() > 30 ? user.email().substring(0, 30) : user.email();
    }
}
