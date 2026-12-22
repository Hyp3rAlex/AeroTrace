package dev.aerotrace.verification;

import dev.aerotrace.common.ApiException;
import dev.aerotrace.common.PageResponse;
import dev.aerotrace.verification.EvidenceFile.Source;
import dev.aerotrace.verification.EvidenceFile.TestStatus;
import dev.aerotrace.verification.VerificationViews.Comparison;
import dev.aerotrace.verification.VerificationViews.RunDetail;
import dev.aerotrace.verification.VerificationViews.RunSummary;
import dev.aerotrace.verification.VerificationViews.TestView;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.io.IOException;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/verification/runs")
class VerificationController {

    static final int MAX_FILE_BYTES = 2 * 1024 * 1024;

    private final VerificationService service;

    VerificationController(VerificationService service) {
        this.service = service;
    }

    /** Reads the body itself, so that the size limit also holds for requests without a length. */
    @PostMapping(consumes = "application/json")
    @io.swagger.v3.oas.annotations.parameters.RequestBody(content = @Content(schema = @Schema(implementation = EvidenceFile.class)))
    ResponseEntity<RunSummary> importEvidence(HttpServletRequest request) throws IOException {
        byte[] body = request.getInputStream().readNBytes(MAX_FILE_BYTES + 1);
        if (body.length > MAX_FILE_BYTES) {
            throw ApiException.tooLarge("An evidence file can have at most 2 MB.");
        }
        VerificationService.ImportResult result = service.importEvidence(body);
        return ResponseEntity.status(result.created() ? HttpStatus.CREATED : HttpStatus.OK).body(result.run().run());
    }

    @GetMapping
    PageResponse<RunSummary> runs(@RequestParam(defaultValue = "") @Size(max = 100) String q,
                                  @RequestParam(required = false) RunStatus status,
                                  @RequestParam(required = false) Source source,
                                  @RequestParam(defaultValue = "") @Size(max = 200) String branch,
                                  @RequestParam(defaultValue = "0") @Min(0) int page,
                                  @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return service.search(q, status, source, branch, page, size);
    }

    @GetMapping("/{ref}")
    RunDetail run(@PathVariable String ref) {
        return service.get(ref);
    }

    @GetMapping("/{ref}/tests")
    PageResponse<TestView> tests(@PathVariable String ref,
                                 @RequestParam(defaultValue = "") @Size(max = 100) String q,
                                 @RequestParam(required = false) List<TestStatus> status,
                                 @RequestParam(required = false) UUID suite,
                                 @RequestParam(defaultValue = "0") @Min(0) int page,
                                 @RequestParam(defaultValue = "50") @Min(1) @Max(200) int size) {
        return service.tests(ref, q, status, suite, page, size);
    }

    @GetMapping("/{ref}/comparison")
    Comparison compare(@PathVariable String ref, @RequestParam String with) {
        return service.compare(ref, with);
    }
}
