package dev.aerotrace.traceability;

import dev.aerotrace.asset.RequirementCategory;
import dev.aerotrace.common.PageResponse;
import dev.aerotrace.common.Search;
import dev.aerotrace.traceability.EvidenceStatus.Check;
import dev.aerotrace.traceability.TraceabilityViews.Evidence;
import dev.aerotrace.traceability.TraceabilityViews.EventType;
import dev.aerotrace.traceability.TraceabilityViews.EvidenceType;
import dev.aerotrace.traceability.TraceabilityViews.Hit;
import dev.aerotrace.traceability.TraceabilityViews.HitType;
import dev.aerotrace.traceability.TraceabilityViews.LinkedFinding;
import dev.aerotrace.traceability.TraceabilityViews.Relation;
import dev.aerotrace.traceability.TraceabilityViews.TimelineEvent;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Read model across assets, quality records and test evidence (ADR 0006). */
@Repository
class TraceabilityRepository {

    record RequirementRecord(UUID id, String ref, String title, String description, RequirementCategory category, String acceptanceCriteria,
                             String notApplicableReason) {
    }

    record InspectionRecord(String ref, String requirementRef, String componentRef, String assetRef, String outcome) {
    }

    record FindingRecord(String ref, String title, String status, String requirementRef, String componentRef, String inspectionRef,
                         String evidenceRef) {
    }

    record ComponentRecord(String ref, String name, String assetRef) {
    }

    private final JdbcClient sql;

    TraceabilityRepository(JdbcClient sql) {
        this.sql = sql;
    }

    /** An exact reference comes first, then titles that start with the text, then everything else that contains it. */
    List<Hit> search(String q) {
        return sql.sql("""
                SELECT type, ref, title, parent FROM (
                  SELECT 'ASSET' AS type, 1 AS kind, ref, name AS title, NULL AS parent, ref || ' ' || name || ' ' || serial_number AS text FROM asset
                  UNION ALL SELECT 'COMPONENT', 2, c.ref, c.name, a.ref, c.ref || ' ' || c.name FROM asset_component c JOIN asset a ON a.id = c.asset_id
                  UNION ALL SELECT 'FINDING', 3, ref, title, NULL, ref || ' ' || title FROM finding
                  UNION ALL SELECT 'REQUIREMENT', 4, ref, title, NULL, ref || ' ' || title FROM requirement
                  UNION ALL SELECT 'WORK_PACKAGE', 5, ref, title, NULL, ref || ' ' || title FROM work_package
                  UNION ALL SELECT 'RISK', 6, ref, title, NULL, ref || ' ' || title FROM risk
                  UNION ALL SELECT 'DECISION', 7, ref, title, NULL, ref || ' ' || title FROM decision
                  UNION ALL SELECT 'TEST_RUN', 8, ref, 'Software test run on ' || left(commit_sha, 7), NULL, ref || ' ' || commit_sha
                    FROM verification_run
                ) records
                WHERE text ILIKE '%' || :literal || '%'
                ORDER BY lower(ref) = lower(:exact) DESC, title ILIKE :literal || '%' DESC, kind, ref
                LIMIT 12""")
                .param("literal", Search.literal(q)).param("exact", q.strip())
                .query((rs, n) -> new Hit(HitType.valueOf(rs.getString("type")), rs.getString("ref"), rs.getString("title"),
                        rs.getString("parent"))).list();
    }

    List<RequirementRecord> requirements() {
        return sql.sql("SELECT * FROM requirement WHERE status = 'APPROVED' ORDER BY ref").query((rs, n) -> new RequirementRecord(
                rs.getObject("id", UUID.class), rs.getString("ref"), rs.getString("title"), rs.getString("description"),
                RequirementCategory.valueOf(rs.getString("category")), rs.getString("acceptance_criteria"),
                rs.getString("not_applicable_reason"))).list();
    }

    Optional<String> newestTestedCommit() {
        return sql.sql("SELECT commit_sha FROM verification_run ORDER BY executed_at DESC, ref DESC LIMIT 1").query(String.class).optional();
    }

    /** Evidence per requirement reference: one entry for each component or linked test, also when there is no result. */
    Map<String, List<Evidence>> evidence(String referenceVersion) {
        Map<String, List<Evidence>> result = new LinkedHashMap<>();
        sql.sql("""
                SELECT r.ref AS requirement, c.ref AS component, c.name, a.ref AS asset, i.ref AS inspection, i.outcome, i.created_at, w.changed_at
                FROM component_requirement cr
                JOIN requirement r ON r.id = cr.requirement_id JOIN asset_component c ON c.id = cr.component_id JOIN asset a ON a.id = c.asset_id
                LEFT JOIN LATERAL (SELECT * FROM inspection x WHERE x.component_id = cr.component_id AND x.requirement_id = cr.requirement_id
                                   ORDER BY x.created_at DESC, x.ref DESC LIMIT 1) i ON true
                LEFT JOIN LATERAL (SELECT max(ca.completed_at) AS changed_at FROM corrective_action ca JOIN finding f ON f.id = ca.finding_id
                                   JOIN inspection x ON x.id = f.inspection_id
                                   WHERE x.component_id = cr.component_id AND x.requirement_id = cr.requirement_id) w ON true
                ORDER BY r.ref, a.ref, c.sort_index""").query(rs -> {
            Instant at = instant(rs, "created_at");
            Instant changed = instant(rs, "changed_at");
            Check check = at == null ? Check.MISSING : "FAIL".equals(rs.getString("outcome")) ? Check.FAILED
                    : changed != null && changed.isAfter(at) ? Check.STALE : Check.PASSED;
            String note = check == Check.MISSING ? "Never inspected" : check == Check.STALE ? "A corrective action was completed after this inspection" : null;
            result.computeIfAbsent(rs.getString("requirement"), k -> new ArrayList<>()).add(new Evidence(EvidenceType.INSPECTION,
                    rs.getString("component"), rs.getString("name"), check, rs.getString("inspection"), at, null, rs.getString("asset"), null, note));
        });
        sql.sql("""
                SELECT r.ref AS requirement, rt.test_key, rt.rationale, x.* FROM requirement_test rt JOIN requirement r ON r.id = rt.requirement_id
                LEFT JOIN LATERAL (
                    SELECT v.ref AS run, v.commit_sha, v.executed_at, v.working_tree_clean,
                           count(*) FILTER (WHERE t.status IN ('FAILED', 'ERROR')) AS bad, count(*) FILTER (WHERE t.status = 'PASSED') AS good
                    FROM verification_test t JOIN verification_suite s ON s.id = t.suite_id JOIN verification_run v ON v.id = s.run_id
                    WHERE t.test_key = rt.test_key GROUP BY v.id ORDER BY v.executed_at DESC, v.ref DESC LIMIT 1) x ON true
                ORDER BY r.ref, rt.linked_at, rt.test_key""").query(rs -> {
            String key = rs.getString("test_key");
            String version = rs.getString("commit_sha");
            Check check = Check.PASSED;
            String note = null;
            if (version == null) {
                check = Check.MISSING;
                note = "No imported run contains this test";
            } else if (rs.getInt("bad") > 0) {
                check = Check.FAILED;
            } else if (rs.getInt("good") == 0) {
                check = Check.MISSING;
                note = "Skipped in the newest run that contains it";
            } else if (!version.equals(referenceVersion)) {
                check = Check.STALE;
                note = "Result belongs to another version";
            } else if (!rs.getBoolean("working_tree_clean")) {
                check = Check.STALE;
                note = "Tested with uncommitted changes";
            }
            result.computeIfAbsent(rs.getString("requirement"), k -> new ArrayList<>()).add(new Evidence(EvidenceType.TEST, key,
                    key.substring(key.indexOf('#') + 1), check, rs.getString("run"), instant(rs, "executed_at"), version, null,
                    rs.getString("rationale"), note));
        });
        return result;
    }

    List<Relation> relations() {
        return sql.sql("""
                SELECT s.ref AS source, t.ref AS target, x.type, x.rationale FROM requirement_relation x JOIN requirement s ON s.id = x.source_id
                JOIN requirement t ON t.id = x.target_id WHERE s.status = 'APPROVED' AND t.status = 'APPROVED' ORDER BY s.ref, t.ref""")
                .query(Relation.class).list();
    }

    List<ComponentRecord> components() {
        return sql.sql("SELECT c.ref, c.name, a.ref AS asset_ref FROM asset_component c JOIN asset a ON a.id = c.asset_id ORDER BY a.ref, c.sort_index")
                .query(ComponentRecord.class).list();
    }

    List<InspectionRecord> inspections() {
        return sql.sql("""
                SELECT i.ref, r.ref AS requirement_ref, c.ref AS component_ref, a.ref AS asset_ref, i.outcome FROM inspection i
                JOIN requirement r ON r.id = i.requirement_id JOIN asset_component c ON c.id = i.component_id JOIN asset a ON a.id = c.asset_id
                ORDER BY i.ref""").query(InspectionRecord.class).list();
    }

    List<FindingRecord> findings() {
        return sql.sql("""
                SELECT f.ref, f.title, f.status, r.ref AS requirement_ref, c.ref AS component_ref, i.ref AS inspection_ref,
                       (SELECT e.ref FROM technical_review t JOIN inspection e ON e.id = t.evidence_inspection_id WHERE t.finding_id = f.id
                        ORDER BY t.submitted_at DESC LIMIT 1) AS evidence_ref
                FROM finding f JOIN inspection i ON i.id = f.inspection_id JOIN requirement r ON r.id = i.requirement_id
                JOIN asset_component c ON c.id = i.component_id ORDER BY f.ref""").query(FindingRecord.class).list();
    }

    List<LinkedFinding> findingsOf(String requirementRef) {
        return findings().stream().filter(f -> f.requirementRef().equals(requirementRef))
                .map(f -> new LinkedFinding(f.ref(), f.title(), f.status(), f.componentRef())).toList();
    }

    List<String> testKeys(String like) {
        return sql.sql("SELECT DISTINCT test_key FROM verification_test WHERE test_key ILIKE ? ORDER BY test_key LIMIT 50").param("%" + like + "%")
                .query(String.class).list();
    }

    boolean testExists(String key) {
        return sql.sql("SELECT EXISTS (SELECT 1 FROM verification_test WHERE test_key = ?)").param(key).query(Boolean.class).single();
    }

    /** Returns false when the link already exists. */
    boolean link(UUID requirementId, String key, String rationale, String actor, Instant at) {
        return sql.sql("INSERT INTO requirement_test (requirement_id, test_key, rationale, linked_by, linked_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING")
                .params(requirementId, key, rationale, actor, at.atOffset(ZoneOffset.UTC)).update() == 1;
    }

    boolean unlink(UUID requirementId, String key) {
        return sql.sql("DELETE FROM requirement_test WHERE requirement_id = ? AND test_key = ?").params(requirementId, key).update() == 1;
    }

    /** The audit trail is the source for recorded events. Software test runs are added with the time they were executed. */
    PageResponse<TimelineEvent> timeline(List<EventType> types, String actor, String like, String recordRef, Instant from, Instant to, int page, int size) {
        String from_ = """
                 FROM (
                  SELECT 'A' || e.id AS id, e.id AS seq, e.occurred_at AS at, e.actor, u.display_name AS actor_name, e.summary, e.entity_ref AS record_ref,
                         e.finding_ref, c.ref AS component_ref, a.ref AS asset_ref, e.source = 'SEED' AS seeded,
                         CASE WHEN e.action IN ('FINDING_SUBMIT', 'FINDING_APPROVE', 'FINDING_REJECT') THEN 'REVIEW'
                              WHEN e.entity_type IN ('INSPECTION', 'FINDING', 'ACTION') THEN e.entity_type
                              WHEN e.entity_type IN ('WORK_PACKAGE', 'RISK', 'DECISION') THEN 'PLANNING'
                              WHEN e.entity_type = 'VERIFICATION_RUN' THEN 'IMPORT' ELSE 'OTHER' END AS type
                  FROM audit_event e LEFT JOIN app_user u ON u.username = e.actor
                  LEFT JOIN inspection i ON i.ref = e.entity_ref LEFT JOIN finding f ON f.ref = e.finding_ref LEFT JOIN inspection fi ON fi.id = f.inspection_id
                  LEFT JOIN asset_component c ON c.id = COALESCE(i.component_id, fi.component_id) LEFT JOIN asset a ON a.id = c.asset_id
                  UNION ALL
                  SELECT 'V' || v.ref, 0, v.executed_at, NULL, CASE v.source WHEN 'LOCAL' THEN 'Local test run' ELSE 'GitHub Actions' END,
                         'Software test run on commit ' || left(v.commit_sha, 7) || ': ' ||
                         (SELECT count(*) || ' tests, ' || count(*) FILTER (WHERE t.status IN ('FAILED', 'ERROR')) || ' failed'
                          FROM verification_test t JOIN verification_suite s ON s.id = t.suite_id WHERE s.run_id = v.id),
                         v.ref, NULL, NULL, NULL, false, 'TEST_RUN'
                  FROM verification_run v) x
                 WHERE x.type IN (:types) AND (:actor = '' OR x.actor = :actor) AND (:like = '%%' OR x.summary ILIKE :like OR x.record_ref ILIKE :like)
                   AND (:record = '' OR :record IN (x.record_ref, x.finding_ref, x.component_ref, x.asset_ref)) AND x.at >= :from AND x.at < :to
                """;
        Map<String, Object> params = Map.of("types", types.stream().map(Enum::name).toList(), "actor", actor, "like", "%" + like + "%",
                "record", recordRef, "from", from.atOffset(ZoneOffset.UTC), "to", to.atOffset(ZoneOffset.UTC));
        long total = sql.sql("SELECT count(*)" + from_).params(params).query(Long.class).single();
        List<TimelineEvent> items = sql.sql("SELECT x.*" + from_ + " ORDER BY x.at DESC, x.seq DESC, x.id DESC LIMIT :size OFFSET :offset").params(params)
                .param("size", size).param("offset", (long) page * size)
                .query((rs, n) -> new TimelineEvent(rs.getString("id"), instant(rs, "at"), EventType.valueOf(rs.getString("type")), rs.getString("actor"),
                        rs.getString("actor_name"), rs.getString("summary"), rs.getString("record_ref"), rs.getString("finding_ref"),
                        rs.getString("component_ref"), rs.getString("asset_ref"), rs.getBoolean("seeded"))).list();
        return new PageResponse<>(items, page, size, total);
    }

    private static Instant instant(ResultSet rs, String column) throws SQLException {
        OffsetDateTime value = rs.getObject(column, OffsetDateTime.class);
        return value == null ? null : value.toInstant();
    }
}
