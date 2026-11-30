package com.hrms.payroll;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.math.BigDecimal;
import java.util.Map;

@ConfigurationProperties("hrms.payroll")
public record PayrollProperties(Map<String, BigDecimal> standardDeduction, BigDecimal allowanceAmount,
                                BigDecimal socialSecurityRate, BigDecimal socialSecurityWageBase, BigDecimal medicareRate,
                                BigDecimal medicareAdditionalRate, BigDecimal medicareAdditionalThreshold,
                                BigDecimal defaultStateRate) {
}
