package com.hrms.payroll;

import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Shapes for /api/v1/payroll (match frontend/src/api/types.ts). */
public final class PayrollDtos {

    private PayrollDtos() {
    }

    public record PayPeriodView(long periodId, String periodName, LocalDate periodStartDate, LocalDate periodEndDate,
                                LocalDate payDate, String status) {
    }

    public record PayrollRunView(long runId, long periodId, String runType, LocalDate runDate, String status,
                                 long employeeCount, BigDecimal totalGross, BigDecimal totalDeductions, BigDecimal totalNet) {
    }

    public record PayrollDetailView(long detailId, long runId, long empId, String empName, BigDecimal gross,
                                    BigDecimal federalTax, BigDecimal stateTax, BigDecimal socialSecurity,
                                    BigDecimal medicare, BigDecimal net, String status, String errorMessage) {
    }

    public record CreateRunInput(@NotNull(message = "Pay period is required") Long periodId, String runType) {
    }

    public record ReverseInput(String reason) {
    }
}
