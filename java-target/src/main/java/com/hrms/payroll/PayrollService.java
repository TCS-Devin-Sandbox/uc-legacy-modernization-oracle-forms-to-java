package com.hrms.payroll;

import com.hrms.common.ApiException;
import com.hrms.payroll.PayrollDtos.*;
import com.hrms.payroll.TaxCalculator.Bracket;
import com.hrms.security.HrmsUser;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.jdbc.datasource.DataSourceUtils;
import org.springframework.transaction.annotation.Transactional;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Savepoint;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;

/**
 * PKG_PAYROLL. A calculation runs in one transaction (TD-011 fix: no partial runs); each employee gets a savepoint so a
 * failure is recorded as an ERROR detail row and processing continues (BR-PAY-009).
 */
@Service
public class PayrollService {

    private static final Logger log = LoggerFactory.getLogger(PayrollService.class);

    private static final Set<String> RUN_TYPES = Set.of("REGULAR", "SUPPLEMENTAL", "BONUS", "FINAL");
    private static final long BASE_PAY = 1, FED_TAX = 100, STATE_TAX = 101, FICA = 102, MEDICARE = 103;

    private record Period(long periodId, String payFrequency, LocalDate periodStartDate, LocalDate periodEndDate, String status) {
    }

    private record TaxInfo(String filingStatus, int federalAllowances, BigDecimal additionalFedWh, String stateCode) {
    }

    private record Deduction(long elementId, String elementType, String calculationType, BigDecimal amount,
                             BigDecimal percentage, BigDecimal overrideAmount, BigDecimal defaultAmount,
                             BigDecimal defaultPercentage) {
    }

    private final JdbcClient db;
    private final Clock clock;
    private final TaxCalculator tax;
    private final DataSource dataSource;

    public PayrollService(JdbcClient db, Clock clock, TaxCalculator tax, DataSource dataSource) {
        this.db = db;
        this.clock = clock;
        this.tax = tax;
        this.dataSource = dataSource;
    }

    /** BR-PAY-023: newest first. */
    public List<PayPeriodView> periods() {
        return db.sql("select period_id, period_name, period_start_date, period_end_date, pay_date, status from hrms.pay_periods order by period_start_date desc")
            .query(PayPeriodView.class).list();
    }

    public List<PayrollRunView> runs(Long periodId) {
        return db.sql("select " + RUN_COLUMNS + " from hrms.payroll_runs where (cast(? as bigint) is null or period_id = ?) order by run_id desc")
            .params(periodId, periodId).query(PayrollRunView.class).list();
    }

    /** BR-PAY-004/005. */
    @Transactional
    public PayrollRunView createRun(CreateRunInput in, HrmsUser user) {
        Period period = period(in.periodId());
        if ("CLOSED".equals(period.status())) {
            throw ApiException.conflict("Pay period is closed.");
        }
        String type = in.runType() == null ? "REGULAR" : in.runType();
        if (!RUN_TYPES.contains(type)) {
            throw ApiException.badRequest("Invalid run type.");
        }
        long runId = db.sql("select nextval('hrms.seq_payroll_run')").query(Long.class).single();
        db.sql("""
                insert into hrms.payroll_runs (run_id, period_id, run_type, run_date, status, total_gross, total_deductions,
                  total_net, employee_count, error_count, submitted_by, submitted_date, created_by)
                values (?, ?, ?, ?, 'PENDING', 0, 0, 0, 0, 0, ?, ?, ?)""")
            .params(runId, in.periodId(), type, LocalDate.now(clock), by(user), LocalDate.now(clock), by(user)).update();
        return run(runId);
    }

    /** BR-PAY-006 (status enforced here, not only in the form), 007, 009, 018. */
    @Transactional
    public PayrollRunView calculate(long runId, HrmsUser user) {
        PayrollRunView run = lockRun(runId);
        if (!"PENDING".equals(run.status())) {
            throw ApiException.conflict("Only pending runs can be calculated (status: " + run.status() + ").");
        }
        Period period = period(run.periodId());
        List<Long> employees = db.sql("select emp_id from hrms.employees where employment_status = 'ACTIVE' and active_flag = 'Y' order by emp_id")
            .query(Long.class).list();
        int errors = 0;
        for (long empId : employees) {
            try {
                inSavepoint(() -> calculateEmployee(runId, empId, period, by(user)));
            } catch (RuntimeException e) {
                errors++;
                log.warn("Payroll run {} employee {} failed: {}", runId, empId, e.getMessage());
                String message = e instanceof ApiException ? e.getMessage() : e.getClass().getSimpleName() + ": " + e.getMessage();
                db.sql("""
                        insert into hrms.payroll_details (detail_id, run_id, emp_id, element_id, element_type, amount, status, error_message, created_by)
                        values (nextval('hrms.seq_payroll_detail'), ?, ?, ?, 'EARNING', 0, 'ERROR', ?, ?)""")
                    .params(runId, empId, BASE_PAY, message.length() > 500 ? message.substring(0, 500) : message, by(user)).update();
            }
        }
        // BR-PAY-018: deductions exclude BENEFIT rows; net = earnings - (deductions + taxes).
        db.sql("""
                update hrms.payroll_runs r set
                  total_gross = coalesce((select sum(amount) from hrms.payroll_details where run_id = r.run_id and element_type = 'EARNING' and status <> 'ERROR'), 0),
                  total_deductions = coalesce((select sum(abs(amount)) from hrms.payroll_details where run_id = r.run_id and element_type in ('DEDUCTION', 'TAX') and status <> 'ERROR'), 0),
                  employee_count = (select count(distinct emp_id) from hrms.payroll_details where run_id = r.run_id and status <> 'ERROR'),
                  error_count = ?, status = ?, modified_by = ?
                where run_id = ?""")
            .params(errors, errors > 0 ? "ERROR" : "CALCULATED", by(user), runId).update();
        db.sql("update hrms.payroll_runs set total_net = total_gross - total_deductions where run_id = ?").param(runId).update();
        return run(runId);
    }

    /** BR-PAY-019. */
    @Transactional
    public PayrollRunView approve(long runId, HrmsUser user) {
        PayrollRunView run = lockRun(runId);
        if (!"CALCULATED".equals(run.status())) {
            throw ApiException.conflict("Cannot approve run in status: " + run.status());
        }
        db.sql("update hrms.payroll_runs set status = 'APPROVED', approved_by = ?, approved_date = ?, modified_by = ? where run_id = ?")
            .params(by(user), LocalDate.now(clock), by(user), runId).update();
        return run(runId);
    }

    /** BR-PAY-020 fix: status check, reason required and audited. */
    @Transactional
    public PayrollRunView reverse(long runId, String reason, HrmsUser user) {
        PayrollRunView run = lockRun(runId);
        if (!Set.of("CALCULATED", "APPROVED", "ERROR").contains(run.status())) {
            throw ApiException.conflict("Cannot reverse run in status: " + run.status());
        }
        if (reason == null || reason.isBlank()) {
            throw ApiException.badRequest("A reason is required to reverse a payroll run.");
        }
        db.sql("update hrms.payroll_runs set status = 'REVERSED', modified_by = ? where run_id = ?").params(by(user), runId).update();
        db.sql("update hrms.payroll_details set status = 'REVERSED' where run_id = ?").param(runId).update();
        db.sql("""
                insert into hrms.audit_log (audit_id, table_name, record_id, action_type, old_values, new_values, changed_by, changed_date)
                values (nextval('hrms.seq_audit'), 'PAYROLL_RUNS', ?, 'UPDATE', ?, ?, ?, ?)""")
            .params(runId, "status=" + run.status(), "status=REVERSED; reason=" + reason, by(user),
                java.sql.Timestamp.from(clock.instant())).update();
        return run(runId);
    }

    /** BR-PAY-004. */
    @Transactional
    public PayPeriodView closePeriod(long periodId, HrmsUser user) {
        if ("CLOSED".equals(period(periodId).status())) {
            throw ApiException.conflict("Pay period is already closed.");
        }
        db.sql("update hrms.pay_periods set status = 'CLOSED', closed_by = ?, closed_date = ? where period_id = ?")
            .params(by(user), LocalDate.now(clock), periodId).update();
        return periods().stream().filter(p -> p.periodId() == periodId).findFirst().orElseThrow();
    }

    /** One row per employee, amounts positive. */
    public List<PayrollDetailView> details(long runId) {
        run(runId);
        return db.sql("""
                select min(d.detail_id) as detail_id, d.run_id, d.emp_id, e.first_name || ' ' || e.last_name as emp_name,
                  coalesce(sum(d.amount) filter (where d.element_type = 'EARNING'), 0) as gross,
                  coalesce(-sum(d.amount) filter (where d.element_id = 100), 0) as federal_tax,
                  coalesce(-sum(d.amount) filter (where d.element_id = 101), 0) as state_tax,
                  coalesce(-sum(d.amount) filter (where d.element_id = 102), 0) as social_security,
                  coalesce(-sum(d.amount) filter (where d.element_id = 103), 0) as medicare,
                  coalesce(sum(d.amount) filter (where d.element_type in ('EARNING', 'TAX', 'DEDUCTION')), 0) as net,
                  case when bool_or(d.status = 'ERROR') then 'ERROR' when bool_and(d.status = 'REVERSED') then 'REVERSED' else 'CALCULATED' end as status,
                  max(d.error_message) as error_message
                from hrms.payroll_details d join hrms.employees e on e.emp_id = d.emp_id
                where d.run_id = ? group by d.run_id, d.emp_id, e.first_name, e.last_name order by e.last_name, e.first_name""")
            .param(runId).query(PayrollDetailView.class).list();
    }

    /** BR-PAY-022: pay register CSV (formerly UTL_FILE). */
    public String register(long runId) {
        StringBuilder csv = new StringBuilder("EMP_ID,EMPLOYEE,GROSS,FEDERAL_TAX,STATE_TAX,SOCIAL_SECURITY,MEDICARE,NET,STATUS\n");
        for (PayrollDetailView d : details(runId)) {
            csv.append(d.empId()).append(",\"").append(d.empName().replace("\"", "\"\"")).append("\",").append(d.gross()).append(',')
                .append(d.federalTax()).append(',').append(d.stateTax()).append(',').append(d.socialSecurity()).append(',')
                .append(d.medicare()).append(',').append(d.net()).append(',').append(d.status()).append('\n');
        }
        return csv.toString();
    }

    // --- per-employee calculation (calculate_employee_pay) ----------------------------------------------------------

    private void calculateEmployee(long runId, long empId, Period period, String by) {
        int periods = TaxCalculator.periodsPerYear(period.payFrequency());
        BigDecimal annual = db.sql("""
                select base_salary from hrms.salary_records
                where emp_id = ? and effective_date <= ? and (end_date is null or end_date >= ?)
                order by effective_date desc, salary_id desc limit 1""")
            .params(empId, period.periodEndDate(), period.periodEndDate()).query(BigDecimal.class).optional().orElse(BigDecimal.ZERO);
        if (annual.signum() <= 0) {
            throw ApiException.badRequest("No active salary record for employee " + empId);
        }
        BigDecimal gross = annual.divide(BigDecimal.valueOf(periods), 2, java.math.RoundingMode.HALF_UP);
        int year = period.periodStartDate().getYear();
        // BR-PAY-016 fix: YTD comes from earlier runs only, so the current period is not counted twice.
        BigDecimal ytd = db.sql("""
                select coalesce(sum(d.amount), 0) from hrms.payroll_details d
                join hrms.payroll_runs r on r.run_id = d.run_id join hrms.pay_periods p on p.period_id = r.period_id
                where d.emp_id = ? and d.element_type = 'EARNING' and d.status = 'CALCULATED' and r.run_id <> ?
                  and r.status in ('CALCULATED', 'APPROVED', 'PAID') and extract(year from p.period_start_date) = ?""")
            .params(empId, runId, year).query(BigDecimal.class).single();
        TaxInfo info = db.sql("""
                select filing_status, coalesce(federal_allowances, 0) as federal_allowances, additional_fed_wh, state_code
                from hrms.employee_tax_info where emp_id = ? and tax_year = ? and active_flag = 'Y' order by tax_info_id desc limit 1""")
            .params(empId, year).query(TaxInfo.class).optional()
            .orElse(new TaxInfo("SINGLE", 0, BigDecimal.ZERO, null)); // BR-PAY-011
        // Latest table on or before the period year, so a new year keeps running until its brackets are loaded.
        List<Bracket> brackets = db.sql("""
                select bracket_min, bracket_max, tax_rate, base_tax from hrms.tax_brackets
                where filing_status = ? and state_code is null and active_flag = 'Y'
                  and tax_year = (select max(tax_year) from hrms.tax_brackets where tax_year <= ? and filing_status = ? and state_code is null and active_flag = 'Y')
                order by bracket_min""")
            .params(info.filingStatus(), year, info.filingStatus()).query(Bracket.class).list();
        if (brackets.isEmpty()) {
            throw ApiException.badRequest("No federal tax brackets configured up to " + year + " / " + info.filingStatus());
        }
        detail(runId, empId, BASE_PAY, "EARNING", gross, by);
        detail(runId, empId, FED_TAX, "TAX", tax.federal(gross, info.filingStatus(), info.federalAllowances(), info.additionalFedWh(), periods, brackets).negate(), by);
        if (info.stateCode() != null) {
            BigDecimal rate = db.sql("select tax_rate from hrms.tax_brackets where tax_year <= ? and state_code = ? and active_flag = 'Y' order by tax_year desc limit 1")
                .params(year, info.stateCode()).query(BigDecimal.class).optional().orElse(null);
            detail(runId, empId, STATE_TAX, "TAX", tax.state(gross, rate).negate(), by);
        }
        detail(runId, empId, FICA, "TAX", tax.socialSecurity(gross, ytd).negate(), by);
        detail(runId, empId, MEDICARE, "TAX", tax.medicare(gross, ytd).negate(), by);
        // BR-PAY-017: override > flat > percentage of gross; stored negative.
        List<Deduction> deductions = db.sql("""
                select epe.element_id, pe.element_type, pe.calculation_type, epe.amount, epe.percentage, epe.override_amount,
                  pe.default_amount, pe.default_percentage
                from hrms.employee_pay_elements epe join hrms.pay_elements pe on pe.element_id = epe.element_id
                where epe.emp_id = ? and epe.active_flag = 'Y' and pe.element_type in ('DEDUCTION', 'BENEFIT')
                  and epe.effective_date <= ? and (epe.end_date is null or epe.end_date >= ?)
                order by pe.priority_order""")
            .params(empId, period.periodEndDate(), period.periodStartDate()).query(Deduction.class).list();
        for (Deduction d : deductions) {
            BigDecimal amount;
            if (d.overrideAmount() != null) {
                amount = d.overrideAmount();
            } else if ("FLAT".equals(d.calculationType())) {
                amount = d.amount() != null ? d.amount() : d.defaultAmount();
            } else if ("PERCENTAGE".equals(d.calculationType())) {
                BigDecimal pct = d.percentage() != null ? d.percentage() : d.defaultPercentage();
                amount = pct == null ? BigDecimal.ZERO : TaxCalculator.round(gross.multiply(pct).movePointLeft(2));
            } else {
                amount = d.amount() == null ? BigDecimal.ZERO : d.amount();
            }
            if (amount != null && amount.signum() > 0) {
                detail(runId, empId, d.elementId(), d.elementType(), amount.negate(), by);
            }
        }
    }

    private void detail(long runId, long empId, long elementId, String type, BigDecimal amount, String by) {
        if (amount.signum() == 0 && !"EARNING".equals(type)) {
            return;
        }
        db.sql("""
                insert into hrms.payroll_details (detail_id, run_id, emp_id, element_id, element_type, amount, status, created_by)
                values (nextval('hrms.seq_payroll_detail'), ?, ?, ?, ?, ?, 'CALCULATED', ?)""")
            .params(runId, empId, elementId, type, amount, by).update();
    }

    /** The JPA dialect has no nested transactions, so take a JDBC savepoint on the transaction's connection. */
    private void inSavepoint(Runnable work) {
        Connection con = DataSourceUtils.getConnection(dataSource);
        Savepoint sp;
        try {
            sp = con.setSavepoint();
        } catch (SQLException e) {
            throw new IllegalStateException(e);
        }
        try {
            work.run();
            con.releaseSavepoint(sp);
        } catch (RuntimeException e) {
            try {
                con.rollback(sp);
            } catch (SQLException rollback) {
                e.addSuppressed(rollback);
            }
            throw e;
        } catch (SQLException e) {
            throw new IllegalStateException(e);
        }
    }

    // --- helpers ---------------------------------------------------------------------------------------------------

    private static final String RUN_COLUMNS = """
        run_id, period_id, run_type, run_date, status, coalesce(employee_count, 0) as employee_count,
        coalesce(total_gross, 0) as total_gross, coalesce(total_deductions, 0) as total_deductions, coalesce(total_net, 0) as total_net""";

    private PayrollRunView run(long runId) {
        return db.sql("select " + RUN_COLUMNS + " from hrms.payroll_runs where run_id = ?").param(runId)
            .query(PayrollRunView.class).optional().orElseThrow(() -> ApiException.notFound("Payroll run not found."));
    }

    private PayrollRunView lockRun(long runId) {
        db.sql("select run_id from hrms.payroll_runs where run_id = ? for update").param(runId).query(Long.class).optional()
            .orElseThrow(() -> ApiException.notFound("Payroll run not found."));
        return run(runId);
    }

    private Period period(long periodId) {
        return db.sql("select period_id, pay_frequency, period_start_date, period_end_date, status from hrms.pay_periods where period_id = ?")
            .param(periodId).query(Period.class).optional().orElseThrow(() -> ApiException.notFound("Pay period not found."));
    }

    private static String by(HrmsUser user) {
        return user.email().length() > 30 ? user.email().substring(0, 30) : user.email();
    }
}
