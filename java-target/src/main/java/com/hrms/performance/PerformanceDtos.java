package com.hrms.performance;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Shapes for /api/v1/performance (match frontend/src/api/types.ts). */
public final class PerformanceDtos {

    private PerformanceDtos() {
    }

    public record ReviewCycleView(long cycleId, String cycleName, int cycleYear, LocalDate startDate, LocalDate endDate, String status) {
    }

    public record CycleInput(@NotBlank(message = "Cycle name is required") String cycleName,
                             @NotNull(message = "Cycle year is required") Integer cycleYear,
                             @NotNull(message = "Start date is required") LocalDate startDate,
                             @NotNull(message = "End date is required") LocalDate endDate) {
    }

    public record ReviewView(long reviewId, long cycleId, long empId, String empName, Long reviewerEmpId, String status,
                             BigDecimal overallRating, String ratingLabel, String selfAssessment, String managerAssessment) {
    }

    public record TextInput(String text) {
    }

    public record ManagerReviewInput(BigDecimal rating, String text) {
    }

    public record GoalView(long goalId, long reviewId, String goalTitle, String goalCategory, BigDecimal weightPct,
                           BigDecimal progressPct, LocalDate targetDate, String status) {
    }

    public record GoalInput(@NotNull(message = "Review is required") Long reviewId, String goalTitle, String goalCategory,
                            BigDecimal weightPct, LocalDate targetDate) {
    }

    public record ProgressInput(@NotNull(message = "Progress is required") BigDecimal progressPct) {
    }

    public record Generated(int created) {
    }
}
