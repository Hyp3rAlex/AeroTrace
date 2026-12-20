package dev.aerotrace.verification;

import dev.aerotrace.common.ApiException;
import dev.aerotrace.verification.EvidenceFile.Category;
import dev.aerotrace.verification.EvidenceFile.Source;
import dev.aerotrace.verification.EvidenceFile.Stage;
import dev.aerotrace.verification.EvidenceFile.StageName;
import dev.aerotrace.verification.EvidenceFile.StageStatus;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.util.EnumMap;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/** Decides whether a file is consistent and what it proves. The file never states its own overall result. */
final class EvidenceRules {

    private static final Duration CLOCK_TOLERANCE = Duration.ofMinutes(5);

    private EvidenceRules() {
    }

    static void requireConsistent(EvidenceFile file, Instant now) {
        if (file.executedAt().isAfter(now.plus(CLOCK_TOLERANCE))) {
            throw ApiException.invalid("The execution time lies in the future.");
        }
        if (file.source() == Source.GITHUB_ACTIONS && file.ciRunId() == null) {
            throw ApiException.invalid("A GitHub Actions run needs its run number.");
        }
        Map<StageName, Stage> stages = stagesByName(file);
        for (Stage stage : stages.values()) {
            Category category = stage.stage().evidence;
            if (category == null) {
                continue;
            }
            boolean hasTests = file.suites().stream().anyMatch(s -> s.category() == category);
            boolean hasFailure = hasFailure(file, category);
            if (stage.status() == StageStatus.PASSED && (!hasTests || hasFailure)) {
                throw ApiException.invalid(stage.stage() + " is reported as passed, but its test reports "
                        + (hasTests ? "contain failures." : "are missing."));
            }
            if (hasTests && (stage.status() == StageStatus.NOT_RUN || stage.status() == StageStatus.SKIPPED)) {
                throw ApiException.invalid(stage.stage() + " is reported as not run, but test reports exist.");
            }
        }
        Set<String> metrics = new HashSet<>();
        for (EvidenceFile.Coverage c : file.coverage()) {
            if (c.covered() > c.total()) {
                throw ApiException.invalid("Coverage exceeds its total.");
            }
            if (!metrics.add(c.scope() + "/" + c.metric())) {
                throw ApiException.invalid("A coverage metric is listed twice.");
            }
        }
    }

    static RunStatus statusOf(EvidenceFile file) {
        Map<StageName, Stage> stages = stagesByName(file);
        boolean failed = stages.values().stream().anyMatch(s -> s.status() == StageStatus.FAILED)
                || file.suites().stream().flatMap(s -> s.tests().stream()).anyMatch(t -> t.status().isBad());
        if (failed) {
            return RunStatus.FAILED;
        }
        for (StageName name : StageName.values()) {
            // releasing is a separate decision, so a run can pass without it
            if (name != StageName.RELEASE && (!stages.containsKey(name) || stages.get(name).status() != StageStatus.PASSED)) {
                return RunStatus.INCOMPLETE;
            }
        }
        return RunStatus.PASSED;
    }

    /** Collecting the same reports twice gives the same value, although the collection time differs. */
    static String fingerprint(EvidenceFile file) {
        String reports = file.suites().stream().map(s -> s.category() + ":" + s.name() + ":" + s.reportSha256()).sorted()
                .collect(Collectors.joining("\n"));
        String stages = file.stages().stream().map(s -> s.stage() + "=" + s.status()).sorted().collect(Collectors.joining("\n"));
        String moment = reports.isEmpty() ? file.executedAt().toString() : "";
        String text = String.join("\n\n", file.source().name(), String.valueOf(file.ciRunId()), file.commitSha(), reports, stages, moment);
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }

    private static boolean hasFailure(EvidenceFile file, Category category) {
        return file.suites().stream().filter(s -> s.category() == category).flatMap(s -> s.tests().stream()).anyMatch(t -> t.status().isBad());
    }

    private static Map<StageName, Stage> stagesByName(EvidenceFile file) {
        Map<StageName, Stage> stages = new EnumMap<>(StageName.class);
        for (Stage stage : file.stages()) {
            if (stages.put(stage.stage(), stage) != null) {
                throw ApiException.invalid(stage.stage() + " is listed twice.");
            }
        }
        return stages;
    }
}
