package com.hrms.equivalence;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class ExpectationsTest {

    @Test
    void exactWildcardAndNumericRules() {
        assertThat(Expectations.matches("ACTIVE", "ACTIVE", BigDecimal.ZERO)).isTrue();
        assertThat(Expectations.matches("ACTIVE", "TERMINATED", BigDecimal.ZERO)).isFalse();
        assertThat(Expectations.matches("EMP-*", "EMP-000123", BigDecimal.ZERO)).isTrue();
        assertThat(Expectations.matches("EMP-*", "X-1", BigDecimal.ZERO)).isFalse();
        assertThat(Expectations.matches("> 0", 0.01, BigDecimal.ZERO)).isTrue();
        assertThat(Expectations.matches("> 0", 0, BigDecimal.ZERO)).isFalse();
        assertThat(Expectations.matches(">= 5", "5.0", BigDecimal.ZERO)).isTrue();
        assertThat(Expectations.matches(5, "5.00", BigDecimal.ZERO)).isTrue();
        assertThat(Expectations.matches(-5, -4.995, new BigDecimal("0.01"))).isTrue();
        assertThat(Expectations.matches(true, true, BigDecimal.ZERO)).isTrue();
        assertThat(Expectations.matches("2024-12-31", "2024-12-31", BigDecimal.ZERO)).isTrue();
    }

    @Test
    void resolvesIndexedPaths() {
        Map<String, Object> actual = Map.of("count", 2, "results", List.of(Map.of("last_name", "TESTSMITH")));
        assertThat(Expectations.mismatches(Map.of("count", ">= 1", "results[0].last_name", "TESTSMITH"), Map.of(), actual))
            .isEmpty();
        assertThat(Expectations.mismatches(Map.of("results[1].last_name", "X"), Map.of(), actual))
            .containsExactly("results[1].last_name: expected X but was null");
    }
}
