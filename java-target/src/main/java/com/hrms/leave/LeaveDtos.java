package com.hrms.leave;

import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/** Shapes for /api/v1/leave (match frontend/src/api/types.ts). */
public final class LeaveDtos {

    private LeaveDtos() {
    }

    public record LeaveRequestView(long requestId, long empId, String empName, long leaveTypeId, String leaveTypeName,
                                   LocalDate startDate, LocalDate endDate, BigDecimal totalDays, boolean halfDay,
                                   String halfDayPeriod, String status, String reason, Long approverEmpId,
                                   LocalDateTime createdDate) {
    }

    /** BR-LV-001: type, start and end are required. */
    public record LeaveRequestInput(@NotNull(message = "Leave type is required") Long leaveTypeId,
                                    @NotNull(message = "Start date is required") LocalDate startDate,
                                    @NotNull(message = "End date is required") LocalDate endDate,
                                    boolean halfDay, String halfDayPeriod, String reason) {
    }

    public record LeaveBalanceView(long leaveTypeId, String leaveTypeName, int year, BigDecimal openingBalance,
                                   BigDecimal accrued, BigDecimal used, BigDecimal adjustment, BigDecimal pending,
                                   BigDecimal available) {
    }

    public record ReasonInput(String reason) {
    }

    public record BusinessDays(BigDecimal days) {
    }

    public record JobResult(int processed) {
    }
}
