package dev.aerotrace.quality;

import dev.aerotrace.common.PageResponse;
import dev.aerotrace.quality.QualityViews.Packet;
import dev.aerotrace.quality.QualityViews.ReviewDetail;
import dev.aerotrace.quality.QualityViews.ReviewSummary;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
class ReviewController {

    private final ReviewService service;

    ReviewController(ReviewService service) {
        this.service = service;
    }

    @GetMapping("/reviews")
    PageResponse<ReviewSummary> reviews(@RequestParam(defaultValue = "") @Size(max = 100) String q,
                                        @RequestParam(required = false) ReviewService.State state,
                                        @RequestParam(defaultValue = "0") @Min(0) int page,
                                        @RequestParam(defaultValue = "25") @Min(1) @Max(100) int size) {
        return service.search(q, state, page, size);
    }

    @GetMapping("/reviews/{ref}")
    ReviewDetail review(@PathVariable String ref) {
        return service.get(ref);
    }

    @GetMapping("/findings/{ref}/packet")
    Packet packet(@PathVariable String ref) {
        return service.packet(ref);
    }
}
