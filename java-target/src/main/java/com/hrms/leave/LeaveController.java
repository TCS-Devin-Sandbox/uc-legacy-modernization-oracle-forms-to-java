package com.hrms.leave;

import com.hrms.leave.LeaveDtos.*;
import com.hrms.security.HrmsUser;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

/** HRMS_LEAVE form and the PKG_LEAVE scheduled entry points. */
@RestController
@RequestMapping("/api/v1/leave")
public class LeaveController {

    private final LeaveService service;

    public LeaveController(LeaveService service) {
        this.service = service;
    }

    @GetMapping("/requests")
    @PreAuthorize("hasAuthority('LEAVE:VIEW')")
    public List<LeaveRequestView> myRequests(@AuthenticationPrincipal HrmsUser user) {
        return service.myRequests(user);
    }

    @PostMapping("/requests")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('LEAVE:CREATE')")
    public LeaveRequestView submit(@Valid @RequestBody LeaveRequestInput body, @AuthenticationPrincipal HrmsUser user) {
        return service.submit(body, user);
    }

    @PostMapping("/requests/{id}/approve")
    public LeaveRequestView approve(@PathVariable long id, @AuthenticationPrincipal HrmsUser user) {
        return service.approve(id, user);
    }

    @PostMapping("/requests/{id}/reject")
    public LeaveRequestView reject(@PathVariable long id, @RequestBody(required = false) ReasonInput body,
                                   @AuthenticationPrincipal HrmsUser user) {
        return service.reject(id, body == null ? null : body.reason(), user);
    }

    @PostMapping("/requests/{id}/cancel")
    public LeaveRequestView cancel(@PathVariable long id, @RequestBody(required = false) ReasonInput body,
                                   @AuthenticationPrincipal HrmsUser user) {
        return service.cancel(id, body == null ? null : body.reason(), user);
    }

    @GetMapping("/balances")
    @PreAuthorize("hasAuthority('LEAVE:VIEW')")
    public List<LeaveBalanceView> balances(@AuthenticationPrincipal HrmsUser user) {
        return service.balances(user);
    }

    @GetMapping("/pending-approvals")
    public List<LeaveRequestView> pendingApprovals(@AuthenticationPrincipal HrmsUser user) {
        return service.pendingApprovals(user);
    }

    @GetMapping("/team-calendar")
    @PreAuthorize("hasAuthority('LEAVE:VIEW')")
    public List<LeaveRequestView> teamCalendar(@RequestParam YearMonth month, @AuthenticationPrincipal HrmsUser user) {
        return service.teamCalendar(month, user);
    }

    @GetMapping("/business-days")
    public BusinessDays businessDays(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
                                     @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
                                     @RequestParam(defaultValue = "false") boolean halfDay,
                                     @AuthenticationPrincipal HrmsUser user) {
        return new BusinessDays(service.previewDays(startDate, endDate, halfDay, user));
    }

    @PostMapping("/jobs/accrual")
    @PreAuthorize("hasAuthority('LEAVE:APPROVE') and hasAuthority('LEAVE:EDIT')")
    public JobResult accrual(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
                             @AuthenticationPrincipal HrmsUser user) {
        return new JobResult(service.runMonthlyAccrual(date, "JOB"));
    }

    @PostMapping("/jobs/carryover")
    @PreAuthorize("hasAuthority('LEAVE:APPROVE') and hasAuthority('LEAVE:EDIT')")
    public JobResult carryover(@RequestParam int fromYear) {
        return new JobResult(service.processCarryover(fromYear, "JOB"));
    }

    @PostMapping("/jobs/expire-carryover")
    @PreAuthorize("hasAuthority('LEAVE:APPROVE') and hasAuthority('LEAVE:EDIT')")
    public JobResult expireCarryover(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate asOf) {
        return new JobResult(service.expireCarryover(asOf, "JOB"));
    }
}
