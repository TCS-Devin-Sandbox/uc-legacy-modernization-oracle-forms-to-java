package com.hrms.leave;

import com.hrms.employee.EmployeeTerminatedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/** Runs inside the termination transaction. */
@Component
class EmployeeTerminationListener {

    private final LeaveService leave;

    EmployeeTerminationListener(LeaveService leave) {
        this.leave = leave;
    }

    @EventListener
    void onTermination(EmployeeTerminatedEvent event) {
        leave.cancelPendingFor(event.empId(), "Employee terminated");
    }
}
