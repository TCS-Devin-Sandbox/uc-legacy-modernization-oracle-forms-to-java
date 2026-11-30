package com.hrms.equivalence;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Compares a step result with the scenario's {@code expect} block, using the rules in test-harness/README.md:
 * exact match, {@code *} wildcards, numeric comparisons ({@code "> 0"}, {@code ">= 5"}) and per-field tolerances.
 */
final class Expectations {

    private static final Pattern COMPARISON = Pattern.compile("^(>=|<=|>|<|==)\\s*(-?[\\d.]+)$");
    private static final Pattern INDEXED = Pattern.compile("^(\\w+)\\[(\\d+)]$");

    private Expectations() {
    }

    /** Returns one message per mismatch; empty when the result meets every expectation. */
    static List<String> mismatches(Map<String, Object> expect, Map<String, Object> tolerance, Map<String, Object> actual) {
        List<String> problems = new ArrayList<>();
        expect.forEach((field, expected) -> {
            Object value = resolve(actual, field);
            BigDecimal tol = tolerance.containsKey(field) ? new BigDecimal(tolerance.get(field).toString()) : BigDecimal.ZERO;
            if (!matches(expected, value, tol)) {
                problems.add(field + ": expected " + expected + " but was " + value);
            }
        });
        return problems;
    }

    static boolean matches(Object expected, Object actual, BigDecimal tolerance) {
        if (expected == null) {
            return actual == null;
        }
        if (actual == null) {
            return false;
        }
        if (expected instanceof Number n) {
            BigDecimal a = toDecimal(actual);
            return a != null && a.subtract(new BigDecimal(n.toString())).abs().compareTo(tolerance) <= 0;
        }
        if (expected instanceof Boolean b) {
            return b.toString().equalsIgnoreCase(actual.toString());
        }
        String text = expected.toString().trim();
        Matcher cmp = COMPARISON.matcher(text);
        if (cmp.matches()) {
            BigDecimal a = toDecimal(actual);
            if (a == null) {
                return false;
            }
            int c = a.compareTo(new BigDecimal(cmp.group(2)));
            return switch (cmp.group(1)) {
                case ">=" -> c >= 0;
                case "<=" -> c <= 0;
                case ">" -> c > 0;
                case "<" -> c < 0;
                default -> c == 0;
            };
        }
        if (text.contains("*")) {
            String regex = ("\\Q" + text + "\\E").replace("*", "\\E.*\\Q");
            return actual.toString().matches(regex);
        }
        return text.equals(actual.toString());
    }

    /** Resolves dotted paths such as {@code results[0].last_name}. */
    @SuppressWarnings("unchecked")
    static Object resolve(Map<String, Object> root, String path) {
        Object current = root;
        for (String part : path.split("\\.")) {
            if (!(current instanceof Map<?, ?> map)) {
                return null;
            }
            Matcher idx = INDEXED.matcher(part);
            if (idx.matches()) {
                Object list = ((Map<String, Object>) map).get(idx.group(1));
                int i = Integer.parseInt(idx.group(2));
                current = list instanceof List<?> l && i < l.size() ? l.get(i) : null;
            } else {
                current = ((Map<String, Object>) map).get(part);
            }
        }
        return current;
    }

    private static BigDecimal toDecimal(Object value) {
        try {
            return new BigDecimal(value.toString());
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
