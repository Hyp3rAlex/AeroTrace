package dev.aerotrace.quality;

import dev.aerotrace.common.ApiException;
import dev.aerotrace.common.PageResponse;
import dev.aerotrace.common.Search;
import dev.aerotrace.identity.CurrentUser;
import dev.aerotrace.identity.UserView;
import dev.aerotrace.quality.QualityViews.FindingDetail;
import dev.aerotrace.quality.QualityViews.Packet;
import dev.aerotrace.quality.QualityViews.ReviewDetail;
import dev.aerotrace.quality.QualityViews.ReviewSummary;
import jakarta.persistence.criteria.Predicate;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.stream.Stream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

/** Read side of reviews. Decisions are finding transitions, so {@link FindingWorkflow} stays the only place with rules. */
@Service
@Transactional(readOnly = true)
class ReviewService {

    enum State { PENDING, APPROVED, REJECTED }

    private final TechnicalReviewRepository reviews;
    private final FindingService findings;
    private final CurrentUser currentUser;
    private final Clock clock;
    private final String revision;

    ReviewService(TechnicalReviewRepository reviews, FindingService findings, CurrentUser currentUser, Clock clock,
                  @Value("${aerotrace.revision:}") String revision) {
        this.reviews = reviews;
        this.findings = findings;
        this.currentUser = currentUser;
        this.clock = clock;
        this.revision = revision;
    }

    /** Pending reviews come oldest first, because they wait for someone; decided ones newest first. */
    PageResponse<ReviewSummary> search(String q, State state, int page, int size) {
        Specification<TechnicalReview> spec = (root, query, cb) -> {
            List<Predicate> where = new ArrayList<>();
            if (state != null) {
                where.add(state == State.PENDING ? cb.isNull(root.get("outcome")) : cb.equal(root.get("outcome"), ReviewOutcome.valueOf(state.name())));
            }
            String literal = Search.literal(q);
            if (!literal.isEmpty()) {
                var finding = root.get("finding");
                var component = finding.get("inspection").get("component");
                String like = "%" + literal.toLowerCase(Locale.ROOT) + "%";
                where.add(cb.or(Stream.of(root.<String>get("ref"), finding.<String>get("ref"), finding.<String>get("title"),
                                component.<String>get("ref"), component.<String>get("name"), component.get("asset").<String>get("ref"))
                        .map(path -> cb.like(cb.lower(path), like, '\\')).toArray(Predicate[]::new)));
            }
            return cb.and(where.toArray(Predicate[]::new));
        };
        Sort order = state == State.PENDING ? Sort.by("submittedAt", "ref") : Sort.by("submittedAt", "ref").descending();
        LocalDate today = LocalDate.now(clock);
        return PageResponse.of(reviews.findAll(spec, PageRequest.of(page, size, order)), r -> ReviewSummary.of(r, today));
    }

    ReviewDetail get(String ref) {
        TechnicalReview review = reviews.findByRef(ref).orElseThrow(() -> ApiException.notFound("Review", ref));
        FindingDetail finding = findings.get(review.getFinding().getRef());
        return new ReviewDetail(ReviewSummary.of(review, LocalDate.now(clock)), finding);
    }

    /** Everything a printed record needs. Repeatable read: a change made meanwhile cannot mix two states. */
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    Packet packet(String findingRef) {
        return new Packet(clock.instant(), UserView.of(currentUser.get()), revision.isEmpty() ? null : revision, findings.get(findingRef));
    }
}
