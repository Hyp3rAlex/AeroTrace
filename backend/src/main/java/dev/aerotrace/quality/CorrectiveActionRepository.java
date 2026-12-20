package dev.aerotrace.quality;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface CorrectiveActionRepository extends JpaRepository<CorrectiveAction, UUID> {

    @EntityGraph(attributePaths = {"finding", "owner"})
    Optional<CorrectiveAction> findByRef(String ref);

    @EntityGraph(attributePaths = "owner")
    List<CorrectiveAction> findByFindingIdOrderByRef(UUID findingId);

    @Query(value = "select nextval('action_ref_seq')", nativeQuery = true)
    long nextRef();
}
