package com.hrms.payroll;

import com.hrms.payroll.PayrollDtos.*;
import com.hrms.security.HrmsUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** HRMS_PAYROLL form. */
@RestController
@RequestMapping("/api/v1/payroll")
public class PayrollController {

    private final PayrollService service;

    public PayrollController(PayrollService service) {
        this.service = service;
    }

    @GetMapping("/periods")
    @PreAuthorize("hasAuthority('PAYROLL:VIEW')")
    public List<PayPeriodView> periods() {
        return service.periods();
    }

    @PostMapping("/periods/{id}/close")
    @PreAuthorize("hasAuthority('PAYROLL:APPROVE')")
    public PayPeriodView closePeriod(@PathVariable long id, @AuthenticationPrincipal HrmsUser user) {
        return service.closePeriod(id, user);
    }

    @GetMapping("/runs")
    @PreAuthorize("hasAuthority('PAYROLL:VIEW')")
    public List<PayrollRunView> runs(@RequestParam(required = false) Long periodId) {
        return service.runs(periodId);
    }

    @PostMapping("/runs")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PAYROLL:CREATE')")
    public PayrollRunView create(@Valid @RequestBody CreateRunInput body, @AuthenticationPrincipal HrmsUser user) {
        return service.createRun(body, user);
    }

    @PostMapping("/runs/{id}/calculate")
    @PreAuthorize("hasAuthority('PAYROLL:EDIT')")
    public PayrollRunView calculate(@PathVariable long id, @AuthenticationPrincipal HrmsUser user) {
        return service.calculate(id, user);
    }

    @PostMapping("/runs/{id}/approve")
    @PreAuthorize("hasAuthority('PAYROLL:APPROVE')")
    public PayrollRunView approve(@PathVariable long id, @AuthenticationPrincipal HrmsUser user) {
        return service.approve(id, user);
    }

    @PostMapping("/runs/{id}/reverse")
    @PreAuthorize("hasAuthority('PAYROLL:APPROVE')")
    public PayrollRunView reverse(@PathVariable long id, @RequestBody(required = false) ReverseInput body,
                                  @AuthenticationPrincipal HrmsUser user) {
        return service.reverse(id, body == null ? null : body.reason(), user);
    }

    @GetMapping("/runs/{id}/details")
    @PreAuthorize("hasAuthority('PAYROLL:VIEW')")
    public List<PayrollDetailView> details(@PathVariable long id) {
        return service.details(id);
    }

    @GetMapping(value = "/runs/{id}/register.csv", produces = "text/csv")
    @PreAuthorize("hasAuthority('PAYROLL:VIEW')")
    public ResponseEntity<String> register(@PathVariable long id) {
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=pay-register-" + id + ".csv")
            .contentType(MediaType.parseMediaType("text/csv"))
            .body(service.register(id));
    }
}
