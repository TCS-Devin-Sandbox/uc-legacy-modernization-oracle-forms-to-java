-- Demo only: every seeded employee gets the password "Welcome1" (BCrypt, cost 10).
INSERT INTO hrms.user_credentials (emp_id, password_hash)
SELECT emp_id, '$2a$10$sWOv6bKKH9YbDOVvbGxLcO0K4JjBymiHAW43m/s6EJH5rl8DnrFta' FROM hrms.employees;
