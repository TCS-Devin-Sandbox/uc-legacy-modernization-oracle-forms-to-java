package com.hrms.equivalence;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.jdbc.core.JdbcTemplate;

import java.io.IOException;
import java.math.BigDecimal;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Runs scenario actions against the modern REST API (/api/v1) and returns results with snake_case keys,
 * so they compare directly with the legacy PL/SQL field names used in the YAML.
 */
final class ScenarioDriver {

    /** Modules whose REST API is migrated; scenarios for other modules are skipped. */
    static final Set<String> MIGRATED_MODULES = Set.of("security", "employee", "leave", "payroll");

    static final String DEMO_PASSWORD = "Welcome1";
    private static final long ADMIN_EMP_ID = 1;

    private final HttpClient http = HttpClient.newHttpClient();
    private final ObjectMapper json = new ObjectMapper();
    private final String baseUrl;
    private final JdbcTemplate jdbc;
    private final Map<Long, String> tokens = new HashMap<>();
    private final Map<String, BigDecimal> lastUsed = new HashMap<>();
    private final Map<Object, Long> requestOwner = new HashMap<>();

    ScenarioDriver(String baseUrl, JdbcTemplate jdbc) {
        this.baseUrl = baseUrl;
        this.jdbc = jdbc;
    }

    Map<String, Object> run(String module, String action, Map<String, Object> in) {
        return switch (module + ":" + action) {
            case "security:login" -> login(in);
            case "security:logout" -> logout(in);
            case "security:check_permission" -> checkPermission(in);
            case "employee:create" -> call(admin(), "POST", "/employees", camel(in));
            case "employee:read" -> call(admin(), "GET", "/employees/" + in.get("emp_id"), null);
            case "employee:transfer" -> call(admin(), "POST", "/employees/" + in.get("emp_id") + "/transfer", camel(in));
            case "employee:terminate" -> call(admin(), "POST", "/employees/" + in.get("emp_id") + "/terminate", camel(in));
            case "employee:search" -> search(in);
            case "leave:submit" -> submitLeave(in);
            case "leave:approve" -> call(as(id(in, "approver_emp_id")), "POST",
                "/leave/requests/" + in.get("request_id") + "/approve", Map.of());
            case "leave:cancel" -> call(as(requestOwner.getOrDefault(in.get("request_id").toString(), ADMIN_EMP_ID)), "POST",
                "/leave/requests/" + in.get("request_id") + "/cancel", Map.of("reason", in.getOrDefault("reason", "")));
            case "leave:get_balance" -> balance(in);
            case "payroll:create_run" -> call(admin(), "POST", "/payroll/runs", camel(in));
            case "payroll:calculate" -> call(admin(), "POST", "/payroll/runs/" + in.get("run_id") + "/calculate", Map.of());
            case "payroll:approve" -> call(admin(), "POST", "/payroll/runs/" + in.get("run_id") + "/approve", Map.of());
            case "payroll:get_employee_pay" -> employeePay(in);
            default -> throw new IllegalArgumentException("No driver for action " + module + ":" + action);
        };
    }

    // --- security -------------------------------------------------------------------------------------------------

    private Map<String, Object> login(Map<String, Object> in) {
        Response res = send(null, "POST", "/auth/login", Map.of("username", in.get("username"), "password", in.get("password")));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("success", res.ok());
        if (res.ok()) {
            String token = (String) res.map().get("token");
            out.put("session_id", token);
            out.put("session_valid", send(token, "GET", "/auth/me", null).ok());
        } else {
            out.put("session_valid", false);
            out.put("error", res.map().get("message"));
        }
        return out;
    }

    private Map<String, Object> logout(Map<String, Object> in) {
        String token = (String) in.get("session_id");
        Response res = send(token, "POST", "/auth/logout", null);
        return Map.of("logout_status", res.status(), "session_valid", send(token, "GET", "/auth/me", null).ok());
    }

    private Map<String, Object> checkPermission(Map<String, Object> in) {
        Response me = send(as(id(in, "emp_id")), "GET", "/auth/me", null);
        Object permissions = me.map().get("permissions");
        String wanted = in.get("module") + ":" + in.get("action");
        return Map.of("has_permission", permissions instanceof List<?> l && l.contains(wanted));
    }

    // --- employee / leave / payroll -------------------------------------------------------------------------------

    private Map<String, Object> search(Map<String, Object> in) {
        Response res = send(admin(), "GET", "/employees?lastName=" + URLEncoder.encode(in.get("name").toString(), StandardCharsets.UTF_8), null);
        List<?> results = res.ok() && res.body() instanceof List<?> l ? l : List.of();
        return Map.of("count", results.size(), "results", results);
    }

    private Map<String, Object> submitLeave(Map<String, Object> in) {
        long emp = id(in, "emp_id");
        Map<String, Object> body = new LinkedHashMap<>(camel(in));
        body.remove("empId");
        body.remove("halfDayFlag");
        body.put("halfDay", "Y".equals(in.get("half_day_flag")));
        Map<String, Object> out = call(as(emp), "POST", "/leave/requests", body);
        if (out.get("request_id") != null) {
            requestOwner.put(out.get("request_id").toString(), emp);
        }
        return out;
    }

    private Map<String, Object> balance(Map<String, Object> in) {
        long emp = id(in, "emp_id");
        Response res = send(as(emp), "GET", "/leave/balances", null);
        Map<String, Object> out = new LinkedHashMap<>();
        if (res.body() instanceof List<?> balances) {
            balances.stream().map(b -> (Map<?, ?>) b)
                .filter(b -> in.get("leave_type_id").toString().equals(String.valueOf(b.get("leave_type_id"))))
                .findFirst().ifPresent(b -> b.forEach((k, v) -> out.put(k.toString(), v)));
        }
        if (out.get("used") != null) {
            String key = emp + ":" + in.get("leave_type_id");
            BigDecimal used = new BigDecimal(out.get("used").toString());
            BigDecimal previous = lastUsed.put(key, used);
            out.put("used_change", previous == null ? BigDecimal.ZERO : used.subtract(previous));
        }
        return out;
    }

    private Map<String, Object> employeePay(Map<String, Object> in) {
        Response res = send(admin(), "GET", "/payroll/runs/" + in.get("run_id") + "/details", null);
        Map<String, Object> out = new LinkedHashMap<>();
        if (res.body() instanceof List<?> details) {
            details.stream().map(d -> (Map<?, ?>) d)
                .filter(d -> in.get("emp_id").toString().equals(String.valueOf(d.get("emp_id"))))
                .findFirst().ifPresent(d -> {
                    out.put("base_pay", d.get("gross"));
                    out.put("federal_tax", d.get("federal_tax"));
                    out.put("state_tax", d.get("state_tax"));
                    out.put("fica", d.get("social_security"));
                    out.put("medicare", d.get("medicare"));
                    out.put("net_pay", d.get("net"));
                });
        }
        return out;
    }

    // --- plumbing -------------------------------------------------------------------------------------------------

    private String admin() {
        return as(ADMIN_EMP_ID);
    }

    private String as(long empId) {
        return tokens.computeIfAbsent(empId, id -> {
            String email = jdbc.queryForObject("select email from hrms.employees where emp_id = ?", String.class, id);
            Response res = send(null, "POST", "/auth/login", Map.of("username", email, "password", DEMO_PASSWORD));
            if (!res.ok()) {
                throw new IllegalStateException("Login failed for " + email + ": " + res.status());
            }
            return (String) res.map().get("token");
        });
    }

    private Map<String, Object> call(String token, String method, String path, Object body) {
        Response res = send(token, method, path, body);
        Map<String, Object> out = new LinkedHashMap<>(res.map());
        out.put("http_status", res.status());
        return out;
    }

    private Response send(String token, String method, String path, Object body) {
        try {
            HttpRequest.Builder req = HttpRequest.newBuilder(URI.create(baseUrl + path)).header("Content-Type", "application/json");
            if (token != null) {
                req.header("Authorization", "Bearer " + token);
            }
            req.method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)));
            HttpResponse<String> res = http.send(req.build(), HttpResponse.BodyHandlers.ofString());
            Object parsed = res.body() == null || res.body().isBlank() ? Map.of() : snake(json.readValue(res.body(), Object.class));
            return new Response(res.statusCode(), parsed);
        } catch (IOException e) {
            throw new IllegalStateException(method + " " + path + " failed", e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }

    private static long id(Map<String, Object> in, String key) {
        return Long.parseLong(in.get(key).toString());
    }

    static Map<String, Object> camel(Map<String, Object> in) {
        Map<String, Object> out = new LinkedHashMap<>();
        in.forEach((k, v) -> {
            StringBuilder sb = new StringBuilder();
            boolean up = false;
            for (char c : k.toCharArray()) {
                if (c == '_') {
                    up = true;
                } else {
                    sb.append(up ? Character.toUpperCase(c) : c);
                    up = false;
                }
            }
            out.put(sb.toString(), v);
        });
        return out;
    }

    static Object snake(Object value) {
        if (value instanceof Map<?, ?> map) {
            Map<String, Object> out = new LinkedHashMap<>();
            map.forEach((k, v) -> out.put(k.toString().replaceAll("([a-z0-9])([A-Z])", "$1_$2").toLowerCase(), snake(v)));
            return out;
        }
        if (value instanceof List<?> list) {
            return list.stream().map(ScenarioDriver::snake).toList();
        }
        return value;
    }

    private record Response(int status, Object body) {
        boolean ok() {
            return status >= 200 && status < 300;
        }

        @SuppressWarnings("unchecked")
        Map<String, Object> map() {
            return body instanceof Map<?, ?> m ? (Map<String, Object>) m : Map.of();
        }
    }
}
