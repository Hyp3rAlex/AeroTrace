package dev.aerotrace.asset;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface AssetComponentRepository extends JpaRepository<AssetComponent, UUID> {

    /** Loads components and their requirements in one query. */
    @Query("""
            select distinct c from AssetComponent c join fetch c.asset a left join fetch c.requirements
            where a.id in :assetIds order by c.sortIndex""")
    List<AssetComponent> findWithRequirements(Collection<UUID> assetIds);

    @Query("select c from AssetComponent c join fetch c.asset left join fetch c.requirements where c.ref = :ref")
    Optional<AssetComponent> findByRefWithRequirements(String ref);
}
