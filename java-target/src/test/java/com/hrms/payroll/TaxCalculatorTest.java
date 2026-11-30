package com.hrms.payroll;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class TaxCalculatorTest {

    private final TaxCalculator tax = new TaxCalculator(new PayrollProperties(
        Map.of("SINGLE", bd("14600"), "MARRIED_JOINT", bd("29200"), "HEAD_OF_HOUSEHOLD", bd("21900")), bd("4300"),
        bd("0.062"), bd("168600"), bd("0.0145"), bd("0.009"), bd("200000"), bd("0.05")));

    private static final List<TaxCalculator.Bracket> SINGLE_2024 = List.of(
        new TaxCalculator.Bracket(bd("0"), bd("11600"), bd("0.10"), bd("0")),
        new TaxCalculator.Bracket(bd("11600"), bd("47150"), bd("0.12"), bd("1160")),
        new TaxCalculator.Bracket(bd("47150"), bd("100525"), bd("0.22"), bd("5426")),
        new TaxCalculator.Bracket(bd("100525"), null, bd("0.24"), bd("17168.50")));

    @Test
    void federalMatchesLegacyFormulaFor82kSingleMonthly() {
        // 82,000 - 14,600 = 67,400 → 5,426 + 20,250 × 22% = 9,881 → / 12 = 823.42
        assertThat(tax.federal(bd("6833.33"), "SINGLE", 0, BigDecimal.ZERO, 12, SINGLE_2024)).isEqualByComparingTo("823.42");
    }

    @Test
    void socialSecurityStopsAtWageBase() {
        assertThat(tax.socialSecurity(bd("10000"), bd("165000"))).isEqualByComparingTo("223.20");
        assertThat(tax.socialSecurity(bd("10000"), bd("168600"))).isEqualByComparingTo("0");
    }

    @Test
    void additionalMedicareAboveThreshold() {
        // 1.45% × 10,000 = 145 + 0.9% × 5,000 = 45
        assertThat(tax.medicare(bd("10000"), bd("195000"))).isEqualByComparingTo("190.00");
    }

    @Test
    void unknownStateUsesDefaultRate() {
        assertThat(tax.state(bd("1000"), null)).isEqualByComparingTo("50.00");
        assertThat(tax.state(bd("1000"), bd("0.0495"))).isEqualByComparingTo("49.50");
    }

    private static BigDecimal bd(String v) {
        return new BigDecimal(v);
    }
}
