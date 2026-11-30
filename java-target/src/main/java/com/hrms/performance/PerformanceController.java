package com.hrms.performance;

import com.hrms.performance.PerformanceDtos.*;
import com.hrms.security.HrmsUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** HRMS_PERFORMANCE form. Employees and reviewers act on their own reviews; cycle admin needs PERFORMANCE:EDIT. */
@RestController
@RequestMapping("/api/v1/performance")
public class PerformanceController {

    private final PerformanceService service;

    public PerformanceController(PerformanceService service) {
        this.service = service;
    }

    @GetMapping("/cycles")
    public List<ReviewCycleView> cycles() {
        return service.cycles();
    }

    @PostMapping("/cycles")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERFORMANCE:CREATE')")
    public ReviewCycleView createCycle(@Valid @RequestBody CycleInput body, @AuthenticationPrincipal HrmsUser user) {
        return service.createCycle(body, user);
    }

    @PostMapping("/cycles/{id}/open")
    @PreAuthorize("hasAuthority('PERFORMANCE:EDIT')")
    public ReviewCycleView open(@PathVariable long id, @AuthenticationPrincipal HrmsUser user) {
        return service.openCycle(id, user);
    }

    @PostMapping("/cycles/{id}/close")
    @PreAuthorize("hasAuthority('PERFORMANCE:EDIT')")
    public ReviewCycleView close(@PathVariable long id, @AuthenticationPrincipal HrmsUser user) {
        return service.closeCycle(id, user);
    }

    @PostMapping("/cycles/{id}/generate-reviews")
    @PreAuthorize("hasAuthority('PERFORMANCE:EDIT')")
    public Generated generate(@PathVariable long id, @AuthenticationPrincipal HrmsUser user) {
        return new Generated(service.generateReviews(id, user));
    }

    @GetMapping("/reviews")
    public List<ReviewView> myReviews(@AuthenticationPrincipal HrmsUser user) {
        return service.myReviews(user);
    }

    @GetMapping("/reviews/to-complete")
    public List<ReviewView> toComplete(@AuthenticationPrincipal HrmsUser user) {
        return service.reviewsToComplete(user);
    }

    @PostMapping("/reviews/{id}/self-assessment")
    public ReviewView selfAssessment(@PathVariable long id, @RequestBody TextInput body, @AuthenticationPrincipal HrmsUser user) {
        return service.submitSelfAssessment(id, body.text(), user);
    }

    @PostMapping("/reviews/{id}/manager-review")
    public ReviewView managerReview(@PathVariable long id, @RequestBody ManagerReviewInput body, @AuthenticationPrincipal HrmsUser user) {
        return service.submitManagerReview(id, body.rating(), body.text(), user);
    }

    @PostMapping("/reviews/{id}/acknowledge")
    public ReviewView acknowledge(@PathVariable long id, @RequestBody(required = false) TextInput body, @AuthenticationPrincipal HrmsUser user) {
        return service.acknowledge(id, body == null ? null : body.text(), user);
    }

    @GetMapping("/goals")
    public List<GoalView> goals(@RequestParam long reviewId, @AuthenticationPrincipal HrmsUser user) {
        return service.goals(reviewId, user);
    }

    @PostMapping("/goals")
    @ResponseStatus(HttpStatus.CREATED)
    public GoalView addGoal(@Valid @RequestBody GoalInput body, @AuthenticationPrincipal HrmsUser user) {
        return service.addGoal(body, user);
    }

    @PutMapping("/goals/{id}/progress")
    public GoalView progress(@PathVariable long id, @Valid @RequestBody ProgressInput body, @AuthenticationPrincipal HrmsUser user) {
        return service.updateProgress(id, body.progressPct(), user);
    }
}
