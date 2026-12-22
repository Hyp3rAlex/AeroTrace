package dev.aerotrace.verification;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.aerotrace.verification.EvidenceFile.Category;
import dev.aerotrace.verification.EvidenceFile.Coverage;
import dev.aerotrace.verification.EvidenceFile.Metric;
import dev.aerotrace.verification.EvidenceFile.Scope;
import dev.aerotrace.verification.EvidenceFile.Source;
import dev.aerotrace.verification.EvidenceFile.Stage;
import dev.aerotrace.verification.EvidenceFile.StageName;
import dev.aerotrace.verification.EvidenceFile.StageStatus;
import dev.aerotrace.verification.EvidenceFile.Suite;
import dev.aerotrace.verification.EvidenceFile.TestResult;
import dev.aerotrace.verification.EvidenceFile.TestStatus;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;

class EvidenceRulesTest {

    private static final Instant NOW = Instant.parse("2026-12-20T12:00:00Z");

    private static List<Stage> stages(StageStatus status) {
        return new ArrayList<>(Arrays.stream(StageName.values()).map(n -> new Stage(n, n == StageName.RELEASE ? StageStatus.NOT_RUN : status, null, null))
                .toList());
    }

    private static Suite suite(Category category, TestStatus... results) {
        return new Suite(category, category.name(), 5L, "r.xml", "a".repeat(64),
                Arrays.stream(results).map(r -> new TestResult("k", "n", r, 1L, null)).toList());
    }

    private static List<Suite> allPassing() {
        return Arrays.stream(Category.values()).map(c -> suite(c, TestStatus.PASSED)).toList();
    }

    private static EvidenceFile file(List<Stage> stages, List<Suite> suites, Instant executedAt, Coverage... coverage) {
        return new EvidenceFile("aerotrace-evidence/1", Source.LOCAL, "test", "b".repeat(40), "main", true, executedAt, null, null, stages, suites,
                List.of(coverage));
    }

    private static List<Stage> with(StageName name, StageStatus status) {
        List<Stage> all = stages(StageStatus.PASSED);
        all.replaceAll(s -> s.stage() == name ? new Stage(name, status, null, null) : s);
        return all;
    }

    @Test
    void passesOnlyWhenEveryRequiredStagePassed() {
        assertThat(EvidenceRules.statusOf(file(stages(StageStatus.PASSED), allPassing(), NOW))).isEqualTo(RunStatus.PASSED);
        assertThat(EvidenceRules.statusOf(file(with(StageName.CONTAINER_BUILD, StageStatus.NOT_RUN), allPassing(), NOW))).isEqualTo(RunStatus.INCOMPLETE);
        assertThat(EvidenceRules.statusOf(file(List.of(new Stage(StageName.BUILD, StageStatus.PASSED, 1L, null)), List.of(), NOW)))
                .isEqualTo(RunStatus.INCOMPLETE);
    }

    @Test
    void oneFailureDecidesTheRun() {
        assertThat(EvidenceRules.statusOf(file(with(StageName.QUALITY_GATE, StageStatus.FAILED), allPassing(), NOW))).isEqualTo(RunStatus.FAILED);
        assertThat(EvidenceRules.statusOf(file(with(StageName.UNIT_TESTS, StageStatus.FAILED),
                List.of(suite(Category.BACKEND_UNIT, TestStatus.PASSED, TestStatus.ERROR)), NOW))).isEqualTo(RunStatus.FAILED);
    }

    @Test
    void refusesStagesThatContradictTheirReports() {
        assertThatThrownBy(() -> check(file(stages(StageStatus.PASSED), List.of(), NOW))).hasMessageContaining("reports are missing");
        assertThatThrownBy(() -> check(file(List.of(new Stage(StageName.E2E_TESTS, StageStatus.PASSED, null, null)),
                List.of(suite(Category.E2E, TestStatus.FAILED)), NOW))).hasMessageContaining("contain failures");
        assertThatThrownBy(() -> check(file(with(StageName.E2E_TESTS, StageStatus.NOT_RUN), allPassing(), NOW))).hasMessageContaining("reports exist");
        // a command may fail although its tests pass, for example because of the coverage gate
        assertThatCode(() -> check(file(with(StageName.E2E_TESTS, StageStatus.FAILED), allPassing(), NOW))).doesNotThrowAnyException();
    }

    @Test
    void refusesDuplicatesImpossibleCoverageAndFutureRuns() {
        List<Stage> twice = stages(StageStatus.PASSED);
        twice.add(twice.getFirst());
        assertThatThrownBy(() -> check(file(twice, allPassing(), NOW))).hasMessageContaining("listed twice");
        assertThatThrownBy(() -> check(file(stages(StageStatus.PASSED), allPassing(), NOW, new Coverage(Scope.BACKEND, Metric.LINE, 11, 10, null))))
                .hasMessageContaining("exceeds");
        Coverage line = new Coverage(Scope.BACKEND, Metric.LINE, 1, 10, null);
        assertThatThrownBy(() -> check(file(stages(StageStatus.PASSED), allPassing(), NOW, line, line))).hasMessageContaining("listed twice");
        assertThatThrownBy(() -> check(file(stages(StageStatus.PASSED), allPassing(), NOW.plusSeconds(3600)))).hasMessageContaining("future");
    }

    @Test
    void fingerprintIgnoresCollectionTimeButNotContent() {
        EvidenceFile first = file(stages(StageStatus.PASSED), allPassing(), NOW);
        assertThat(EvidenceRules.fingerprint(file(stages(StageStatus.PASSED), allPassing(), NOW.minusSeconds(60)))).isEqualTo(EvidenceRules.fingerprint(first));
        assertThat(EvidenceRules.fingerprint(file(with(StageName.BUILD, StageStatus.FAILED), allPassing(), NOW))).isNotEqualTo(EvidenceRules.fingerprint(first));
        // without reports two failed builds of one commit can only differ in time
        List<Stage> broken = List.of(new Stage(StageName.BUILD, StageStatus.FAILED, null, null));
        assertThat(EvidenceRules.fingerprint(file(broken, List.of(), NOW))).isNotEqualTo(EvidenceRules.fingerprint(file(broken, List.of(), NOW.minusSeconds(60))));
    }

    private static void check(EvidenceFile file) {
        EvidenceRules.requireConsistent(file, NOW);
    }
}
