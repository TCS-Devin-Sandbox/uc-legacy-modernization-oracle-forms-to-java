package com.hrms.employee;

import java.time.LocalDate;

/** Published in the termination transaction; Leave cancels pending requests (BR-EMP-017/018). */
public record EmployeeTerminatedEvent(long empId, LocalDate terminationDate) {
}
