package dev.aerotrace.traceability;

import dev.aerotrace.asset.RequirementCategory;
import dev.aerotrace.audit.AuditService;
import dev.aerotrace.common.ApiException;
import dev.aerotrace.common.PageResponse;
import dev.aerotrace.common.Search;
import dev.aerotrace.identity.CurrentUser;
import dev.aerotrace.identity.UserAccount;
import dev.aerotrace.traceability.TraceabilityRepository.FindingRecord;
import dev.aerotrace.traceability.TraceabilityRepository.InspectionRecord;
import dev.aerotrace.traceability.TraceabilityRepository.RequirementRecord;
import dev.aerotrace.traceability.TraceabilityViews.Edge;
import dev.aerotrace.traceability.TraceabilityViews.Evidence;
import dev.aerotrace.traceability.TraceabilityViews.EventType;
import dev.aerotrace.traceability.TraceabilityViews.EvidenceType;
import dev.aerotrace.traceability.TraceabilityViews.Graph;
import dev.aerotrace.traceability.TraceabilityViews.Hit;
import dev.aerotrace.traceability.TraceabilityViews.Matrix;
import dev.aerotrace.traceability.TraceabilityViews.Node;
import dev.aerotrace.traceability.TraceabilityViews.NodeType;
import dev.aerotrace.traceability.TraceabilityViews.Relation;
import dev.aerotrace.traceability.TraceabilityViews.RequirementDetail;
import dev.aerotrace.traceability.TraceabilityViews.RequirementRow;
import dev.aerotrace.traceability.TraceabilityViews.TimelineEvent;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.EnumMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class TraceabilityService {

    private static final Instant BEGINNING = Instant.EPOCH;
    private static final Instant END = Instant.parse("9999-01-01T00:00:00Z");

    private final TraceabilityRepository records;
    private final AuditService audit;
    private final CurrentUser currentUser;
    private final Clock clock;
    private final String runningVersion;

    TraceabilityService(TraceabilityRepository records, AuditService audit, CurrentUser currentUser, Clock clock,
                        @Value("${aerotrace.revision:}") String runningVersion) {
        this.records = records;
        this.audit = audit;
        this.currentUser = currentUser;
        this.clock = clock;
        this.runningVersion = runningVersion.strip();
    }

    public List<Hit> search(String q) {
        return records.search(q);
    }

    public Matrix matrix(String q, RequirementCategory category, Collection<EvidenceStatus> statuses) {
        String needle = q.strip().toLowerCase(Locale.ROOT);
        List<RequirementRow> matching = rows().values().stream()
                .filter(r -> category == null || r.category() == category)
                .filter(r -> needle.isEmpty() || contains(r, needle)).toList();
        Map<EvidenceStatus, Long> counts = new EnumMap<>(EvidenceStatus.class);
        Arrays.stream(EvidenceStatus.values()).forEach(s -> counts.put(s, matching.stream().filter(r -> r.status() == s).count()));
        List<RequirementRow> shown = statuses == null || statuses.isEmpty() ? matching
                : matching.stream().filter(r -> statuses.contains(r.status())).toList();
        return new Matrix(shown, counts, referenceVersion(), !runningVersion.isEmpty());
    }

    public RequirementDetail requirement(String ref) {
        RequirementRow row = rows().get(ref);
        if (row == null) {
            throw ApiException.notFound("Requirement", ref);
        }
        List<Relation> relations = records.relations().stream().filter(r -> r.source().equals(ref) || r.target().equals(ref)).toList();
        return new RequirementDetail(row, relations, records.findingsOf(ref));
    }

    /** Every node and edge is a stored record. Inspections appear when they are current evidence or belong to a finding. */
    Graph graph() {
        List<Node> nodes = new ArrayList<>();
        Set<Edge> edges = new java.util.LinkedHashSet<>();
        Map<String, RequirementRow> rows = rows();
        List<FindingRecord> findings = records.findings();
        Set<String> shownInspections = new HashSet<>();
        Set<String> tests = new HashSet<>();

        records.components().forEach(c -> nodes.add(new Node(c.ref(), NodeType.COMPONENT, c.name(), null, c.assetRef(), c.ref())));
        for (RequirementRow r : rows.values()) {
            nodes.add(new Node(r.ref(), NodeType.REQUIREMENT, r.title(), r.status().name(), r.category().name(), null));
            for (Evidence e : r.evidence()) {
                if (e.type() == EvidenceType.INSPECTION) {
                    edges.add(new Edge(e.target(), r.ref(), "HAS_REQUIREMENT"));
                    if (e.recordRef() != null) {
                        shownInspections.add(e.recordRef());
                    }
                } else {
                    if (tests.add(e.target())) {
                        nodes.add(new Node(e.target(), NodeType.TEST, e.label(), e.check().name(), e.recordRef(), null));
                    }
                    edges.add(new Edge(r.ref(), e.target(), "CHECKED_BY"));
                }
            }
        }
        for (FindingRecord f : findings) {
            nodes.add(new Node(f.ref(), NodeType.FINDING, f.title(), f.status(), null, f.componentRef()));
            shownInspections.add(f.inspectionRef());
            edges.add(new Edge(f.inspectionRef(), f.ref(), "RAISED"));
            if (f.evidenceRef() != null) {
                shownInspections.add(f.evidenceRef());
                edges.add(new Edge(f.ref(), f.evidenceRef(), "EVIDENCED_BY"));
            }
        }
        for (InspectionRecord i : records.inspections()) {
            if (shownInspections.contains(i.ref()) && rows.containsKey(i.requirementRef())) {
                nodes.add(new Node(i.ref(), NodeType.INSPECTION, "Inspection of " + i.componentRef(), i.outcome(), i.assetRef(), i.componentRef()));
                edges.add(new Edge(i.requirementRef(), i.ref(), "CHECKED_BY"));
            }
        }
        records.relations().forEach(r -> edges.add(new Edge(r.source(), r.target(), r.type())));
        Set<String> known = new HashSet<>();
        nodes.forEach(n -> known.add(n.id()));
        return new Graph(nodes, edges.stream().filter(e -> known.contains(e.source()) && known.contains(e.target())).toList());
    }

    PageResponse<TimelineEvent> timeline(List<EventType> types, String actor, String q, String record, Instant from, Instant to, int page, int size) {
        List<EventType> wanted = types == null || types.isEmpty() ? List.of(EventType.values()) : types;
        return records.timeline(wanted, actor, Search.literal(q), record, from == null ? BEGINNING : from, to == null ? END : to, page, size);
    }

    List<String> testKeys(String q) {
        return records.testKeys(Search.literal(q));
    }

    @Transactional
    RequirementDetail linkTest(String ref, String key, String rationale) {
        RequirementRecord requirement = linkable(ref);
        if (!records.testExists(key)) {
            throw ApiException.invalid("No imported run contains this test. Import a run first, then link the test.");
        }
        UserAccount actor = currentUser.get();
        if (!records.link(requirement.id(), key, rationale.strip(), actor.getUsername(), clock.instant())) {
            throw ApiException.conflict("This test is already linked to " + ref + ".");
        }
        audit.record(actor, "TEST_LINKED", "REQUIREMENT", ref, null, shorten("Linked test " + key));
        return requirement(ref);
    }

    @Transactional
    RequirementDetail unlinkTest(String ref, String key) {
        RequirementRecord requirement = linkable(ref);
        if (!records.unlink(requirement.id(), key)) {
            throw ApiException.notFound("Link to test", shorten(key));
        }
        audit.record(currentUser.get(), "TEST_UNLINKED", "REQUIREMENT", ref, null, shorten("Removed link to test " + key));
        return requirement(ref);
    }

    private RequirementRecord linkable(String ref) {
        RequirementRecord requirement = records.requirements().stream().filter(r -> r.ref().equals(ref)).findFirst()
                .orElseThrow(() -> ApiException.notFound("Requirement", ref));
        if (requirement.category() != RequirementCategory.SOFTWARE) {
            throw ApiException.invalid("Only software requirements can be checked by software tests. This one needs an inspection.");
        }
        if (requirement.notApplicableReason() != null) {
            throw ApiException.invalid("This requirement is documented as not applicable.");
        }
        return requirement;
    }

    private Map<String, RequirementRow> rows() {
        Map<String, List<Evidence>> evidence = records.evidence(referenceVersion());
        Map<String, RequirementRow> rows = new LinkedHashMap<>();
        for (RequirementRecord r : records.requirements()) {
            List<Evidence> own = evidence.getOrDefault(r.ref(), List.of());
            rows.put(r.ref(), new RequirementRow(r.ref(), r.title(), r.description(), r.category(), r.acceptanceCriteria(),
                    EvidenceStatus.of(r.notApplicableReason() != null, own.stream().map(Evidence::check).toList()), r.notApplicableReason(), own));
        }
        return rows;
    }

    /** Software results count for the running version. If that is unknown, the newest tested version is the reference. */
    private String referenceVersion() {
        return runningVersion.isEmpty() ? records.newestTestedCommit().orElse(null) : runningVersion;
    }

    private static boolean contains(RequirementRow r, String needle) {
        return (r.ref() + " " + r.title() + " " + r.description()).toLowerCase(Locale.ROOT).contains(needle)
                || r.evidence().stream().anyMatch(e -> (e.target() + " " + e.label() + " " + e.recordRef()).toLowerCase(Locale.ROOT).contains(needle));
    }

    private static String shorten(String text) {
        return text.length() <= 400 ? text : text.substring(0, 399) + "…";
    }
}
