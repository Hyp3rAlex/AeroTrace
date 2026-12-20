package dev.aerotrace.quality;

import dev.aerotrace.asset.Asset;
import dev.aerotrace.asset.AssetComponent;
import dev.aerotrace.asset.AssetComponentRepository;
import dev.aerotrace.asset.AssetRepository;
import dev.aerotrace.asset.Requirement;
import dev.aerotrace.asset.RequirementView;
import dev.aerotrace.common.ApiException;
import dev.aerotrace.common.PageResponse;
import dev.aerotrace.common.Search;
import dev.aerotrace.quality.QualityViews.AssetDetail;
import dev.aerotrace.quality.QualityViews.AssetRef;
import dev.aerotrace.quality.QualityViews.AssetSummary;
import dev.aerotrace.quality.QualityViews.ComponentDetail;
import dev.aerotrace.quality.QualityViews.ComponentSummary;
import dev.aerotrace.quality.QualityViews.FindingSummary;
import dev.aerotrace.quality.QualityViews.InspectionView;
import dev.aerotrace.quality.QualityViews.RequirementCheck;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Read side of the asset workspace: combines the registry with live quality data. */
@Service
@Transactional(readOnly = true)
class AssetWorkspaceService {

    private final AssetRepository assets;
    private final AssetComponentRepository components;
    private final InspectionRepository inspections;
    private final FindingRepository findings;
    private final Clock clock;

    AssetWorkspaceService(AssetRepository assets, AssetComponentRepository components, InspectionRepository inspections,
                          FindingRepository findings, Clock clock) {
        this.assets = assets;
        this.components = components;
        this.inspections = inspections;
        this.findings = findings;
        this.clock = clock;
    }

    PageResponse<AssetSummary> search(String q, int page, int size) {
        Page<Asset> result = assets.search(Search.literal(q), PageRequest.of(page, size));
        List<AssetComponent> parts = components.findWithRequirements(result.map(Asset::getId).getContent());
        Map<UUID, List<AssetComponent>> partsByAsset = parts.stream().collect(Collectors.groupingBy(c -> c.getAsset().getId()));
        Map<UUID, List<Finding>> activeByAsset = findings.findForComponents(ids(parts)).stream()
                .filter(f -> f.getStatus() != FindingStatus.RESOLVED)
                .collect(Collectors.groupingBy(f -> f.getInspection().getComponent().getAsset().getId()));
        LocalDate today = LocalDate.now(clock);
        return PageResponse.of(result, a -> {
            List<Finding> active = activeByAsset.getOrDefault(a.getId(), List.of());
            return new AssetSummary(a.getRef(), a.getName(), a.getAssetType(), a.getSerialNumber(), a.getLifecycleStatus(),
                    a.getModelKey() != null, partsByAsset.getOrDefault(a.getId(), List.of()).size(), active.size(),
                    active.stream().filter(f -> QualityViews.isOverdue(f, today)).count());
        });
    }

    AssetDetail asset(String ref) {
        Asset a = assets.findByRef(ref).orElseThrow(() -> ApiException.notFound("Asset", ref));
        List<AssetComponent> parts = components.findWithRequirements(List.of(a.getId()));
        Map<UUID, List<Inspection>> inspectionsByPart = inspections.findForComponents(ids(parts)).stream()
                .collect(Collectors.groupingBy(i -> i.getComponent().getId()));
        Map<UUID, List<Finding>> findingsByPart = findings.findForComponents(ids(parts)).stream()
                .collect(Collectors.groupingBy(f -> f.getInspection().getComponent().getId()));
        List<ComponentSummary> summaries = parts.stream().map(c -> {
            List<Finding> own = findingsByPart.getOrDefault(c.getId(), List.of());
            return new ComponentSummary(c.getRef(), c.getName(), c.getMeshKey(),
                    status(c, inspectionsByPart.getOrDefault(c.getId(), List.of()), own),
                    own.stream().filter(f -> f.getStatus() != FindingStatus.RESOLVED).count());
        }).toList();
        return new AssetDetail(a.getRef(), a.getName(), a.getAssetType(), a.getSerialNumber(), a.getDescription(),
                a.getLocation(), a.getLifecycleStatus(), a.getModelKey(), summaries);
    }

    ComponentDetail component(String ref) {
        AssetComponent c = components.findByRefWithRequirements(ref)
                .orElseThrow(() -> ApiException.notFound("Component", ref));
        List<Inspection> own = inspections.findForComponents(List.of(c.getId()));
        List<Finding> ownFindings = findings.findForComponents(List.of(c.getId()));
        LocalDate today = LocalDate.now(clock);
        List<RequirementCheck> checks = c.getRequirements().stream()
                .map(r -> new RequirementCheck(RequirementView.of(r), own.stream()
                        .filter(i -> i.getRequirement().getId().equals(r.getId())).map(InspectionView::of).toList()))
                .toList();
        return new ComponentDetail(c.getRef(), c.getName(), c.getMeshKey(), c.getDescription(), AssetRef.of(c.getAsset()),
                status(c, own, ownFindings), checks, ownFindings.stream().map(f -> FindingSummary.of(f, today)).toList());
    }

    private static ComponentStatus status(AssetComponent c, List<Inspection> newestFirst, List<Finding> own) {
        Map<UUID, InspectionOutcome> latest = new HashMap<>();
        newestFirst.forEach(i -> latest.putIfAbsent(i.getRequirement().getId(), i.getOutcome()));
        return ComponentStatus.derive(c.getRequirements().stream().map(Requirement::getId).collect(Collectors.toSet()),
                latest, own.stream().map(Finding::getStatus).toList());
    }

    private static Collection<UUID> ids(List<AssetComponent> parts) {
        return parts.stream().map(AssetComponent::getId).toList();
    }
}
