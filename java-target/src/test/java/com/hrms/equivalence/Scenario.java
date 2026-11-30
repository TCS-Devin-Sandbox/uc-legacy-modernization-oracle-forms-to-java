package com.hrms.equivalence;

import org.yaml.snakeyaml.Yaml;

import java.io.IOException;
import java.io.Reader;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

/** One test-harness/scenarios/*.yaml file. */
record Scenario(String name, String module, String legacyPackage, List<Step> steps) {

    record Step(String name, String action, Map<String, Object> input, Map<String, Object> expect,
                Map<String, Object> tolerance, String saveAs) {
    }

    @SuppressWarnings("unchecked")
    static Scenario load(Path file) {
        try (Reader reader = Files.newBufferedReader(file)) {
            Map<String, Object> doc = new Yaml().load(reader);
            List<Step> steps = ((List<Map<String, Object>>) doc.get("steps")).stream()
                .map(s -> new Step((String) s.get("name"), (String) s.get("action"),
                    (Map<String, Object>) s.getOrDefault("input", Map.of()),
                    (Map<String, Object>) s.getOrDefault("expect", Map.of()),
                    (Map<String, Object>) s.getOrDefault("tolerance", Map.of()),
                    (String) s.get("save_as")))
                .toList();
            return new Scenario((String) doc.get("name"), (String) doc.get("module"),
                (String) doc.get("legacy_package"), steps);
        } catch (IOException e) {
            throw new IllegalStateException("Cannot read scenario " + file, e);
        }
    }
}
