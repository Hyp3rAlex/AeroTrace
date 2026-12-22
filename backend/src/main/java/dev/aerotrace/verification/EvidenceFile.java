package dev.aerotrace.verification;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/** The normalised report file written by scripts/collect_evidence.py, schema aerotrace-evidence/1. */
public record EvidenceFile(
        @NotNull @Pattern(regexp = "aerotrace-evidence/1", message = "unsupported schema") String schema,
        @NotNull Source source,
        @NotBlank @Size(max = 200) String environment,
        @NotNull @Pattern(regexp = "[0-9a-f]{40}", message = "must be a full commit SHA") String commitSha,
        @NotBlank @Size(max = 200) String branch,
        @NotNull Boolean workingTreeClean,
        @NotNull Instant executedAt,
        @Pattern(regexp = "[0-9]{1,20}(-[0-9]{1,4})?", message = "must be a run number") String ciRunId,
        @Size(max = 300) @Pattern(regexp = "https://github\\.com/[\\w./-]+", message = "must be a GitHub address") String ciRunUrl,
        @NotNull @Size(min = 1, max = 8) List<@NotNull @Valid Stage> stages,
        @NotNull @Size(max = 500) List<@NotNull @Valid Suite> suites,
        @NotNull @Size(max = 4) List<@NotNull @Valid Coverage> coverage) {

    public enum Source { LOCAL, GITHUB_ACTIONS }

    public enum StageName {
        BUILD(null), UNIT_TESTS(Category.BACKEND_UNIT), INTEGRATION_TESTS(Category.BACKEND_INTEGRATION),
        FRONTEND_TESTS(Category.FRONTEND), QUALITY_GATE(null), CONTAINER_BUILD(null), E2E_TESTS(Category.E2E), RELEASE(null);

        /** The kind of test report that proves this stage, or null when only a command result exists. */
        final Category evidence;

        StageName(Category evidence) {
            this.evidence = evidence;
        }
    }

    public enum StageStatus { PASSED, FAILED, SKIPPED, NOT_RUN }

    public enum Category { BACKEND_UNIT, BACKEND_INTEGRATION, FRONTEND, E2E }

    public enum TestStatus {
        FAILED, ERROR, SKIPPED, PASSED;

        boolean isBad() {
            return this == FAILED || this == ERROR;
        }
    }

    public enum Scope { BACKEND, FRONTEND }

    public enum Metric { LINE, BRANCH }

    public record Stage(@NotNull StageName stage, @NotNull StageStatus status, @Min(0) Long durationMs, @Size(max = 300) String detail) {
    }

    public record Suite(@NotNull Category category, @NotBlank @Size(max = 300) String name, @NotNull @Min(0) Long durationMs,
                        @NotBlank @Size(max = 200) String reportName,
                        @NotNull @Pattern(regexp = "[0-9a-f]{64}", message = "must be a SHA-256") String reportSha256,
                        @NotNull @Size(min = 1, max = 2000) List<@NotNull @Valid TestResult> tests) {
    }

    public record TestResult(@NotBlank @Size(max = 400) String key, @NotBlank @Size(max = 400) String name, @NotNull TestStatus status,
                             @NotNull @Min(0) Long durationMs, @Size(max = 2000) String message) {
    }

    /** {@code minimum}: the gate's ratio for this metric at the run's commit, or null when the file does not record one. */
    public record Coverage(@NotNull Scope scope, @NotNull Metric metric, @NotNull @Min(0) Integer covered, @NotNull @Min(1) Integer total,
                           @DecimalMin("0") @DecimalMax("1") @Digits(integer = 1, fraction = 3) BigDecimal minimum) {
    }
}
