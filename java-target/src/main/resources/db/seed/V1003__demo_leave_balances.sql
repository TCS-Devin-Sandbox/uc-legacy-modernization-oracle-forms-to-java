-- Demo only: the legacy seed has no leave balances. Give active employees opening PTO/SICK balances for 2024 to the current year.
INSERT INTO hrms.leave_balances (balance_id, emp_id, leave_type_id, calendar_year, opening_balance, created_by)
SELECT nextval('hrms.seq_leave_balance'), e.emp_id, t.leave_type_id, y.year,
       CASE t.leave_type_code WHEN 'PTO' THEN 15 ELSE 10 END, 'SEED'
FROM hrms.employees e
CROSS JOIN hrms.leave_types t
CROSS JOIN generate_series(2024, CAST(EXTRACT(YEAR FROM CURRENT_DATE) AS INTEGER)) AS y(year)
WHERE e.employment_status = 'ACTIVE' AND t.leave_type_code IN ('PTO', 'SICK');
