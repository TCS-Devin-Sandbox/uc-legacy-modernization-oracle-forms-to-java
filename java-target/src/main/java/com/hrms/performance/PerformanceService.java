package com.hrms.performance;

import com.hrms.common.ApiException;
import com.hrms.performance.PerformanceDtos.*;
import com.hrms.security.HrmsUser;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Set;

/** PKG_PERFORMANCE. */
@Service
public class PerformanceService {

    private static final Set<String> CATEGORIES = Set.of("BUSINESS", "DEVELOPMENT", "LEADERSHIP", "INNOVATION", "COMPLIANCE");
    private static final BigDecimal ONE = BigDecimal.ONE, FIVE = BigDecimal.valueOf(5), HUNDRED = BigDecimal.valueOf(100);
    private static final String REVIEW_VIEW = """
        select r.review_id, r.cycle_id, r.emp_id, e.first_name || ' ' || e.last_name as emp_name, r.reviewer_emp_id, r.status,
          r.overall_rating, r.rating_label, r.self_assessment, r.manager_assessment
        from hrms.performance_reviews r join hrms.employees e on e.emp_id = r.emp_id
        """;
    private static final String CYCLE_VIEW = "select cycle_id, cycle_name, cycle_year, start_date, end_date, status from hrms.review_cycles";

    private record Owners(long empId, Long reviewerEmpId, String status) {
    }

    private final JdbcClient db;

    public PerformanceService(JdbcClient db) {
        this.db = db;
    }

    /** BR-PRF-007: OPEN/DRAFT cycles, newest year first. */
    public List<ReviewCycleView> cycles() {
        return db.sql(CYCLE_VIEW + " where status in ('OPEN', 'DRAFT') order by cycle_year desc, cycle_id desc")
            .query(ReviewCycleView.class).list();
    }

    @Transactional
    public ReviewCycleView createCycle(CycleInput in, HrmsUser user) {
        if (in.startDate().isAfter(in.endDate())) {
            throw ApiException.badRequest("Start date must be on or before end date.");
        }
        long id = db.sql("select nextval('hrms.seq_review_cycle')").query(Long.class).single();
        db.sql("insert into hrms.review_cycles (cycle_id, cycle_name, cycle_year, start_date, end_date, status, created_by) values (?, ?, ?, ?, ?, 'DRAFT', ?)")
            .params(id, in.cycleName().trim(), in.cycleYear(), in.startDate(), in.endDate(), by(user)).update();
        return cycle(id);
    }

    /** BR-PRF-001: DRAFT → OPEN only. */
    @Transactional
    public ReviewCycleView openCycle(long cycleId, HrmsUser user) {
        if (db.sql("update hrms.review_cycles set status = 'OPEN', modified_by = ? where cycle_id = ? and status = 'DRAFT'")
            .params(by(user), cycleId).update() == 0) {
            cycle(cycleId);
            throw ApiException.conflict("Cannot open cycle - must be in DRAFT status.");
        }
        return cycle(cycleId);
    }

    /** BR-PRF-001 fix: only an OPEN cycle can be closed. */
    @Transactional
    public ReviewCycleView closeCycle(long cycleId, HrmsUser user) {
        if (db.sql("update hrms.review_cycles set status = 'CLOSED', modified_by = ? where cycle_id = ? and status = 'OPEN'")
            .params(by(user), cycleId).update() == 0) {
            cycle(cycleId);
            throw ApiException.conflict("Only an open cycle can be closed.");
        }
        return cycle(cycleId);
    }

    /** BR-PRF-002: one ANNUAL review per active employee with a manager; existing ones are skipped. */
    @Transactional
    public int generateReviews(long cycleId, HrmsUser user) {
        cycle(cycleId);
        return db.sql("""
                insert into hrms.performance_reviews (review_id, cycle_id, emp_id, reviewer_emp_id, review_type, status, created_by)
                select nextval('hrms.seq_perf_review'), ?, e.emp_id, e.manager_emp_id, 'ANNUAL', 'NOT_STARTED', ?
                from hrms.employees e
                where e.employment_status = 'ACTIVE' and e.manager_emp_id is not null
                  and not exists (select 1 from hrms.performance_reviews r where r.cycle_id = ? and r.emp_id = e.emp_id)""")
            .params(cycleId, by(user), cycleId).update();
    }

    public List<ReviewView> myReviews(HrmsUser user) {
        return db.sql(REVIEW_VIEW + " where r.emp_id = ? order by r.cycle_id desc").param(user.empId()).query(ReviewView.class).list();
    }

    public List<ReviewView> reviewsToComplete(HrmsUser user) {
        return db.sql(REVIEW_VIEW + " where r.reviewer_emp_id = ? order by e.last_name, e.first_name").param(user.empId())
            .query(ReviewView.class).list();
    }

    /** BR-PRF-003. */
    @Transactional
    public ReviewView submitSelfAssessment(long reviewId, String text, HrmsUser user) {
        Owners r = owners(reviewId);
        if (r.empId() != user.empId()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only complete your own self-assessment.");
        }
        if (!Set.of("NOT_STARTED", "SELF_REVIEW").contains(r.status())) {
            throw ApiException.conflict("Self-assessment is no longer open for this review.");
        }
        if (text == null || text.isBlank()) {
            throw ApiException.badRequest("Self-assessment text is required.");
        }
        db.sql("update hrms.performance_reviews set self_assessment = ?, status = 'MANAGER_REVIEW', modified_by = ? where review_id = ?")
            .params(text, by(user), reviewId).update();
        return review(reviewId);
    }

    /** BR-PRF-004, plus the reviewer and status checks the legacy code lacked. */
    @Transactional
    public ReviewView submitManagerReview(long reviewId, BigDecimal rating, String text, HrmsUser user) {
        Owners r = owners(reviewId);
        if (!Long.valueOf(user.empId()).equals(r.reviewerEmpId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You are not the reviewer for this employee.");
        }
        if (!"MANAGER_REVIEW".equals(r.status())) {
            throw ApiException.conflict("The employee has not submitted a self-assessment yet.");
        }
        if (rating == null || rating.compareTo(ONE) < 0 || rating.compareTo(FIVE) > 0) {
            throw ApiException.badRequest("Rating must be between 1.0 and 5.0.");
        }
        db.sql("update hrms.performance_reviews set overall_rating = ?, rating_label = ?, manager_assessment = ?, status = 'COMPLETED', modified_by = ? where review_id = ?")
            .params(rating, ratingLabel(rating), text, by(user), reviewId).update();
        return review(reviewId);
    }

    /** BR-PRF-005: COMPLETED → ACKNOWLEDGED; other states are now an error instead of a silent no-op. */
    @Transactional
    public ReviewView acknowledge(long reviewId, String comments, HrmsUser user) {
        Owners r = owners(reviewId);
        if (r.empId() != user.empId()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only acknowledge your own review.");
        }
        if (!"COMPLETED".equals(r.status())) {
            throw ApiException.conflict("Only completed reviews can be acknowledged.");
        }
        db.sql("update hrms.performance_reviews set status = 'ACKNOWLEDGED', employee_comments = ?, employee_ack_date = current_date, modified_by = ? where review_id = ?")
            .params(comments, by(user), reviewId).update();
        return review(reviewId);
    }

    public List<GoalView> goals(long reviewId, HrmsUser user) {
        requireParticipant(owners(reviewId), user);
        return db.sql("select goal_id, review_id, goal_title, goal_category, weight_pct, coalesce(progress_pct, 0) as progress_pct, target_date, status from hrms.performance_goals where review_id = ? order by goal_id")
            .param(reviewId).query(GoalView.class).list();
    }

    /** BR-PRF-006; weights per review are capped at 100%. */
    @Transactional
    public GoalView addGoal(GoalInput in, HrmsUser user) {
        Owners r = owners(in.reviewId());
        requireParticipant(r, user);
        if (in.goalTitle() == null || in.goalTitle().isBlank()) {
            throw ApiException.badRequest("Goal title is required.");
        }
        String category = in.goalCategory() == null ? "BUSINESS" : in.goalCategory();
        if (!CATEGORIES.contains(category)) {
            throw ApiException.badRequest("Invalid goal category.");
        }
        BigDecimal weight = in.weightPct();
        if (weight == null || weight.signum() <= 0 || weight.compareTo(HUNDRED) > 0) {
            throw ApiException.badRequest("Weight must be between 1 and 100.");
        }
        BigDecimal used = db.sql("select coalesce(sum(weight_pct), 0) from hrms.performance_goals where review_id = ? and status <> 'CANCELLED'")
            .param(in.reviewId()).query(BigDecimal.class).single();
        if (used.add(weight).compareTo(HUNDRED) > 0) {
            throw ApiException.badRequest("Goal weights cannot exceed 100% (currently " + used.stripTrailingZeros().toPlainString() + "%).");
        }
        long id = db.sql("select nextval('hrms.seq_perf_goal')").query(Long.class).single();
        db.sql("""
                insert into hrms.performance_goals (goal_id, review_id, emp_id, goal_title, goal_category, weight_pct, target_date, status, progress_pct, created_by)
                values (?, ?, ?, ?, ?, ?, ?, 'NOT_STARTED', 0, ?)""")
            .params(id, in.reviewId(), r.empId(), in.goalTitle().trim(), category, weight, in.targetDate(), by(user)).update();
        return goal(id);
    }

    @Transactional
    public GoalView updateProgress(long goalId, BigDecimal progress, HrmsUser user) {
        Long reviewId = db.sql("select review_id from hrms.performance_goals where goal_id = ?").param(goalId).query(Long.class)
            .optional().orElseThrow(() -> ApiException.notFound("Goal not found."));
        requireParticipant(owners(reviewId), user);
        if (progress.signum() < 0 || progress.compareTo(HUNDRED) > 0) {
            throw ApiException.badRequest("Progress must be between 0 and 100.");
        }
        String status = progress.compareTo(HUNDRED) >= 0 ? "COMPLETED" : progress.signum() > 0 ? "IN_PROGRESS" : "NOT_STARTED";
        db.sql("update hrms.performance_goals set progress_pct = ?, status = ?, modified_by = ? where goal_id = ?")
            .params(progress, status, by(user), goalId).update();
        return goal(goalId);
    }

    static String ratingLabel(BigDecimal rating) {
        double r = rating.doubleValue();
        return r >= 4.5 ? "Exceptional" : r >= 3.5 ? "Exceeds Expectations" : r >= 2.5 ? "Meets Expectations"
            : r >= 1.5 ? "Needs Improvement" : "Unsatisfactory";
    }

    private void requireParticipant(Owners r, HrmsUser user) {
        if (r.empId() != user.empId() && !Long.valueOf(user.empId()).equals(r.reviewerEmpId()) && !user.can("PERFORMANCE", "EDIT")) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Access denied.");
        }
    }

    private Owners owners(long reviewId) {
        return db.sql("select emp_id, reviewer_emp_id, status from hrms.performance_reviews where review_id = ? for update")
            .param(reviewId).query(Owners.class).optional().orElseThrow(() -> ApiException.notFound("Review not found."));
    }

    private ReviewView review(long reviewId) {
        return db.sql(REVIEW_VIEW + " where r.review_id = ?").param(reviewId).query(ReviewView.class).single();
    }

    private ReviewCycleView cycle(long cycleId) {
        return db.sql(CYCLE_VIEW + " where cycle_id = ?").param(cycleId).query(ReviewCycleView.class).optional()
            .orElseThrow(() -> ApiException.notFound("Review cycle not found."));
    }

    private GoalView goal(long goalId) {
        return db.sql("select goal_id, review_id, goal_title, goal_category, weight_pct, coalesce(progress_pct, 0) as progress_pct, target_date, status from hrms.performance_goals where goal_id = ?")
            .param(goalId).query(GoalView.class).single();
    }

    private static String by(HrmsUser user) {
        return user.email().length() > 30 ? user.email().substring(0, 30) : user.email();
    }
}
