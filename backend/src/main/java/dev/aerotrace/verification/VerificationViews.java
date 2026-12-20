package dev.aerotrace.verification;

import dev.aerotrace.verification.EvidenceFile.Category;
import dev.aerotrace.verification.EvidenceFile.Coverage;
import dev.aerotrace.verification.EvidenceFile.Source;
import dev.aerotrace.verification.EvidenceFile.Stage;
import dev.aerotrace.verification.EvidenceFile.TestStatus;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class VerificationViews {

    private VerificationViews() {
    }

    public record Counts(int total, int passed, int failed, int errors, int skipped) {
    }

    /** matchesRunningApp is null when the running application does not know its own commit. */
    public record RunSummary(String ref, RunStatus status, Source source, String environment, String commitSha, String branch,
                             boolean workingTreeClean, Instant executedAt, String ciRunUrl, Counts counts, List<Coverage> coverage,
                             Boolean matchesRunningApp) {
    }

    public record SuiteView(UUID id, Category category, String name, long durationMs, String reportName, String reportSha256, Counts counts) {
    }

    public record RunDetail(RunSummary run, Instant importedAt, String importedBy, List<Stage> stages, List<SuiteView> suites) {
    }

    public record TestView(String key, String name, TestStatus status, long durationMs, String message, UUID suiteId, String suite,
                           Category category) {
    }

    public record TestChange(String key, String name, Category category, TestStatus before, TestStatus after) {
    }

    /** Only categories present in both runs are compared, the others are listed as not compared. */
    public record Comparison(String baseRef, String ref, List<TestChange> changes, List<Category> notCompared,
                             List<Coverage> baseCoverage, List<Coverage> coverage) {
    }
}
