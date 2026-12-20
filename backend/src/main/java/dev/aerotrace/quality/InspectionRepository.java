package dev.aerotrace.quality;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface InspectionRepository extends JpaRepository<Inspection, UUID> {

    @Query("""
            select i from Inspection i join fetch i.component c join fetch c.asset join fetch i.requirement
            join fetch i.inspector where i.ref = :ref""")
    Optional<Inspection> findByRef(String ref);

    /** Newest first. */
    @Query("""
            select i from Inspection i join fetch i.requirement join fetch i.inspector
            where i.component.id in :componentIds order by i.createdAt desc, i.ref desc""")
    List<Inspection> findForComponents(Collection<UUID> componentIds);

    @Query(value = "select nextval('inspection_ref_seq')", nativeQuery = true)
    long nextRef();
}
