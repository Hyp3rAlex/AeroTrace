package dev.aerotrace.quality;

import dev.aerotrace.asset.Asset;
import dev.aerotrace.asset.AssetRepository;
import dev.aerotrace.asset.LifecycleStatus;
import dev.aerotrace.audit.AuditService;
import dev.aerotrace.common.ApiException;
import dev.aerotrace.identity.CurrentUser;
import dev.aerotrace.quality.QualityRequests.UpdateAsset;
import java.time.Clock;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Changes to the descriptive fields of a registered asset. Assets are created by data import, not here. */
@Service
@Transactional
class AssetService {

    private final AssetRepository assets;
    private final JdbcClient jdbc;
    private final AuditService audit;
    private final CurrentUser currentUser;
    private final Clock clock;

    AssetService(AssetRepository assets, JdbcClient jdbc, AuditService audit, CurrentUser currentUser, Clock clock) {
        this.assets = assets;
        this.jdbc = jdbc;
        this.audit = audit;
        this.currentUser = currentUser;
        this.clock = clock;
    }

    void update(String ref, UpdateAsset req) {
        Asset asset = assets.findByRef(ref).orElseThrow(() -> ApiException.notFound("Asset", ref));
        if (asset.getVersion() != req.version().longValue()) {
            throw ApiException.conflict("Someone else changed this record. Reload it and try again.");
        }
        if (req.lifecycleStatus() == LifecycleStatus.RETIRED && asset.getLifecycleStatus() != LifecycleStatus.RETIRED) {
            long active = activeFindings(asset);
            if (active > 0) {
                throw ApiException.conflict(active == 1 ? "1 finding on this asset is not resolved yet."
                        : active + " findings on this asset are not resolved yet.");
            }
        }
        String before = summary(asset);
        String after = summary(req.name().strip(), req.location().strip(), req.lifecycleStatus(), req.description().strip());
        if (before.equals(after)) {
            return; // nothing to store, so nothing to record
        }
        asset.describe(req.name().strip(), req.description().strip(), req.location().strip(), req.lifecycleStatus(), clock.instant());
        assets.flush();
        audit.record(currentUser.get(), "ASSET_UPDATED", "ASSET", ref, null, "Changed from [" + before + "] to [" + after + "]");
    }

    private long activeFindings(Asset asset) {
        return jdbc.sql("""
                SELECT count(*) FROM finding f JOIN inspection i ON i.id = f.inspection_id JOIN asset_component c ON c.id = i.component_id
                WHERE c.asset_id = :asset AND f.status <> 'RESOLVED'""").param("asset", asset.getId()).query(Long.class).single();
    }

    private static String summary(Asset a) {
        return summary(a.getName(), a.getLocation(), a.getLifecycleStatus(), a.getDescription());
    }

    private static String summary(String name, String location, LifecycleStatus status, String description) {
        return name + "; " + location + "; " + status + "; " + description;
    }
}
