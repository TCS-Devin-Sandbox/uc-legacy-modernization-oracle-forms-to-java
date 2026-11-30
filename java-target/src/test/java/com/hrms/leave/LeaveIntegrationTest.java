package com.hrms.leave;

import com.hrms.TestcontainersConfig;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles({"seed", "it"})
@Import(TestcontainersConfig.class)
class LeaveIntegrationTest {

    private static final String ADMIN = "james.richardson@company.com";
    private static final String MANAGER = "patricia.williams@company.com"; // emp 10, manager of 11 and 12
    private static final String DAVID = "david.martinez@company.com";     // emp 11
    private static final String EMILY = "emily.johnson@company.com";      // emp 12

    @Autowired
    TestRestTemplate rest;
    @Autowired
    JdbcClient db;
    @Autowired
    LeaveService leave;

    @BeforeEach
    void useJdkClient() {
        rest.getRestTemplate().setRequestFactory(new JdkClientHttpRequestFactory());
    }

    @Test
    void halfDayMustBeASingleDay() {
        var res = post(DAVID, "/api/v1/leave/requests", request("2024-09-02", "2024-09-03", true));
        assertThat(res.getStatusCode().value()).isEqualTo(400);
        assertThat(res.getBody()).containsEntry("message", "A half-day request must start and end on the same day.");
    }

    @Test
    void onlyTheManagerApprovesAndOverlapsAreRejected() {
        var submitted = post(DAVID, "/api/v1/leave/requests", request("2024-09-09", "2024-09-10", false));
        assertThat(submitted.getStatusCode().value()).isEqualTo(201);
        assertThat(submitted.getBody()).containsEntry("status", "PENDING").containsEntry("approverEmpId", 10);
        Object id = submitted.getBody().get("requestId");

        assertThat(post(DAVID, "/api/v1/leave/requests", request("2024-09-10", "2024-09-11", false)).getStatusCode().value())
            .isEqualTo(409);
        assertThat(post(DAVID, "/api/v1/leave/requests/" + id + "/approve", Map.of()).getStatusCode().value()).isEqualTo(403);
        assertThat(post(EMILY, "/api/v1/leave/requests/" + id + "/approve", Map.of()).getStatusCode().value()).isEqualTo(403);
        assertThat(post(MANAGER, "/api/v1/leave/requests/" + id + "/approve", Map.of()).getBody()).containsEntry("status", "APPROVED");
        assertThat(post(MANAGER, "/api/v1/leave/requests/" + id + "/approve", Map.of()).getStatusCode().value()).isEqualTo(409);
    }

    @Test
    void terminationCancelsPendingLeaveAndReleasesTheBalance() {
        var submitted = post(EMILY, "/api/v1/leave/requests", request("2024-10-07", "2024-10-08", false));
        assertThat(pending(12)).isEqualByComparingTo("2");
        var terminated = post(ADMIN, "/api/v1/employees/12/terminate", Map.of("terminationDate", "2024-09-30", "reason", "RESIGNATION"));
        assertThat(terminated.getBody()).containsEntry("employmentStatus", "TERMINATED");
        assertThat(db.sql("select status from hrms.leave_requests where request_id = ?").param(submitted.getBody().get("requestId"))
            .query(String.class).single()).isEqualTo("CANCELLED");
        assertThat(pending(12)).isEqualByComparingTo("0");
    }

    @Test
    void monthlyAccrualIsIdempotent() {
        LocalDate date = LocalDate.of(2024, 3, 1);
        assertThat(leave.runMonthlyAccrual(date, "TEST")).isPositive();
        assertThat(leave.runMonthlyAccrual(date, "TEST")).isZero();
    }

    @Test
    void carryoverExpiresOnlyTheUnusedPartOnce() {
        db.sql("""
                update hrms.leave_balances set carryover_from_prev = 5, used = 2, adjustment = 0, carryover_expiry_dt = date '2025-03-31'
                where emp_id = 11 and leave_type_id = 1 and calendar_year = 2025""").update();
        leave.expireCarryover(LocalDate.of(2025, 4, 1), "TEST");
        leave.expireCarryover(LocalDate.of(2025, 4, 1), "TEST");
        assertThat(db.sql("select adjustment from hrms.leave_balances where emp_id = 11 and leave_type_id = 1 and calendar_year = 2025")
            .query(BigDecimal.class).single()).isEqualByComparingTo("-3");
    }

    private BigDecimal pending(long empId) {
        return db.sql("select pending from hrms.leave_balances where emp_id = ? and leave_type_id = 1 and calendar_year = 2024")
            .param(empId).query(BigDecimal.class).single();
    }

    private static Map<String, Object> request(String start, String end, boolean halfDay) {
        return Map.of("leaveTypeId", 1, "startDate", start, "endDate", end, "halfDay", halfDay, "reason", "test");
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    private ResponseEntity<Map> post(String user, String path, Object body) {
        Map login = rest.postForObject("/api/v1/auth/login", Map.of("username", user, "password", "Welcome1"), Map.class);
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth((String) login.get("token"));
        return rest.exchange(path, HttpMethod.POST, new HttpEntity<>(body, headers), Map.class);
    }
}
