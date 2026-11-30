-- Demo only: the legacy seed has no pay periods or W-4 data.
-- Monthly periods from Jan 2024 to the current year; pay date = period end, moved back to Friday on weekends (BR-PAY-003).
INSERT INTO hrms.pay_periods (period_id, period_name, pay_frequency, period_start_date, period_end_date, pay_date, status, created_by)
SELECT nextval('hrms.seq_pay_period'), to_char(m, 'FMMonth YYYY'), 'MONTHLY', m::date, (m + interval '1 month - 1 day')::date,
       CASE extract(isodow FROM (m + interval '1 month - 1 day'))
           WHEN 6 THEN (m + interval '1 month - 2 day')::date
           WHEN 7 THEN (m + interval '1 month - 3 day')::date
           ELSE (m + interval '1 month - 1 day')::date END,
       'OPEN', 'SEED'
FROM generate_series(date '2024-01-01', date_trunc('year', CURRENT_DATE) + interval '11 month', interval '1 month') AS m
ORDER BY m;

-- W-4: SINGLE, no allowances, state taken from the work location.
INSERT INTO hrms.employee_tax_info (tax_info_id, emp_id, tax_year, filing_status, federal_allowances, state_allowances, state_code, active_flag, created_by)
SELECT row_number() OVER (ORDER BY e.emp_id, y.year), e.emp_id, y.year, 'SINGLE', 0, 0, l.state_province, 'Y', 'SEED'
FROM hrms.employees e
JOIN hrms.locations l ON l.location_code = e.location_code
CROSS JOIN generate_series(2024, CAST(EXTRACT(YEAR FROM CURRENT_DATE) AS INTEGER)) AS y(year)
WHERE e.employment_status = 'ACTIVE';
