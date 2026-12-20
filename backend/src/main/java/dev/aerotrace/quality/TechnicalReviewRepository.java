package dev.aerotrace.quality;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface TechnicalReviewRepository extends JpaRepository<TechnicalReview, UUID> {

    @EntityGraph(attributePaths = {"evidenceInspection.requirement", "evidenceInspection.inspector", "submittedBy", "reviewer"})
    List<TechnicalReview> findByFindingIdOrderBySubmittedAt(UUID findingId);

    @Query(value = "select nextval('review_ref_seq')", nativeQuery = true)
    long nextRef();
}
