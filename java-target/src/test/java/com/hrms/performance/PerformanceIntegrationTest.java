package com.hrms.performance;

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

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles({"seed", "it"})
@Import(TestcontainersConfig.class)
class PerformanceIntegrationTest {

    private static final String EMPLOYEE = "david.martinez@company.com"; // emp 11
    private static final String MANAGER = "patricia.williams@company.com"; // emp 10

    @Autowired
    TestRestTemplate rest;
    @Autowired
    JdbcClient db;

    @BeforeEach
    void useJdkClient() {
        rest.getRestTemplate().setRequestFactory(new JdkClientHttpRequestFactory());
    }

    @Test
    void reviewLifecycleWithGoals() {
        long reviewId = db.sql("select review_id from hrms.performance_reviews where emp_id = 11").query(Long.class).single();
        String base = "/api/v1/performance/reviews/" + reviewId;

        assertThat(call(MANAGER, HttpMethod.POST, base + "/manager-review", Map.of("rating", 4, "text", "x")).getStatusCode().value()).isEqualTo(409);
        assertThat(call(EMPLOYEE, HttpMethod.POST, "/api/v1/performance/goals",
            Map.of("reviewId", reviewId, "goalTitle", "Ship", "goalCategory", "BUSINESS", "weightPct", 70)).getStatusCode().value()).isEqualTo(201);
        var tooHeavy = call(EMPLOYEE, HttpMethod.POST, "/api/v1/performance/goals",
            Map.of("reviewId", reviewId, "goalTitle", "More", "goalCategory", "DEVELOPMENT", "weightPct", 40));
        assertThat(tooHeavy.getBody()).containsEntry("message", "Goal weights cannot exceed 100% (currently 70%).");

        assertThat(call(EMPLOYEE, HttpMethod.POST, base + "/self-assessment", Map.of("text", "Did well")).getBody())
            .containsEntry("status", "MANAGER_REVIEW");
        assertThat(call(EMPLOYEE, HttpMethod.POST, base + "/manager-review", Map.of("rating", 5, "text", "x")).getStatusCode().value()).isEqualTo(403);
        assertThat(call(MANAGER, HttpMethod.POST, base + "/manager-review", Map.of("rating", 5.5, "text", "x")).getStatusCode().value()).isEqualTo(400);
        assertThat(call(MANAGER, HttpMethod.POST, base + "/manager-review", Map.of("rating", 3.6, "text", "Strong year")).getBody())
            .containsEntry("status", "COMPLETED").containsEntry("ratingLabel", "Exceeds Expectations");
        assertThat(call(EMPLOYEE, HttpMethod.POST, base + "/acknowledge", Map.of("text", "Thanks")).getBody())
            .containsEntry("status", "ACKNOWLEDGED");
    }

    @Test
    void ratingLabels() {
        assertThat(PerformanceService.ratingLabel(new java.math.BigDecimal("4.5"))).isEqualTo("Exceptional");
        assertThat(PerformanceService.ratingLabel(new java.math.BigDecimal("2.5"))).isEqualTo("Meets Expectations");
        assertThat(PerformanceService.ratingLabel(new java.math.BigDecimal("1.4"))).isEqualTo("Unsatisfactory");
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    private ResponseEntity<Map> call(String user, HttpMethod method, String path, Object body) {
        Map login = rest.postForObject("/api/v1/auth/login", Map.of("username", user, "password", "Welcome1"), Map.class);
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth((String) login.get("token"));
        return rest.exchange(path, method, new HttpEntity<>(body, headers), Map.class);
    }
}
