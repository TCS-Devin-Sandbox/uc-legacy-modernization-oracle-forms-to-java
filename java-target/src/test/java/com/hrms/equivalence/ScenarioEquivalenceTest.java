package com.hrms.equivalence;

import com.hrms.TestcontainersConfig;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.DynamicContainer;
import org.junit.jupiter.api.DynamicNode;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Runs every test-harness/scenarios/*.yaml against the Spring Boot API on the legacy seed data.
 * Each scenario is a JUnit container and each YAML step a test, executed in file order.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles({"seed", "it"})
@Import(TestcontainersConfig.class)
class ScenarioEquivalenceTest {

    private static final Pattern TEMPLATE = Pattern.compile("^\\{\\{(\\w+)\\.(\\w+)}}$");

    @LocalServerPort
    int port;

    @Autowired
    JdbcTemplate jdbc;

    @TestFactory
    Stream<DynamicNode> scenarios() throws IOException {
        Path dir = Path.of(System.getProperty("scenarios.dir", "../test-harness/scenarios"));
        List<Path> files;
        try (Stream<Path> list = Files.list(dir)) {
            files = list.filter(p -> p.toString().endsWith(".yaml")).sorted().toList();
        }
        assertThat(files).as("scenario files in " + dir.toAbsolutePath()).isNotEmpty();
        return files.stream().map(Scenario::load).map(this::container);
    }

    private DynamicContainer container(Scenario scenario) {
        String title = scenario.name() + " (" + scenario.legacyPackage() + ")";
        if (!ScenarioDriver.MIGRATED_MODULES.contains(scenario.module())) {
            return DynamicContainer.dynamicContainer(title, Stream.of(DynamicTest.dynamicTest("module not migrated",
                () -> Assumptions.abort(scenario.module() + " module is not migrated yet"))));
        }
        ScenarioDriver driver = new ScenarioDriver("http://localhost:" + port + "/api/v1", jdbc);
        Map<String, Map<String, Object>> saved = new HashMap<>();
        return DynamicContainer.dynamicContainer(title, scenario.steps().stream().map(step ->
            DynamicTest.dynamicTest(step.name(), () -> {
                Map<String, Object> result = driver.run(scenario.module(), step.action(), resolve(step.input(), saved));
                if (step.saveAs() != null) {
                    saved.put(step.saveAs(), result);
                }
                assertThat(Expectations.mismatches(step.expect(), step.tolerance(), result))
                    .as("%s → %s", step.action(), result)
                    .isEmpty();
            })));
    }

    private static Map<String, Object> resolve(Map<String, Object> input, Map<String, Map<String, Object>> saved) {
        Map<String, Object> out = new LinkedHashMap<>();
        input.forEach((k, v) -> {
            Matcher m = v instanceof String s ? TEMPLATE.matcher(s) : null;
            if (m != null && m.matches()) {
                Map<String, Object> source = saved.get(m.group(1));
                assertThat(source).as("saved step result '%s'", m.group(1)).isNotNull();
                out.put(k, source.get(m.group(2)));
            } else {
                out.put(k, v);
            }
        });
        return out;
    }
}
