-- Demo only: the legacy seed has no review cycles. One OPEN 2024 annual cycle with reviews for every active employee
-- who has a manager (same rule as generate_reviews_for_cycle, BR-PRF-002).
INSERT INTO hrms.review_cycles (cycle_id, cycle_name, cycle_year, start_date, end_date, self_review_due, manager_review_due, status, created_by)
VALUES (nextval('hrms.seq_review_cycle'), '2024 Annual Review', 2024, DATE '2024-01-01', DATE '2024-12-31',
        DATE '2024-11-15', DATE '2024-12-15', 'OPEN', 'SEED');

INSERT INTO hrms.performance_reviews (review_id, cycle_id, emp_id, reviewer_emp_id, review_type, status, created_by)
SELECT nextval('hrms.seq_perf_review'), c.cycle_id, e.emp_id, e.manager_emp_id, 'ANNUAL', 'NOT_STARTED', 'SEED'
FROM hrms.employees e CROSS JOIN hrms.review_cycles c
WHERE e.employment_status = 'ACTIVE' AND e.manager_emp_id IS NOT NULL AND c.cycle_year = 2024
ORDER BY e.emp_id;
