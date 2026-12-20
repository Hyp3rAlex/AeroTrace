package dev.aerotrace.traceability;

import dev.aerotrace.asset.RequirementCategory;
import dev.aerotrace.common.PageResponse;
import dev.aerotrace.traceability.TraceabilityViews.EventType;
import dev.aerotrace.traceability.TraceabilityViews.Graph;
import dev.aerotrace.traceability.TraceabilityViews.Hit;
import dev.aerotrace.traceability.TraceabilityViews.Matrix;
import dev.aerotrace.traceability.TraceabilityViews.RequirementDetail;
import dev.aerotrace.traceability.TraceabilityViews.TimelineEvent;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
class TraceabilityController {

    record LinkTest(@NotBlank @Size(max = 400) String testKey, @NotBlank @Size(max = 300) String rationale) {
    }

    private final TraceabilityService service;

    TraceabilityController(TraceabilityService service) {
        this.service = service;
    }

    /** Finds records of every type by reference or name, best matches first. */
    @GetMapping("/search")
    List<Hit> search(@RequestParam @NotBlank @Size(max = 100) String q) {
        return service.search(q);
    }

    @GetMapping("/requirements")
    Matrix matrix(@RequestParam(defaultValue = "") @Size(max = 100) String q,
                  @RequestParam(required = false) RequirementCategory category,
                  @RequestParam(required = false) List<EvidenceStatus> status) {
        return service.matrix(q, category, status);
    }

    @GetMapping("/requirements/{ref}")
    RequirementDetail requirement(@PathVariable String ref) {
        return service.requirement(ref);
    }

    @PostMapping("/requirements/{ref}/tests")
    @ResponseStatus(HttpStatus.CREATED)
    RequirementDetail link(@PathVariable String ref, @Valid @RequestBody LinkTest request) {
        return service.linkTest(ref, request.testKey(), request.rationale());
    }

    @DeleteMapping("/requirements/{ref}/tests")
    RequirementDetail unlink(@PathVariable String ref, @RequestParam @Size(max = 400) String key) {
        return service.unlinkTest(ref, key);
    }

    /** Stable identifiers of imported tests, at most 50. */
    @GetMapping("/test-keys")
    List<String> testKeys(@RequestParam(defaultValue = "") @Size(max = 100) String q) {
        return service.testKeys(q);
    }

    @GetMapping("/traceability/graph")
    Graph graph() {
        return service.graph();
    }

    @GetMapping("/timeline")
    PageResponse<TimelineEvent> timeline(@RequestParam(required = false) List<EventType> type,
                                         @RequestParam(defaultValue = "") @Size(max = 80) String actor,
                                         @RequestParam(defaultValue = "") @Size(max = 100) String q,
                                         @RequestParam(defaultValue = "") @Size(max = 20) String record,
                                         @RequestParam(required = false) Instant from,
                                         @RequestParam(required = false) Instant to,
                                         @RequestParam(defaultValue = "0") @Min(0) int page,
                                         @RequestParam(defaultValue = "30") @Min(1) @Max(100) int size) {
        return service.timeline(type, actor, q, record, from, to, page, size);
    }
}
