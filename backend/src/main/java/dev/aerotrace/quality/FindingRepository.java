package dev.aerotrace.quality;

import java.util.Collection;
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

interface FindingRepository extends JpaRepository<Finding, UUID>, JpaSpecificationExecutor<Finding> {

    String GRAPH_COMPONENT = "inspection.component.asset";

    @EntityGraph(attributePaths = {GRAPH_COMPONENT, "inspection.requirement", "inspection.inspector", "owner", "createdBy"})
    Optional<Finding> findByRef(String ref);

    @Override
    @EntityGraph(attributePaths = {GRAPH_COMPONENT, "owner"})
    Page<Finding> findAll(Specification<Finding> spec, Pageable pageable);

    @Query("""
            select f from Finding f join fetch f.inspection i join fetch i.component c join fetch c.asset
            join fetch f.owner where c.id in :componentIds order by f.createdAt desc""")
    List<Finding> findForComponents(Collection<UUID> componentIds);

    @Query(value = "select nextval('finding_ref_seq')", nativeQuery = true)
    long nextRef();
}
