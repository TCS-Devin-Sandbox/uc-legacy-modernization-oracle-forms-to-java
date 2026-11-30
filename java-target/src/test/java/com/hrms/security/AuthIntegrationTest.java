package com.hrms.security;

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
import org.springframework.test.context.ActiveProfiles;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles({"seed", "it"})
@Import(TestcontainersConfig.class)
class AuthIntegrationTest {

    @Autowired
    TestRestTemplate rest;

    @BeforeEach
    void useJdkClient() {
        // HttpURLConnection cannot read 401 responses to streamed POSTs
        rest.getRestTemplate().setRequestFactory(new JdkClientHttpRequestFactory());
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    private ResponseEntity<Map> login(String user, String password) {
        return rest.postForEntity("/api/v1/auth/login", Map.of("username", user, "password", password), Map.class);
    }

    private HttpHeaders bearer(String token) {
        HttpHeaders h = new HttpHeaders();
        h.setBearerAuth(token);
        return h;
    }

    @Test
    void requiresUsernameAndPassword() {
        var res = login("", "");
        assertThat(res.getStatusCode().value()).isEqualTo(400);
        assertThat(res.getBody()).containsEntry("message", "Please enter username and password.");
    }

    @Test
    void terminatedEmployeeCannotLogIn() {
        var res = login("brian.foster@company.com", "Welcome1");
        assertThat(res.getStatusCode().value()).isEqualTo(401);
        assertThat(res.getBody()).containsEntry("message", "Invalid username or password.");
    }

    @Test
    void locksAccountAfterFiveFailures() {
        for (int i = 0; i < 5; i++) {
            assertThat(login("samantha.moore@company.com", "wrong").getStatusCode().value()).isEqualTo(401);
        }
        assertThat(login("samantha.moore@company.com", "Welcome1").getStatusCode().value()).isEqualTo(401);
    }

    @Test
    void emailIsCaseInsensitiveAndMeReturnsPermissions() {
        var res = login("Alex.Taylor@Company.com", "Welcome1");
        assertThat(res.getStatusCode().value()).isEqualTo(200);
        String token = (String) res.getBody().get("token");
        var me = rest.exchange("/api/v1/auth/me", HttpMethod.GET, new HttpEntity<>(bearer(token)), Map.class);
        assertThat(me.getBody().get("permissions")).asList().containsExactly("EMPLOYEE:VIEW", "LEAVE:VIEW", "LEAVE:CREATE");
    }

    @Test
    void changePasswordEnforcesRulesAndChecksCurrentPassword() {
        String token = (String) login("jason.wilson@company.com", "Welcome1").getBody().get("token");
        var weak = rest.exchange("/api/v1/auth/change-password", HttpMethod.POST,
            new HttpEntity<>(Map.of("currentPassword", "Welcome1", "newPassword", "short"), bearer(token)), Map.class);
        assertThat(weak.getBody()).containsEntry("message", "Password must be at least 8 characters.");
        var wrong = rest.exchange("/api/v1/auth/change-password", HttpMethod.POST,
            new HttpEntity<>(Map.of("currentPassword", "nope", "newPassword", "Better123"), bearer(token)), Map.class);
        assertThat(wrong.getBody()).containsEntry("message", "Current password is incorrect.");
        var ok = rest.exchange("/api/v1/auth/change-password", HttpMethod.POST,
            new HttpEntity<>(Map.of("currentPassword", "Welcome1", "newPassword", "Better123"), bearer(token)), Void.class);
        assertThat(ok.getStatusCode().value()).isEqualTo(204);
        assertThat(login("jason.wilson@company.com", "Better123").getStatusCode().value()).isEqualTo(200);
    }

    @Test
    void protectedEndpointsNeedAToken() {
        assertThat(rest.getForEntity("/api/v1/auth/me", Map.class).getStatusCode().value()).isEqualTo(401);
        assertThat(rest.getForEntity("/actuator/health", Map.class).getStatusCode().value()).isEqualTo(200);
    }
}
