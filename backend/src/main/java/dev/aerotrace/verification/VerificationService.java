package dev.aerotrace.verification;

import dev.aerotrace.audit.AuditService;
import dev.aerotrace.common.ApiException;
import dev.aerotrace.common.PageResponse;
import dev.aerotrace.identity.CurrentUser;
import dev.aerotrace.identity.UserAccount;
import dev.aerotrace.verification.EvidenceFile.Category;
import dev.aerotrace.verification.EvidenceFile.Source;
import dev.aerotrace.verification.EvidenceFile.TestStatus;
import dev.aerotrace.verification.VerificationViews.Comparison;
import dev.aerotrace.verification.VerificationViews.RunDetail;
import dev.aerotrace.verification.VerificationViews.RunSummary;
import dev.aerotrace.verification.VerificationViews.TestChange;
import dev.aerotrace.verification.VerificationViews.TestView;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import java.time.Clock;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

@Service
@Transactional(readOnly = true)
public class VerificationService {

    record ImportResult(RunDetail run, boolean created) {
    }

    private final VerificationRepository runs;
    private final AuditService audit;
    private final CurrentUser currentUser;
    private final JsonMapper json;
    private final Validator validator;
    private final Clock clock;

    VerificationService(VerificationRepository runs, AuditService audit, CurrentUser currentUser, JsonMapper json, Validator validator, Clock clock) {
        this.runs = runs;
        this.audit = audit;
        this.currentUser = currentUser;
        this.json = json;
        this.validator = validator;
        this.clock = clock;
    }

    /** Importing the same evidence again returns the stored run and changes nothing. */
    @Transactional
    ImportResult importEvidence(byte[] body) {
        EvidenceFile file = parse(body);
        EvidenceRules.requireConsistent(file, clock.instant());
        String fingerprint = EvidenceRules.fingerprint(file);
        Optional<String> known = runs.refByFingerprint(fingerprint);
        if (known.isPresent()) {
            return new ImportResult(get(known.get()), false);
        }
        if (file.ciRunId() != null && runs.refByCiRun(file.ciRunId()).isPresent()) {
            throw ApiException.conflict("GitHub run " + file.ciRunId() + " was already imported with different content.");
        }
        UserAccount actor = currentUser.get();
        RunStatus status = EvidenceRules.statusOf(file);
        String ref = runs.insert(file, status, fingerprint, clock.instant(), actor.getId());
        int tests = file.suites().stream().mapToInt(s -> s.tests().size()).sum();
        audit.record(actor, "EVIDENCE_IMPORTED", "VERIFICATION_RUN", ref, null, "Imported %d software test results for commit %s, run status %s"
                .formatted(tests, file.commitSha().substring(0, 7), status));
        return new ImportResult(get(ref), true);
    }

    /** {@code branch}, when given, must match exactly: the runs of one line of work, not a text search. */
    public PageResponse<RunSummary> search(String q, RunStatus status, Source source, String branch, int page, int size) {
        return runs.runs(q, status, source, branch, page, size);
    }

    public RunDetail get(String ref) {
        return runs.detail(ref).orElseThrow(() -> ApiException.notFound("Verification run", ref));
    }

    PageResponse<TestView> tests(String ref, String q, List<TestStatus> status, UUID suite, int page, int size) {
        get(ref);
        return runs.tests(ref, q, status, suite, page, size);
    }

    Comparison compare(String ref, String baseRef) {
        RunDetail base = get(baseRef);
        RunDetail run = get(ref);
        Set<Category> before = categories(base);
        Set<Category> after = categories(run);
        Set<Category> shared = EnumSet.copyOf(before.isEmpty() ? EnumSet.noneOf(Category.class) : before);
        shared.retainAll(after);
        Set<Category> notCompared = EnumSet.noneOf(Category.class);
        notCompared.addAll(before);
        notCompared.addAll(after);
        notCompared.removeAll(shared);

        Map<String, TestView> old = byIdentity(baseRef, shared);
        Map<String, TestView> current = byIdentity(ref, shared);
        List<TestChange> changes = new ArrayList<>();
        current.forEach((id, t) -> {
            TestStatus was = old.containsKey(id) ? old.get(id).status() : null;
            if (was != t.status()) {
                changes.add(new TestChange(t.key(), t.name(), t.category(), was, t.status()));
            }
        });
        old.forEach((id, t) -> {
            if (!current.containsKey(id)) {
                changes.add(new TestChange(t.key(), t.name(), t.category(), t.status(), null));
            }
        });
        return new Comparison(baseRef, ref, changes, List.copyOf(notCompared), base.run().coverage(), run.run().coverage());
    }

    private Map<String, TestView> byIdentity(String ref, Set<Category> categories) {
        Map<String, TestView> tests = new LinkedHashMap<>();
        runs.allTests(ref).stream().filter(t -> categories.contains(t.category())).forEach(t -> tests.put(t.key() + "\n" + t.name(), t));
        return tests;
    }

    private static Set<Category> categories(RunDetail run) {
        return run.suites().stream().map(VerificationViews.SuiteView::category)
                .collect(Collectors.toCollection(() -> EnumSet.noneOf(Category.class)));
    }

    private EvidenceFile parse(byte[] body) {
        EvidenceFile file;
        try {
            file = json.readValue(body, EvidenceFile.class);
        } catch (JacksonException ex) {
            throw ApiException.invalid("The file is not a readable evidence file"
                    + (ex.getLocation() == null ? "." : " (line " + ex.getLocation().getLineNr() + ")."));
        }
        if (file == null) {
            throw ApiException.invalid("The file is empty.");
        }
        Set<ConstraintViolation<EvidenceFile>> problems = validator.validate(file);
        if (!problems.isEmpty()) {
            throw ApiException.invalid("The evidence file is not valid: " + problems.stream()
                    .map(p -> p.getPropertyPath() + " " + p.getMessage()).sorted().limit(5).collect(Collectors.joining("; ")) + ".");
        }
        return file;
    }
}
