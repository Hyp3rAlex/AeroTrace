package dev.aerotrace.traceability;

import dev.aerotrace.asset.RequirementCategory;
import dev.aerotrace.traceability.EvidenceStatus.Check;
import java.time.Instant;
import java.util.List;
import java.util.Map;

public final class TraceabilityViews {

    private TraceabilityViews() {
    }

    public enum EvidenceType { INSPECTION, TEST }

    /**
     * One planned check and its newest result.
     *
     * @param target    component reference or stable test identifier
     * @param recordRef inspection or verification run that holds the result, null when there is none
     * @param version   commit of a software result
     * @param note      why the result is missing or stale
     */
    public record Evidence(EvidenceType type, String target, String label, Check check, String recordRef, Instant at, String version,
                           String assetRef, String rationale, String note) {
    }

    public record RequirementRow(String ref, String title, String description, RequirementCategory category, String acceptanceCriteria,
                                 EvidenceStatus status, String notApplicableReason, List<Evidence> evidence) {
    }

    /** Counts cover all requirements that match search and category, before the status filter. */
    public record Matrix(List<RequirementRow> items, Map<EvidenceStatus, Long> counts, String referenceVersion, boolean referenceIsRunningApp) {
    }

    public record Relation(String source, String target, String type, String rationale) {
    }

    public record LinkedFinding(String ref, String title, String status, String componentRef) {
    }

    public record RequirementDetail(RequirementRow requirement, List<Relation> relations, List<LinkedFinding> findings) {
    }

    public enum NodeType { COMPONENT, REQUIREMENT, INSPECTION, TEST, FINDING }

    /** state is the status of the record in its own vocabulary, parent is the asset, category or run it belongs to. */
    public record Node(String id, NodeType type, String label, String state, String parent, String componentRef) {
    }

    public record Edge(String source, String target, String type) {
    }

    public record Graph(List<Node> nodes, List<Edge> edges) {
    }

    public enum EventType { INSPECTION, FINDING, ACTION, REVIEW, TEST_RUN, IMPORT, PLANNING, OTHER }

    public record TimelineEvent(String id, Instant at, EventType type, String actor, String actorName, String summary, String recordRef,
                                String findingRef, String componentRef, String assetRef, boolean seeded) {
    }

    public enum HitType { ASSET, COMPONENT, REQUIREMENT, FINDING, TEST_RUN, WORK_PACKAGE, RISK, DECISION }

    /** A record found by the global search. parent is the asset of a component. */
    public record Hit(HitType type, String ref, String title, String parent) {
    }
}
