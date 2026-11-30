-- BR-SEC-005/006/007: the legacy schema stores no credentials. BCrypt hashes, failed-login counter and lockout.
CREATE TABLE hrms.user_credentials (
    emp_id                BIGINT       PRIMARY KEY REFERENCES hrms.employees (emp_id),
    password_hash         VARCHAR(100) NOT NULL,
    failed_attempts       INTEGER      NOT NULL DEFAULT 0,
    locked_until          TIMESTAMP,
    password_changed_date TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Oracle DATE keeps the time of day; session expiry needs it. E-mail usernames can exceed 30 characters.
ALTER TABLE hrms.user_sessions
    ALTER COLUMN login_time TYPE TIMESTAMP,
    ALTER COLUMN logout_time TYPE TIMESTAMP,
    ALTER COLUMN username TYPE VARCHAR(100);
