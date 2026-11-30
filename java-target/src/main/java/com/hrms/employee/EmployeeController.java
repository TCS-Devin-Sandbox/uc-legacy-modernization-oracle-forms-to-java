package com.hrms.employee;

import com.hrms.employee.EmployeeDtos.*;
import com.hrms.security.HrmsUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** HRMS_EMPLOYEE form. */
@RestController
@RequestMapping("/api/v1/employees")
public class EmployeeController {

    private final EmployeeService service;

    public EmployeeController(EmployeeService service) {
        this.service = service;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('EMPLOYEE:VIEW')")
    public List<EmployeeView> search(SearchCriteria criteria) {
        return service.search(criteria);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('EMPLOYEE:CREATE')")
    public EmployeeView create(@Valid @RequestBody EmployeeInput body, @AuthenticationPrincipal HrmsUser user) {
        return service.create(body, user);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('EMPLOYEE:VIEW')")
    public EmployeeView get(@PathVariable long id) {
        return service.get(id);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('EMPLOYEE:EDIT')")
    public EmployeeView update(@PathVariable long id, @RequestBody EmployeeUpdate body, @AuthenticationPrincipal HrmsUser user) {
        return service.update(id, body, user);
    }

    @PostMapping("/{id}/transfer")
    @PreAuthorize("hasAuthority('EMPLOYEE:EDIT')")
    public EmployeeView transfer(@PathVariable long id, @Valid @RequestBody TransferInput body, @AuthenticationPrincipal HrmsUser user) {
        return service.transfer(id, body, user);
    }

    @PostMapping("/{id}/terminate")
    @PreAuthorize("hasAuthority('EMPLOYEE:EDIT')")
    public EmployeeView terminate(@PathVariable long id, @Valid @RequestBody TerminationInput body, @AuthenticationPrincipal HrmsUser user) {
        return service.terminate(id, body, user);
    }

    @GetMapping("/{id}/direct-reports")
    @PreAuthorize("hasAuthority('EMPLOYEE:VIEW')")
    public List<EmployeeView> directReports(@PathVariable long id) {
        return service.directReports(id);
    }

    @GetMapping("/{id}/org-chart")
    @PreAuthorize("hasAuthority('EMPLOYEE:VIEW')")
    public OrgChartNode orgChart(@PathVariable long id) {
        return service.orgChart(id);
    }

    @GetMapping("/{id}/salary-history")
    @PreAuthorize("hasAuthority('EMPLOYEE:VIEW')")
    public List<SalaryRecord> salaryHistory(@PathVariable long id) {
        return service.salaryHistory(id);
    }

    @GetMapping("/{id}/history")
    @PreAuthorize("hasAuthority('EMPLOYEE:VIEW')")
    public List<HistoryEntry> history(@PathVariable long id) {
        return service.history(id);
    }
}
