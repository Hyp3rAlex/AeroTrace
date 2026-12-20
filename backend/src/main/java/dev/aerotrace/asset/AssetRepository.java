package dev.aerotrace.asset;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface AssetRepository extends JpaRepository<Asset, UUID> {

    Optional<Asset> findByRef(String ref);

    @Query("""
            select a from Asset a
            where lower(concat(a.ref, ' ', a.name, ' ', a.serialNumber, ' ', a.assetType)) like lower(concat('%', :q, '%')) escape '\\'
            order by a.ref""")
    Page<Asset> search(String q, Pageable pageable);
}
