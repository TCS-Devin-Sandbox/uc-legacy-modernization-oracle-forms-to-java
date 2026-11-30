package com.hrms.employee;

import com.hrms.common.ApiException;
import com.hrms.employee.EmployeeDtos.*;
import com.hrms.security.HrmsUser;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.CannotAcquireLockException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** PKG_EMPLOYEE. History rows share the business transaction (BR-EMP-011 fix). */
@Service
public class EmployeeService {

    static final int MAX_HIRE_DAYS_AHEAD = 90; // BR-EMP-022: form limit (DB trigger allowed 180)
    private static final Set<String> TYPES = Set.of("FULL_TIME", "PART_TIME", "CONTRACT", "INTERN");
    private static final String COLUMNS = """
        emp_id, emp_number, first_name, last_name, email, phone_work, phone_mobile, address_line1, address_line2, city,
        state_province, postal_code, hire_date, termination_date, dept_id, job_id, manager_emp_id, location_code,
        employment_type, employment_status, gender, date_of_birth, marital_status, active_flag""";

    private final JdbcClient db;
    private final Clock clock;
    private final ApplicationEventPublisher events;

    public EmployeeService(JdbcClient db, Clock clock, ApplicationEventPublisher events) {
        this.db = db;
        this.clock = clock;
        this.events = events;
    }

    public EmployeeView get(long empId) {
        return db.sql("select " + COLUMNS + " from hrms.employees where emp_id = ?").param(empId)
            .query(EmployeeView.class).optional().orElseThrow(() -> ApiException.notFound("Employee not found."));
    }

    /** BR-EMP-013 (parameterised, TD-004 fixed) and BR-EMP-028 (ACTIVE by default). */
    public List<EmployeeView> search(SearchCriteria c) {
        StringBuilder sql = new StringBuilder("select " + COLUMNS + " from hrms.employees where employment_status = :status");
        Map<String, Object> p = new LinkedHashMap<>();
        p.put("status", blank(c.employmentStatus()) ? "ACTIVE" : c.employmentStatus());
        if (!blank(c.lastName())) {
            sql.append(" and upper(last_name) like :ln");
            p.put("ln", c.lastName().trim().toUpperCase() + "%");
        }
        if (!blank(c.firstName())) {
            sql.append(" and upper(first_name) like :fn");
            p.put("fn", c.firstName().trim().toUpperCase() + "%");
        }
        if (c.deptId() != null) {
            sql.append(" and dept_id = :dept");
            p.put("dept", c.deptId());
        }
        if (!blank(c.locationCode())) {
            sql.append(" and location_code = :loc");
            p.put("loc", c.locationCode());
        }
        return db.sql(sql.append(" order by last_name, first_name").toString()).params(p).query(EmployeeView.class).list();
    }

    /** BR-EMP-001..010, 025; also the salary/history steps the form path skipped (BR-EMP-026). */
    @Transactional
    public EmployeeView create(EmployeeInput in, HrmsUser user) {
        String deptLocation = activeDepartmentLocation(in.deptId());
        requireActiveJob(in.jobId());
        if (in.managerEmpId() != null) {
            requireActiveManager(in.managerEmpId());
        }
        if (in.hireDate().isAfter(LocalDate.now(clock).plusDays(MAX_HIRE_DAYS_AHEAD))) {
            throw ApiException.badRequest("Hire date cannot be more than " + MAX_HIRE_DAYS_AHEAD + " days in the future.");
        }
        String type = blank(in.employmentType()) ? "FULL_TIME" : in.employmentType();
        if (!TYPES.contains(type)) {
            throw ApiException.badRequest("Invalid employment type.");
        }
        String email = blank(in.email()) ? null : in.email().trim().toLowerCase();
        requireUniqueEmail(email, null);
        long empId = db.sql("select nextval('hrms.seq_employee')").query(Long.class).single();
        String empNumber = "EMP-%06d".formatted(db.sql("select nextval('hrms.seq_emp_number')").query(Long.class).single());
        String location = blank(in.locationCode()) ? deptLocation : in.locationCode();
        db.sql("""
                insert into hrms.employees (emp_id, emp_number, first_name, last_name, email, phone_work, phone_mobile,
                  address_line1, address_line2, city, state_province, postal_code, hire_date, dept_id, job_id, manager_emp_id,
                  location_code, employment_type, employment_status, gender, date_of_birth, marital_status, active_flag, created_by)
                values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'ACTIVE',?,?,?,'Y',?)""")
            .params(empId, empNumber, in.firstName().trim().toUpperCase(), in.lastName().trim().toUpperCase(), email,
                in.phoneWork(), in.phoneMobile(), in.addressLine1(), in.addressLine2(), in.city(), in.stateProvince(),
                in.postalCode(), in.hireDate(), in.deptId(), in.jobId(), in.managerEmpId(), location, type, in.gender(),
                in.dateOfBirth(), in.maritalStatus(), by(user))
            .update();
        if (in.startingSalary() != null) {
            insertSalary(empId, in.hireDate(), in.startingSalary(), "NEW_HIRE", null, user);
        }
        history(empId, "HIRE", in.hireDate(), null, in.deptId(), null, in.jobId(), null, in.managerEmpId(), null, location,
            "NEW_HIRE", user);
        return get(empId);
    }

    @Transactional
    public EmployeeView update(long empId, EmployeeUpdate in, HrmsUser user) {
        EmployeeView cur = lock(empId);
        if (in.jobId() != null) {
            requireActiveJob(in.jobId());
        }
        String email = in.email() == null ? cur.email() : in.email().trim().toLowerCase();
        requireUniqueEmail(email, empId);
        db.sql("""
                update hrms.employees set first_name = ?, last_name = ?, email = ?, phone_work = ?, phone_mobile = ?,
                  address_line1 = ?, address_line2 = ?, city = ?, state_province = ?, postal_code = ?, job_id = ?,
                  employment_type = ?, gender = ?, date_of_birth = ?, marital_status = ?, modified_by = ?, modified_date = ?
                where emp_id = ?""")
            .params(in.firstName() == null ? cur.firstName() : in.firstName().trim().toUpperCase(),
                in.lastName() == null ? cur.lastName() : in.lastName().trim().toUpperCase(), email,
                or(in.phoneWork(), cur.phoneWork()), or(in.phoneMobile(), cur.phoneMobile()),
                or(in.addressLine1(), cur.addressLine1()), or(in.addressLine2(), cur.addressLine2()),
                or(in.city(), cur.city()), or(in.stateProvince(), cur.stateProvince()), or(in.postalCode(), cur.postalCode()),
                in.jobId() == null ? cur.jobId() : in.jobId(), or(in.employmentType(), cur.employmentType()),
                or(in.gender(), cur.gender()), in.dateOfBirth() == null ? cur.dateOfBirth() : in.dateOfBirth(),
                or(in.maritalStatus(), cur.maritalStatus()), by(user), java.sql.Timestamp.valueOf(java.time.LocalDateTime.now(clock)),
                empId)
            .update();
        return get(empId);
    }

    /** BR-EMP-014. */
    @Transactional
    public EmployeeView transfer(long empId, TransferInput in, HrmsUser user) {
        EmployeeView cur = lock(empId);
        if (!"ACTIVE".equals(cur.employmentStatus())) {
            throw ApiException.conflict("Only active employees can be transferred.");
        }
        activeDepartmentLocation(in.newDeptId());
        Long manager = in.newManagerEmpId() == null ? cur.managerEmpId() : in.newManagerEmpId();
        if (in.newManagerEmpId() != null) {
            requireActiveManager(in.newManagerEmpId());
            requireNoReportingCycle(empId, in.newManagerEmpId());
        }
        String location = blank(in.newLocationCode()) ? cur.locationCode() : in.newLocationCode();
        db.sql("update hrms.employees set dept_id = ?, manager_emp_id = ?, location_code = ?, modified_by = ? where emp_id = ?")
            .params(in.newDeptId(), manager, location, by(user), empId).update();
        history(empId, "TRANSFER", in.effectiveDate(), cur.deptId(), in.newDeptId(), cur.jobId(), cur.jobId(),
            cur.managerEmpId(), manager, cur.locationCode(), location, in.reason(), user);
        return get(empId);
    }

    /** BR-EMP-017; pending leave is cancelled by the Leave module via {@link EmployeeTerminatedEvent}. */
    @Transactional
    public EmployeeView terminate(long empId, TerminationInput in, HrmsUser user) {
        EmployeeView cur = lock(empId);
        if ("TERMINATED".equals(cur.employmentStatus())) {
            throw ApiException.conflict("Employee is already terminated.");
        }
        if (in.terminationDate().isBefore(cur.hireDate())) {
            throw ApiException.badRequest("Termination date cannot be before the hire date.");
        }
        db.sql("""
                update hrms.employees set employment_status = 'TERMINATED', active_flag = 'N', termination_date = ?,
                  termination_reason = ?, modified_by = ? where emp_id = ?""")
            .params(in.terminationDate(), in.reason(), by(user), empId).update();
        db.sql("update hrms.salary_records set end_date = ?, active_flag = 'N' where emp_id = ? and end_date is null")
            .params(in.terminationDate(), empId).update();
        db.sql("update hrms.employee_pay_elements set end_date = ?, active_flag = 'N' where emp_id = ? and end_date is null")
            .params(in.terminationDate(), empId).update();
        history(empId, "TERMINATION", in.terminationDate(), cur.deptId(), null, cur.jobId(), null, cur.managerEmpId(), null,
            cur.locationCode(), null, in.reason(), user);
        events.publishEvent(new EmployeeTerminatedEvent(empId, in.terminationDate()));
        return get(empId);
    }

    public List<SalaryRecord> salaryHistory(long empId) {
        get(empId);
        return db.sql("""
                select salary_id, emp_id, effective_date, end_date, base_salary, change_reason, change_pct
                from hrms.salary_records where emp_id = ? order by effective_date desc, salary_id desc""")
            .param(empId).query(SalaryRecord.class).list();
    }

    public List<HistoryEntry> history(long empId) {
        get(empId);
        return db.sql("""
                select h.hist_id, h.emp_id, h.change_type, h.effective_date,
                  concat_ws('; ',
                    case when h.old_dept_id is distinct from h.new_dept_id and h.new_dept_id is not null
                         then 'Department ' || coalesce(od.dept_name || ' → ', '') || nd.dept_name end,
                    case when h.old_job_id is distinct from h.new_job_id and h.new_job_id is not null
                         then 'Job ' || coalesce(oj.job_title || ' → ', '') || nj.job_title end,
                    case when h.new_salary is not null then 'Salary ' || h.new_salary end,
                    h.reason_code) as description,
                  h.created_by
                from hrms.employee_history h
                left join hrms.departments od on od.dept_id = h.old_dept_id
                left join hrms.departments nd on nd.dept_id = h.new_dept_id
                left join hrms.job_titles oj on oj.job_id = h.old_job_id
                left join hrms.job_titles nj on nj.job_id = h.new_job_id
                where h.emp_id = ? order by h.effective_date desc, h.hist_id desc""")
            .param(empId).query(HistoryEntry.class).list();
    }

    public List<EmployeeView> directReports(long managerId) {
        return db.sql("select " + COLUMNS + " from hrms.employees where manager_emp_id = ? and employment_status <> 'TERMINATED' order by last_name, first_name")
            .param(managerId).query(EmployeeView.class).list();
    }

    /** BR-EMP-029: CONNECT BY (depth 10) → recursive CTE. */
    public OrgChartNode orgChart(long rootEmpId) {
        get(rootEmpId);
        record Row(long empId, String name, Long managerEmpId, int level) {
        }
        List<Row> rows = db.sql("""
                with recursive tree as (
                  select emp_id, first_name || ' ' || last_name as name, manager_emp_id, 1 as level
                  from hrms.employees where emp_id = ?
                  union all
                  select e.emp_id, e.first_name || ' ' || e.last_name, e.manager_emp_id, t.level + 1
                  from hrms.employees e join tree t on e.manager_emp_id = t.emp_id
                  where t.level < 10 and e.employment_status <> 'TERMINATED')
                select emp_id, name, manager_emp_id, level from tree order by level, name""")
            .param(rootEmpId).query(Row.class).list();
        Map<Long, OrgChartNode> nodes = new LinkedHashMap<>();
        for (Row r : rows) {
            OrgChartNode node = new OrgChartNode(r.empId(), r.name(), r.managerEmpId(), r.level(), new ArrayList<>());
            nodes.put(r.empId(), node);
            if (r.level() > 1 && nodes.containsKey(r.managerEmpId())) {
                nodes.get(r.managerEmpId()).reports().add(node);
            }
        }
        return nodes.get(rootEmpId);
    }

    // --- helpers ---------------------------------------------------------------------------------------------------

    private EmployeeView lock(long empId) {
        try {
            db.sql("select emp_id from hrms.employees where emp_id = ? for update nowait").param(empId).query(Long.class)
                .optional().orElseThrow(() -> ApiException.notFound("Employee not found."));
        } catch (CannotAcquireLockException e) {
            throw ApiException.conflict("Record is locked by another user.");
        }
        return get(empId);
    }

    private String activeDepartmentLocation(long deptId) {
        return db.sql("select coalesce(location_code, '') from hrms.departments where dept_id = ? and active_flag = 'Y'")
            .param(deptId).query(String.class).optional().map(s -> s.isEmpty() ? null : s)
            .or(() -> {
                throw ApiException.badRequest("Invalid department.");
            }).orElse(null);
    }

    private void requireActiveJob(long jobId) {
        if (db.sql("select count(*) from hrms.job_titles where job_id = ? and active_flag = 'Y'").param(jobId)
            .query(Integer.class).single() == 0) {
            throw ApiException.badRequest("Invalid job title.");
        }
    }

    private void requireActiveManager(long managerId) {
        if (db.sql("select count(*) from hrms.employees where emp_id = ? and employment_status = 'ACTIVE'").param(managerId)
            .query(Integer.class).single() == 0) {
            throw ApiException.badRequest("Manager must be an active employee.");
        }
    }

    /** BR-EMP-003: walk the new manager's chain (max depth 15). */
    private void requireNoReportingCycle(long empId, long managerId) {
        Long current = managerId;
        for (int depth = 0; current != null && depth < 15; depth++) {
            if (current == empId) {
                throw ApiException.badRequest("Circular reporting relationship.");
            }
            current = db.sql("select manager_emp_id from hrms.employees where emp_id = ?").param(current)
                .query(Long.class).optional().orElse(null);
        }
    }

    /** BR-EMP-023. */
    private void requireUniqueEmail(String email, Long exceptEmpId) {
        if (email == null) {
            return;
        }
        int clashes = db.sql("""
                select count(*) from hrms.employees
                where lower(email) = ? and employment_status <> 'TERMINATED' and emp_id <> coalesce(?, -1)""")
            .params(email, exceptEmpId).query(Integer.class).single();
        if (clashes > 0) {
            throw ApiException.conflict("Email address is already used by another employee.");
        }
    }

    private void insertSalary(long empId, LocalDate effective, BigDecimal amount, String reason, BigDecimal changePct, HrmsUser user) {
        db.sql("""
                insert into hrms.salary_records (salary_id, emp_id, effective_date, base_salary, change_reason, change_pct, active_flag, created_by)
                values (nextval('hrms.seq_salary'), ?, ?, ?, ?, ?, 'Y', ?)""")
            .params(empId, effective, amount, reason, changePct, by(user)).update();
    }

    private void history(long empId, String type, LocalDate effective, Long oldDept, Long newDept, Long oldJob, Long newJob,
                         Long oldMgr, Long newMgr, String oldLoc, String newLoc, String reason, HrmsUser user) {
        db.sql("""
                insert into hrms.employee_history (hist_id, emp_id, change_type, effective_date, old_dept_id, new_dept_id,
                  old_job_id, new_job_id, old_manager_id, new_manager_id, old_location, new_location, reason_code, created_by)
                values (nextval('hrms.seq_emp_history'), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""")
            .params(empId, type, effective, oldDept, newDept, oldJob, newJob, oldMgr, newMgr, oldLoc, newLoc,
                reason == null ? null : reason.length() > 30 ? reason.substring(0, 30) : reason, by(user))
            .update();
    }

    static String by(HrmsUser user) {
        String email = user.email();
        return email.length() > 30 ? email.substring(0, 30) : email;
    }

    private static boolean blank(String s) {
        return s == null || s.isBlank();
    }

    private static String or(String value, String current) {
        return value == null ? current : value;
    }
}
