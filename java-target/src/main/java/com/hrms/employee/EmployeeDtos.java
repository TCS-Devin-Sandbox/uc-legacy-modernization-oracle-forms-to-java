package com.hrms.employee;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/** Request/response shapes for /api/v1/employees (match frontend/src/api/types.ts). */
public final class EmployeeDtos {

    private EmployeeDtos() {
    }

    public record EmployeeView(long empId, String empNumber, String firstName, String lastName, String email,
                               String phoneWork, String phoneMobile, String addressLine1, String addressLine2,
                               String city, String stateProvince, String postalCode, LocalDate hireDate,
                               LocalDate terminationDate, long deptId, long jobId, Long managerEmpId,
                               String locationCode, String employmentType, String employmentStatus, String gender,
                               LocalDate dateOfBirth, String maritalStatus, String activeFlag) {
    }

    public record EmployeeInput(@NotBlank(message = "First name is required") String firstName,
                                @NotBlank(message = "Last name is required") String lastName,
                                String email, String phoneWork, String phoneMobile, String addressLine1,
                                String addressLine2, String city, String stateProvince, String postalCode,
                                @NotNull(message = "Hire date is required") LocalDate hireDate,
                                @NotNull(message = "Department is required") Long deptId,
                                @NotNull(message = "Job title is required") Long jobId,
                                Long managerEmpId, String locationCode, String employmentType, String gender,
                                LocalDate dateOfBirth, String maritalStatus,
                                @Positive(message = "Starting salary must be positive") BigDecimal startingSalary) {
    }

    /** Partial update (BR-EMP-012): null keeps the current value. */
    public record EmployeeUpdate(String firstName, String lastName, String email, String phoneWork, String phoneMobile,
                                 String addressLine1, String addressLine2, String city, String stateProvince,
                                 String postalCode, Long jobId, String employmentType, String gender,
                                 LocalDate dateOfBirth, String maritalStatus) {
    }

    public record SearchCriteria(String lastName, String firstName, Long deptId, String employmentStatus, String locationCode) {
    }

    public record TransferInput(@NotNull(message = "New department is required") Long newDeptId, Long newManagerEmpId,
                                String newLocationCode, @NotNull(message = "Effective date is required") LocalDate effectiveDate,
                                String reason) {
    }

    public record TerminationInput(@NotNull(message = "Termination date is required") LocalDate terminationDate,
                                   @NotBlank(message = "Reason is required") String reason, String notes) {
    }

    public record SalaryRecord(long salaryId, long empId, LocalDate effectiveDate, LocalDate endDate, BigDecimal baseSalary,
                               String changeReason, BigDecimal changePct) {
    }

    public record HistoryEntry(long histId, long empId, String changeType, LocalDate effectiveDate, String description,
                               String createdBy) {
    }

    public record OrgChartNode(long empId, String name, Long managerEmpId, int level, List<OrgChartNode> reports) {
    }
}
