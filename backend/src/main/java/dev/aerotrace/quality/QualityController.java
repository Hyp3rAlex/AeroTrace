package dev.aerotrace.quality;

import dev.aerotrace.common.ApiException;
import dev.aerotrace.common.PageResponse;
import dev.aerotrace.quality.QualityRequests.AddAction;
import dev.aerotrace.quality.QualityRequests.CompleteAction;
import dev.aerotrace.quality.QualityRequests.RaiseFinding;
import dev.aerotrace.quality.QualityRequests.RecordInspection;
import dev.aerotrace.quality.QualityRequests.Transition;
import dev.aerotrace.quality.QualityRequests.UpdateAsset;
import dev.aerotrace.quality.QualityRequests.UpdateFinding;
import dev.aerotrace.quality.QualityViews.AssetDetail;
import dev.aerotrace.quality.QualityViews.AssetSummary;
import dev.aerotrace.quality.QualityViews.ComponentDetail;
import dev.aerotrace.quality.QualityViews.FindingDetail;
import dev.aerotrace.quality.QualityViews.FindingSummary;
import dev.aerotrace.quality.QualityViews.InspectionView;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
class QualityController {

    /** Public sort names mapped to entity paths; anything else is refused. */
    private static final Map<String, String> FINDING_SORT = Map.of(
            "ref", "ref", "dueDate", "dueDate", "updatedAt", "updatedAt", "title", "title",
            "severity", "severity");

    private final AssetWorkspaceService workspace;
    private final AssetService assets;
    private final FindingService service;

    QualityController(AssetWorkspaceService workspace, AssetService assets, FindingService service) {
        this.workspace = workspace;
        this.assets = assets;
        this.service = service;
    }

    @GetMapping("/assets")
    PageResponse<AssetSummary> assets(@RequestParam(defaultValue = "") @Size(max = 100) String q,
                                      @RequestParam(defaultValue = "0") @Min(0) int page,
                                      @RequestParam(defaultValue = "25") @Min(1) @Max(100) int size) {
        return workspace.search(q, page, size);
    }

    @GetMapping("/assets/needs-attention")
    ResponseEntity<Map<String, String>> needsAttention() {
        return workspace.needsAttention().map(ref -> ResponseEntity.ok(Map.of("ref", ref)))
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PutMapping("/assets/{ref}")
    AssetDetail updateAsset(@PathVariable String ref, @Valid @RequestBody UpdateAsset request) {
        assets.update(ref, request);
        return workspace.asset(ref);
    }

    @GetMapping("/assets/{ref}")
    AssetDetail asset(@PathVariable String ref) {
        return workspace.asset(ref);
    }

    @GetMapping("/components/{ref}")
    ComponentDetail component(@PathVariable String ref) {
        return workspace.component(ref);
    }

    @PostMapping("/inspections")
    @ResponseStatus(HttpStatus.CREATED)
    InspectionView recordInspection(@Valid @RequestBody RecordInspection request) {
        return service.recordInspection(request);
    }

    @GetMapping("/findings")
    PageResponse<FindingSummary> findings(@RequestParam(defaultValue = "") @Size(max = 100) String q,
                                          @RequestParam(required = false) List<FindingStatus> status,
                                          @RequestParam(required = false) List<Severity> severity,
                                          @RequestParam(required = false) String owner,
                                          @RequestParam(defaultValue = "false") boolean overdue,
                                          @RequestParam(defaultValue = "dueDate") String sort,
                                          @RequestParam(defaultValue = "asc") String direction,
                                          @RequestParam(defaultValue = "0") @Min(0) int page,
                                          @RequestParam(defaultValue = "25") @Min(1) @Max(100) int size) {
        String path = FINDING_SORT.get(sort);
        if (path == null) {
            throw ApiException.invalid("Unknown sort field.");
        }
        // stored names sort as CRITICAL, MAJOR, MINOR, so "descending severity" is ascending text
        boolean descending = "desc".equalsIgnoreCase(direction) != "severity".equals(path);
        Sort order = Sort.by(descending ? Sort.Direction.DESC : Sort.Direction.ASC, path).and(Sort.by("ref"));
        return service.search(q, status, severity, owner, overdue, PageRequest.of(page, size, order));
    }

    @GetMapping("/findings/{ref}")
    FindingDetail finding(@PathVariable String ref) {
        return service.get(ref);
    }

    @PostMapping("/findings")
    @ResponseStatus(HttpStatus.CREATED)
    FindingDetail raise(@Valid @RequestBody RaiseFinding request) {
        return service.raise(request);
    }

    @PutMapping("/findings/{ref}")
    FindingDetail update(@PathVariable String ref, @Valid @RequestBody UpdateFinding request) {
        return service.update(ref, request);
    }

    @PostMapping("/findings/{ref}/actions")
    @ResponseStatus(HttpStatus.CREATED)
    FindingDetail addAction(@PathVariable String ref, @Valid @RequestBody AddAction request) {
        return service.addAction(ref, request);
    }

    @PostMapping("/actions/{ref}/complete")
    FindingDetail completeAction(@PathVariable String ref, @Valid @RequestBody CompleteAction request) {
        return service.completeAction(ref, request.note());
    }

    @PostMapping("/findings/{ref}/transitions")
    FindingDetail transition(@PathVariable String ref, @Valid @RequestBody Transition request) {
        return service.transition(ref, request);
    }
}
