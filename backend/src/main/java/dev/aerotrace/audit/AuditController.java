package dev.aerotrace.audit;

import dev.aerotrace.common.PageResponse;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class AuditController {

    private final AuditService audit;

    AuditController(AuditService audit) {
        this.audit = audit;
    }

    @GetMapping("/api/audit")
    PageResponse<AuditEventView> latest(@RequestParam(defaultValue = "0") @Min(0) int page,
                                        @RequestParam(defaultValue = "25") @Min(1) @Max(100) int size) {
        return audit.latest(page, size);
    }
}
