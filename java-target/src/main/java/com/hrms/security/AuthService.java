package com.hrms.security;

import com.hrms.common.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/** PKG_SECURITY.authenticate / logout / is_session_valid / change_password. */
@Service
public class AuthService {

    static final String INVALID = "Invalid username or password.";

    private final JdbcClient db;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final Clock clock;
    private final int maxFailedAttempts;
    private final Duration lockout;

    public AuthService(JdbcClient db, PasswordEncoder encoder, JwtService jwt, Clock clock,
                       @Value("${hrms.security.max-failed-attempts}") int maxFailedAttempts,
                       @Value("${hrms.security.lockout-minutes}") long lockoutMinutes) {
        this.db = db;
        this.encoder = encoder;
        this.jwt = jwt;
        this.clock = clock;
        this.maxFailedAttempts = maxFailedAttempts;
        this.lockout = Duration.ofMinutes(lockoutMinutes);
    }

    public record LoginResult(String token, CurrentUser user) {
    }

    public record CurrentUser(long empId, String email, String displayName, int gradeId, List<String> permissions) {
        static CurrentUser of(HrmsUser u) {
            return new CurrentUser(u.empId(), u.email(), u.displayName(), u.gradeId(), u.permissions());
        }
    }

    private record Account(long empId, String email, String firstName, String lastName, int gradeId) {
    }

    private record Credentials(String passwordHash, int failedAttempts, Timestamp lockedUntil) {
    }

    /** BR-SEC-001..008; the password is now verified (BR-SEC-005) and repeated failures lock the account (BR-SEC-007). */
    @Transactional(noRollbackFor = ApiException.class)
    public LoginResult login(String username, String password, String ipAddress) {
        if (username == null || username.isBlank() || password == null || password.isBlank()) {
            throw ApiException.badRequest("Please enter username and password.");
        }
        Account account = db.sql("""
                select e.emp_id, e.email, e.first_name, e.last_name, jt.grade_id
                from hrms.employees e join hrms.job_titles jt on jt.job_id = e.job_id
                where lower(e.email) = lower(:email) and e.employment_status = 'ACTIVE'
                order by e.emp_id limit 1""")
            .param("email", username.trim()).query(Account.class).optional()
            .orElseThrow(AuthService::invalid);
        Credentials cred = db.sql("select password_hash, failed_attempts, locked_until from hrms.user_credentials where emp_id = ?")
            .param(account.empId()).query(Credentials.class).optional()
            .orElseThrow(AuthService::invalid);
        LocalDateTime now = LocalDateTime.now(clock);
        if (cred.lockedUntil() != null && cred.lockedUntil().toLocalDateTime().isAfter(now)) {
            throw invalid();
        }
        if (!encoder.matches(password, cred.passwordHash())) {
            int failures = cred.failedAttempts() + 1;
            boolean lock = failures >= maxFailedAttempts;
            db.sql("update hrms.user_credentials set failed_attempts = ?, locked_until = ? where emp_id = ?")
                .params(lock ? 0 : failures, lock ? Timestamp.valueOf(now.plus(lockout)) : null, account.empId()).update();
            throw invalid();
        }
        db.sql("update hrms.user_credentials set failed_attempts = 0, locked_until = null where emp_id = ?")
            .param(account.empId()).update();
        long sessionId = db.sql("select nextval('hrms.seq_user_session')").query(Long.class).single();
        db.sql("""
                insert into hrms.user_sessions (session_id, emp_id, username, login_time, ip_address, forms_module, session_status)
                values (?, ?, ?, ?, ?, 'WEB', 'ACTIVE')""")
            .params(sessionId, account.empId(), account.email(), Timestamp.valueOf(now), ipAddress).update();
        HrmsUser user = toUser(account, sessionId);
        return new LoginResult(jwt.issue(account.empId(), sessionId, clock.instant()), CurrentUser.of(user));
    }

    /** BR-SEC-009/010: session row ACTIVE and within 30 minutes of login; employee still active. */
    public Optional<HrmsUser> resolveSession(long empId, Long sessionId) {
        if (sessionId == null) {
            return Optional.empty();
        }
        LocalDateTime earliestLogin = LocalDateTime.now(clock).minus(jwt.ttl());
        boolean active = db.sql("""
                select count(*) from hrms.user_sessions
                where session_id = ? and emp_id = ? and session_status = 'ACTIVE' and login_time > ?""")
            .params(sessionId, empId, Timestamp.valueOf(earliestLogin)).query(Integer.class).single() > 0;
        if (!active) {
            return Optional.empty();
        }
        return db.sql("""
                select e.emp_id, e.email, e.first_name, e.last_name, jt.grade_id
                from hrms.employees e join hrms.job_titles jt on jt.job_id = e.job_id
                where e.emp_id = ? and e.employment_status = 'ACTIVE'""")
            .param(empId).query(Account.class).optional().map(a -> toUser(a, sessionId));
    }

    /** BR-SEC-011. */
    public void logout(HrmsUser user) {
        db.sql("update hrms.user_sessions set session_status = 'LOGGED_OUT', logout_time = ? where session_id = ?")
            .params(Timestamp.valueOf(LocalDateTime.now(clock)), user.sessionId()).update();
    }

    /** BR-SEC-017 rules; unlike the legacy stub, the current password is checked and the new hash stored. */
    @Transactional
    public void changePassword(HrmsUser user, String currentPassword, String newPassword) {
        String hash = db.sql("select password_hash from hrms.user_credentials where emp_id = ?")
            .param(user.empId()).query(String.class).single();
        if (currentPassword == null || !encoder.matches(currentPassword, hash)) {
            throw ApiException.badRequest("Current password is incorrect.");
        }
        List<String> problems = passwordProblems(newPassword);
        if (!problems.isEmpty()) {
            throw ApiException.badRequest(problems.get(0));
        }
        db.sql("update hrms.user_credentials set password_hash = ?, password_changed_date = ? where emp_id = ?")
            .params(encoder.encode(newPassword), Timestamp.valueOf(LocalDateTime.now(clock)), user.empId()).update();
    }

    static List<String> passwordProblems(String password) {
        List<String> problems = new ArrayList<>();
        String p = password == null ? "" : password;
        if (p.length() < 8) {
            problems.add("Password must be at least 8 characters.");
        }
        if (p.chars().noneMatch(Character::isUpperCase)) {
            problems.add("Password must contain at least one uppercase letter.");
        }
        if (p.chars().noneMatch(Character::isDigit)) {
            problems.add("Password must contain at least one digit.");
        }
        return problems;
    }

    private static HrmsUser toUser(Account a, long sessionId) {
        return new HrmsUser(a.empId(), a.email(), a.firstName() + " " + a.lastName(), a.gradeId(), sessionId,
            Permissions.forGrade(a.gradeId()));
    }

    private static ApiException invalid() {
        return new ApiException(HttpStatus.UNAUTHORIZED, INVALID);
    }
}
