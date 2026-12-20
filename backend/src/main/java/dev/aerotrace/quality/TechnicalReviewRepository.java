package dev.aerotrace.quality;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

interface TechnicalReviewRepository extends JpaRepository<TechnicalReview, UUID>, JpaSpecificationExecutor<TechnicalReview> {

    @EntityGraph(attributePaths = {"evidenceInspection.requirement", "evidenceInspection.inspector", "submittedBy", "reviewer"})
    List<TechnicalReview> findByFindingIdOrderBySubmittedAt(UUID findingId);

    @EntityGraph(attributePaths = {"finding", "evidenceInspection.requirement", "submittedBy", "reviewer"})
    Optional<TechnicalReview> findByRef(String ref);

    @Override
    @EntityGraph(attributePaths = {"finding.inspection.component.asset", "finding.owner", "evidenceInspection.requirement",
            "submittedBy", "reviewer"})
    Page<TechnicalReview> findAll(Specification<TechnicalReview> spec, Pageable pageable);

    @Query(value = "select nextval('review_ref_seq')", nativeQuery = true)
    long nextRef();
}
