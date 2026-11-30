-- The legacy seed inserts explicit ids; move each sequence past the seeded rows so new inserts don't collide.
DO $$
DECLARE
    pair TEXT[];
    max_id BIGINT;
BEGIN
    FOREACH pair SLICE 1 IN ARRAY ARRAY[
        ['seq_department', 'departments', 'dept_id'], ['seq_job_grade', 'job_grades', 'grade_id'],
        ['seq_job_title', 'job_titles', 'job_id'], ['seq_employee', 'employees', 'emp_id'],
        ['seq_emp_history', 'employee_history', 'hist_id'], ['seq_dependent', 'employee_dependents', 'dependent_id'],
        ['seq_emergency_contact', 'emergency_contacts', 'contact_id'], ['seq_salary', 'salary_records', 'salary_id'],
        ['seq_pay_element', 'pay_elements', 'element_id'], ['seq_emp_pay_element', 'employee_pay_elements', 'emp_element_id'],
        ['seq_pay_period', 'pay_periods', 'period_id'], ['seq_payroll_run', 'payroll_runs', 'run_id'],
        ['seq_payroll_detail', 'payroll_details', 'detail_id'], ['seq_tax_bracket', 'tax_brackets', 'bracket_id'],
        ['seq_leave_type', 'leave_types', 'leave_type_id'], ['seq_leave_balance', 'leave_balances', 'balance_id'],
        ['seq_leave_request', 'leave_requests', 'request_id'], ['seq_leave_accrual', 'leave_accrual_log', 'accrual_id'],
        ['seq_holiday', 'holidays', 'holiday_id'], ['seq_review_cycle', 'review_cycles', 'cycle_id'],
        ['seq_perf_review', 'performance_reviews', 'review_id'], ['seq_perf_goal', 'performance_goals', 'goal_id'],
        ['seq_audit', 'audit_log', 'audit_id'], ['seq_notification', 'notification_queue', 'notification_id'],
        ['seq_user_session', 'user_sessions', 'session_id'], ['seq_system_param', 'system_parameters', 'param_id'],
        ['seq_lookup', 'lookup_values', 'lookup_id']]
    LOOP
        EXECUTE format('SELECT max(%I) FROM hrms.%I', pair[3], pair[2]) INTO max_id;
        IF max_id IS NOT NULL THEN
            EXECUTE format('SELECT setval(%L, greatest(%s, (SELECT last_value FROM hrms.%I)))', 'hrms.' || pair[1], max_id, pair[1]);
        END IF;
    END LOOP;
END $$;
