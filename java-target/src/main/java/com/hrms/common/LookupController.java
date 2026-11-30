package com.hrms.common;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;

/** Forms LOVs (LOV_DEPARTMENTS, LOV_JOB_TITLES, locations, leave types) in one call. */
@RestController
@RequestMapping("/api/v1/lookups")
public class LookupController {

    public record Department(long deptId, String code, String name, String locationCode, boolean active) {
    }

    public record JobTitle(long jobId, String code, String title, int gradeId, boolean active) {
    }

    public record Location(String code, String name, String state) {
    }

    public record LeaveType(long leaveTypeId, String code, String name, boolean accrues, BigDecimal accrualRate,
                            BigDecimal maxBalance, boolean requiresApproval, long minTenureDays) {
    }

    public record Lookups(List<Department> departments, List<JobTitle> jobTitles, List<Location> locations, List<LeaveType> leaveTypes) {
    }

    private final JdbcClient db;

    public LookupController(JdbcClient db) {
        this.db = db;
    }

    @GetMapping
    public Lookups lookups() {
        return new Lookups(
            db.sql("select dept_id, dept_code as code, dept_name as name, location_code, active_flag = 'Y' as active from hrms.departments order by dept_name")
                .query(Department.class).list(),
            db.sql("select job_id, job_code as code, job_title as title, grade_id, active_flag = 'Y' as active from hrms.job_titles order by job_title")
                .query(JobTitle.class).list(),
            db.sql("select location_code as code, location_name as name, state_province as state from hrms.locations where active_flag = 'Y' order by location_name")
                .query(Location.class).list(),
            db.sql("""
                    select leave_type_id, leave_type_code as code, leave_type_name as name, accrual_flag = 'Y' as accrues,
                      accrual_rate, max_balance, requires_approval = 'Y' as requires_approval, coalesce(min_tenure_days, 0) as min_tenure_days
                    from hrms.leave_types where active_flag = 'Y' order by leave_type_id""")
                .query(LeaveType.class).list());
    }
}
