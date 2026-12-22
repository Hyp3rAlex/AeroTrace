package dev.aerotrace.planning;

import dev.aerotrace.common.PageResponse;
import dev.aerotrace.common.Search;
import dev.aerotrace.planning.PlanningRequests.SaveDecision;
import dev.aerotrace.planning.PlanningRequests.SaveRisk;
import dev.aerotrace.planning.PlanningRequests.SaveWorkPackage;
import dev.aerotrace.planning.PlanningRules.DecisionStatus;
import dev.aerotrace.planning.PlanningRules.RiskStatus;
import dev.aerotrace.planning.PlanningRules.WorkPackageStatus;
import dev.aerotrace.planning.PlanningViews.Counts;
import dev.aerotrace.planning.PlanningViews.Decision;
import dev.aerotrace.planning.PlanningViews.DueItem;
import dev.aerotrace.planning.PlanningViews.DueType;
import dev.aerotrace.planning.PlanningViews.Link;
import dev.aerotrace.planning.PlanningViews.LinkedAction;
import dev.aerotrace.planning.PlanningViews.Person;
import dev.aerotrace.planning.PlanningViews.Risk;
import dev.aerotrace.planning.PlanningViews.RiskCellFilter;
import dev.aerotrace.planning.PlanningViews.RiskCell;
import dev.aerotrace.planning.PlanningViews.WorkPackage;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Planning records as plain SQL. Changes carry the version the user saw, so a parallel change is never overwritten. */
@Repository
class PlanningRepository {

    private static final String WORK_PACKAGES = """
            SELECT w.*, u.username, u.display_name,
                   (SELECT count(*) FROM work_package_action l WHERE l.work_package_id = w.id) AS actions,
                   (SELECT count(*) FROM work_package_action l JOIN corrective_action a ON a.id = l.action_id
                     WHERE l.work_package_id = w.id AND a.status = 'DONE') AS actions_done,
                   (SELECT count(*) FROM risk r WHERE r.work_package_id = w.id) AS risks
              FROM work_package w JOIN app_user u ON u.id = w.owner_id""";
    private static final String RISKS = """
            SELECT r.*, u.username, u.display_name, w.ref AS wp_ref, w.title AS wp_title
              FROM risk r JOIN app_user u ON u.id = r.owner_id LEFT JOIN work_package w ON w.id = r.work_package_id""";
    private static final String DECISIONS = """
            SELECT d.*, p.username AS proposer, p.display_name AS proposer_name, b.username AS decider, b.display_name AS decider_name,
                   w.ref AS wp_ref, w.title AS wp_title, q.ref AS req_ref, q.title AS req_title, v.ref AS rev_ref, f.title AS rev_title,
                   o.ref AS old_ref, o.title AS old_title,
                   (SELECT n.ref FROM decision n WHERE n.supersedes_id = d.id AND n.status IN ('ACCEPTED', 'SUPERSEDED')) AS new_ref
              FROM decision d JOIN app_user p ON p.id = d.proposed_by_id LEFT JOIN app_user b ON b.id = d.decided_by_id
              LEFT JOIN work_package w ON w.id = d.work_package_id LEFT JOIN requirement q ON q.id = d.requirement_id
              LEFT JOIN technical_review v ON v.id = d.review_id LEFT JOIN finding f ON f.id = v.finding_id
              LEFT JOIN decision o ON o.id = d.supersedes_id""";

    /** Open dated records. {@code :until} is the last day that still counts as soon. */
    private static final String DUE = """
             FROM (
               SELECT 'FINDING' AS type, f.ref, f.title, NULL AS parent, f.owner_id, f.due_date FROM finding f WHERE f.status <> 'RESOLVED'
               UNION ALL SELECT 'ACTION', a.ref, a.description, f.ref, a.owner_id, a.due_date
                 FROM corrective_action a JOIN finding f ON f.id = a.finding_id WHERE a.status = 'OPEN'
               UNION ALL SELECT 'WORK_PACKAGE', ref, title, NULL, owner_id, due_date FROM work_package WHERE status IN ('PLANNED', 'ACTIVE')
               UNION ALL SELECT 'RISK', ref, title, NULL, owner_id, due_date FROM risk WHERE status = 'OPEN'
             ) x JOIN app_user u ON u.id = x.owner_id WHERE x.due_date <= :until""";

    private final JdbcClient sql;

    PlanningRepository(JdbcClient sql) {
        this.sql = sql;
    }

    PageResponse<WorkPackage> workPackages(String q, WorkPackageStatus status, LocalDate today, int page, int size) {
        return page(WORK_PACKAGES, "w.ref || ' ' || w.title || ' ' || u.display_name", "w.status", q, name(status), "", Map.of(),
                "w.status IN ('DONE', 'CANCELLED'), w.due_date, w.ref", page, size, workPackage(today));
    }

    Optional<WorkPackage> workPackage(String ref, LocalDate today) {
        return sql.sql(WORK_PACKAGES + " WHERE w.ref = ?").param(ref).query(workPackage(today)).optional();
    }

    /** The cell filter uses the same rule as {@link #riskMatrix()}: a risk counts while it is not closed. */
    PageResponse<Risk> risks(String q, RiskStatus status, RiskCellFilter cell, LocalDate today, int page, int size) {
        String where = " AND (:likelihood = 0 OR r.likelihood = :likelihood) AND (:impact = 0 OR r.impact = :impact)"
                + " AND (NOT :active OR r.status <> 'CLOSED')";
        Map<String, Object> params = Map.of("likelihood", cell.likelihood() == null ? 0 : cell.likelihood(),
                "impact", cell.impact() == null ? 0 : cell.impact(), "active", cell.active());
        return page(RISKS, "r.ref || ' ' || r.title || ' ' || u.display_name || ' ' || coalesce(w.ref, '')", "r.status", q, name(status),
                where, params, "r.status = 'CLOSED', r.score DESC, r.ref", page, size, risk(today));
    }

    Optional<Risk> risk(String ref, LocalDate today) {
        return sql.sql(RISKS + " WHERE r.ref = ?").param(ref).query(risk(today)).optional();
    }

    List<Risk> risksOf(String workPackage, LocalDate today) {
        return sql.sql(RISKS + " WHERE w.ref = ? ORDER BY r.score DESC, r.ref").param(workPackage).query(risk(today)).list();
    }

    PageResponse<Decision> decisions(String q, DecisionStatus status, int page, int size) {
        return page(DECISIONS, "d.ref || ' ' || d.title || ' ' || coalesce(w.ref, '') || ' ' || coalesce(q.ref, '') || ' ' || coalesce(v.ref, '')",
                "d.status", q, name(status), "", Map.of(), "d.status <> 'PROPOSED', d.ref DESC", page, size, DECISION);
    }

    Optional<Decision> decision(String ref) {
        return sql.sql(DECISIONS + " WHERE d.ref = ?").param(ref).query(DECISION).optional();
    }

    List<Decision> decisionsOf(String workPackage) {
        return sql.sql(DECISIONS + " WHERE w.ref = ? ORDER BY d.ref").param(workPackage).query(DECISION).list();
    }

    List<LinkedAction> actionsOf(String workPackage) {
        return sql.sql("""
                SELECT a.ref, a.description, a.status, a.due_date, f.ref AS finding_ref
                  FROM work_package w JOIN work_package_action l ON l.work_package_id = w.id
                  JOIN corrective_action a ON a.id = l.action_id JOIN finding f ON f.id = a.finding_id
                 WHERE w.ref = ? ORDER BY a.status DESC, a.due_date, a.ref""").param(workPackage).query(LinkedAction.class).list();
    }

    /** Actions that can be linked: those without a work package and those already in this one. */
    List<LinkedAction> linkable(String workPackage) {
        return sql.sql("""
                SELECT a.ref, a.description, a.status, a.due_date, f.ref AS finding_ref
                  FROM corrective_action a JOIN finding f ON f.id = a.finding_id
                  LEFT JOIN work_package_action l ON l.action_id = a.id LEFT JOIN work_package w ON w.id = l.work_package_id
                 WHERE (l.action_id IS NULL AND a.status = 'OPEN') OR w.ref = ? ORDER BY a.ref""").param(workPackage).query(LinkedAction.class).list();
    }

    /** Holds the row until the end of the transaction, so that linked records and the status cannot change past each other. */
    Optional<WorkPackageStatus> lockStatus(String ref) {
        return sql.sql("SELECT status FROM work_package WHERE ref = ? FOR UPDATE").param(ref)
                .query((rs, n) -> WorkPackageStatus.valueOf(rs.getString(1))).optional();
    }

    Optional<DecisionStatus> lockDecision(String ref) {
        return sql.sql("SELECT status FROM decision WHERE ref = ? FOR UPDATE").param(ref)
                .query((rs, n) -> DecisionStatus.valueOf(rs.getString(1))).optional();
    }

    long openRisks(String workPackage) {
        return sql.sql("SELECT count(*) FROM risk r JOIN work_package w ON w.id = r.work_package_id WHERE w.ref = ? AND r.status = 'OPEN'")
                .param(workPackage).query(Long.class).single();
    }

    String insert(SaveWorkPackage r, UUID owner, Instant now) {
        String ref = nextRef("WP", "work_package_ref_seq");
        sql.sql("""
                INSERT INTO work_package (id, ref, title, scope, deliverable, owner_id, due_date, status, created_at, updated_at)
                VALUES (:id, :ref, :title, :scope, :deliverable, :owner, :due, :status, :now, :now)""")
                .params(values(r, owner, now)).param("id", UUID.randomUUID()).param("ref", ref).update();
        return ref;
    }

    boolean update(String ref, SaveWorkPackage r, UUID owner, Instant now) {
        return sql.sql("""
                UPDATE work_package SET version = version + 1, title = :title, scope = :scope, deliverable = :deliverable, owner_id = :owner,
                       due_date = :due, status = :status, updated_at = :now WHERE ref = :ref AND version = :version""")
                .params(values(r, owner, now)).param("ref", ref).param("version", r.version()).update() == 1;
    }

    /** Replaces the links. Returns how many of the references could be linked. */
    int linkActions(String workPackage, Collection<String> actions) {
        sql.sql("DELETE FROM work_package_action WHERE work_package_id = (SELECT id FROM work_package WHERE ref = ?)").param(workPackage).update();
        return actions.isEmpty() ? 0 : sql.sql("""
                INSERT INTO work_package_action (action_id, work_package_id)
                SELECT a.id, w.id FROM corrective_action a, work_package w WHERE a.ref IN (:actions) AND w.ref = :ref
                ON CONFLICT DO NOTHING""").param("actions", actions).param("ref", workPackage).update();
    }

    String insert(SaveRisk r, UUID owner, Instant now) {
        String ref = nextRef("RSK", "risk_ref_seq");
        sql.sql("""
                INSERT INTO risk (id, ref, title, description, likelihood, impact, mitigation, residual_likelihood, residual_impact, owner_id,
                                  due_date, status, work_package_id, created_at, updated_at)
                VALUES (:id, :ref, :title, :description, :likelihood, :impact, :mitigation, :residualLikelihood, :residualImpact, :owner,
                        :due, :status, (SELECT id FROM work_package WHERE ref = :workPackage), :now, :now)""")
                .params(values(r, owner, now)).param("id", UUID.randomUUID()).param("ref", ref).update();
        return ref;
    }

    boolean update(String ref, SaveRisk r, UUID owner, Instant now) {
        return sql.sql("""
                UPDATE risk SET version = version + 1, title = :title, description = :description, likelihood = :likelihood, impact = :impact,
                       mitigation = :mitigation, residual_likelihood = :residualLikelihood, residual_impact = :residualImpact,
                       owner_id = :owner, due_date = :due, status = :status,
                       work_package_id = (SELECT id FROM work_package WHERE ref = :workPackage), updated_at = :now
                 WHERE ref = :ref AND version = :version""")
                .params(values(r, owner, now)).param("ref", ref).param("version", r.version()).update() == 1;
    }

    String insert(SaveDecision r, UUID proposer, Instant now) {
        String ref = nextRef("DEC", "decision_ref_seq");
        sql.sql("""
                INSERT INTO decision (id, ref, title, context, alternatives, outcome, rationale, status, proposed_by_id, work_package_id,
                                      requirement_id, review_id, supersedes_id, created_at, updated_at)
                VALUES (:id, :ref, :title, :context, :alternatives, :outcome, :rationale, 'PROPOSED', :proposer,
                        (SELECT id FROM work_package WHERE ref = :workPackage), (SELECT id FROM requirement WHERE ref = :requirement),
                        (SELECT id FROM technical_review WHERE ref = :review), (SELECT id FROM decision WHERE ref = :supersedes), :now, :now)""")
                .params(values(r, now)).param("id", UUID.randomUUID()).param("ref", ref).param("proposer", proposer).update();
        return ref;
    }

    boolean update(String ref, SaveDecision r, Instant now) {
        return sql.sql("""
                UPDATE decision SET version = version + 1, title = :title, context = :context, alternatives = :alternatives, outcome = :outcome,
                       rationale = :rationale, work_package_id = (SELECT id FROM work_package WHERE ref = :workPackage),
                       requirement_id = (SELECT id FROM requirement WHERE ref = :requirement),
                       review_id = (SELECT id FROM technical_review WHERE ref = :review),
                       supersedes_id = (SELECT id FROM decision WHERE ref = :supersedes), updated_at = :now
                 WHERE ref = :ref AND version = :version AND status = 'PROPOSED'""")
                .params(values(r, now)).param("ref", ref).param("version", r.version()).update() == 1;
    }

    boolean decide(String ref, long version, DecisionStatus status, UUID decider, String note, Instant now) {
        return sql.sql("""
                UPDATE decision SET version = version + 1, status = ?, decided_by_id = ?, decided_at = ?, decision_note = ?, updated_at = ?
                 WHERE ref = ? AND version = ? AND status = 'PROPOSED'""")
                .params(status.name(), decider, utc(now), note, utc(now), ref, version).update() == 1;
    }

    void supersede(String ref, Instant now) {
        sql.sql("UPDATE decision SET version = version + 1, status = 'SUPERSEDED', updated_at = ? WHERE ref = ? AND status = 'ACCEPTED'")
                .params(utc(now), ref).update();
    }

    /** @param table one of the fixed names used by the service, never user input */
    boolean exists(String table, String ref) {
        return sql.sql("SELECT EXISTS (SELECT 1 FROM " + table + " WHERE ref = ?)").param(ref).query(Boolean.class).single();
    }

    Counts counts(LocalDate today) {
        return sql.sql("""
                SELECT (SELECT count(*) FROM finding) AS findings,
                       (SELECT count(*) FROM finding WHERE status <> 'RESOLVED') AS findings_active,
                       (SELECT count(*) FROM finding WHERE status <> 'RESOLVED' AND due_date < :today) AS findings_overdue,
                       (SELECT count(*) FROM technical_review WHERE outcome IS NULL) AS reviews_pending,
                       (SELECT min(submitted_at) FROM technical_review WHERE outcome IS NULL) AS oldest_review,
                       (SELECT count(*) FROM corrective_action) AS actions,
                       (SELECT count(*) FROM corrective_action WHERE status = 'OPEN') AS actions_open,
                       (SELECT count(*) FROM corrective_action WHERE status = 'OPEN' AND due_date < :today) AS actions_overdue,
                       (SELECT count(*) FROM work_package) AS packages,
                       (SELECT count(*) FROM work_package WHERE status IN ('PLANNED', 'ACTIVE')) AS packages_open,
                       (SELECT count(*) FROM work_package WHERE status IN ('PLANNED', 'ACTIVE') AND due_date < :today) AS packages_overdue,
                       (SELECT count(*) FROM risk) AS risks,
                       (SELECT count(*) FROM risk WHERE status <> 'CLOSED') AS risks_active,
                       (SELECT count(*) FROM risk WHERE status <> 'CLOSED' AND score >= 15) AS risks_high,
                       (SELECT count(*) FROM decision) AS decisions,
                       (SELECT count(*) FROM decision WHERE status = 'PROPOSED') AS decisions_proposed""")
                .param("today", today).query((rs, n) -> new Counts(rs.getInt("findings"), rs.getInt("findings_active"), rs.getInt("findings_overdue"),
                        rs.getInt("reviews_pending"), instant(rs, "oldest_review"), rs.getInt("actions"), rs.getInt("actions_open"),
                        rs.getInt("actions_overdue"), rs.getInt("packages"), rs.getInt("packages_open"), rs.getInt("packages_overdue"),
                        rs.getInt("risks"), rs.getInt("risks_active"), rs.getInt("risks_high"), rs.getInt("decisions"),
                        rs.getInt("decisions_proposed"))).single();
    }

    int dueCount(LocalDate until) {
        return sql.sql("SELECT count(*) " + DUE).param("until", until).query(Integer.class).single();
    }

    List<DueItem> due(LocalDate until, LocalDate today, int limit) {
        return sql.sql("SELECT x.*, u.display_name " + DUE + " ORDER BY x.due_date, x.ref LIMIT :limit").param("until", until).param("limit", limit)
                .query((rs, n) -> new DueItem(DueType.valueOf(rs.getString("type")), rs.getString("ref"), rs.getString("title"),
                        rs.getString("parent"), rs.getString("display_name"), date(rs), date(rs).isBefore(today))).list();
    }

    List<RiskCell> riskMatrix() {
        return sql.sql("SELECT likelihood, impact, count(*)::int AS count FROM risk WHERE status <> 'CLOSED' GROUP BY likelihood, impact")
                .query(RiskCell.class).list();
    }

    /** {@code columns}, {@code text} and {@code order} are constants of this class; user input is only bound as parameters. */
    /** {@code extra} adds conditions to the filter, with their parameters in {@code extraParams}. */
    private <T> PageResponse<T> page(String select, String text, String statusColumn, String q, String status, String extra,
                                     Map<String, Object> extraParams, String order, int page, int size, RowMapper<T> mapper) {
        String where = " WHERE (" + text + ") ILIKE '%' || :literal || '%' AND (:status = '' OR " + statusColumn + " = :status)" + extra;
        Map<String, Object> params = new HashMap<>(extraParams);
        params.put("literal", Search.literal(q));
        params.put("status", status);
        long total = sql.sql("SELECT count(*) FROM (" + select + where + ") counted").params(params).query(Long.class).single();
        List<T> items = sql.sql(select + where + " ORDER BY " + order + " LIMIT :size OFFSET :offset").params(params)
                .param("size", size).param("offset", (long) page * size).query(mapper).list();
        return new PageResponse<>(items, page, size, total);
    }

    private static Map<String, Object> values(SaveWorkPackage r, UUID owner, Instant now) {
        return Map.of("title", r.title().strip(), "scope", r.scope().strip(), "deliverable", r.deliverable().strip(), "owner", owner,
                "due", r.dueDate(), "status", r.status().name(), "now", utc(now));
    }

    private static Map<String, Object> values(SaveRisk r, UUID owner, Instant now) {
        Map<String, Object> v = new HashMap<>(Map.of("title", r.title().strip(), "description", r.description().strip(),
                "likelihood", r.likelihood(), "impact", r.impact(), "mitigation", r.mitigation().strip(), "owner", owner,
                "due", r.dueDate(), "status", r.status().name(), "now", utc(now)));
        v.put("residualLikelihood", r.residualLikelihood());
        v.put("residualImpact", r.residualImpact());
        v.put("workPackage", r.workPackage());
        return v;
    }

    private static Map<String, Object> values(SaveDecision r, Instant now) {
        Map<String, Object> v = new HashMap<>(Map.of("title", r.title().strip(), "context", r.context().strip(),
                "alternatives", r.alternatives().strip(), "outcome", r.outcome().strip(), "rationale", r.rationale().strip(), "now", utc(now)));
        v.put("workPackage", r.workPackage());
        v.put("requirement", r.requirement());
        v.put("review", r.review());
        v.put("supersedes", r.supersedes());
        return v;
    }

    private static RowMapper<WorkPackage> workPackage(LocalDate today) {
        return (rs, n) -> {
            WorkPackageStatus status = WorkPackageStatus.valueOf(rs.getString("status"));
            return new WorkPackage(rs.getString("ref"), rs.getLong("version"), rs.getString("title"), rs.getString("scope"),
                    rs.getString("deliverable"), person(rs, "username", "display_name"), date(rs), !status.closed() && date(rs).isBefore(today),
                    status, rs.getInt("actions"), rs.getInt("actions_done"), rs.getInt("risks"), instant(rs, "updated_at"));
        };
    }

    private static RowMapper<Risk> risk(LocalDate today) {
        return (rs, n) -> {
            RiskStatus status = RiskStatus.valueOf(rs.getString("status"));
            Integer residual = rs.getObject("residual_score", Integer.class);
            return new Risk(rs.getString("ref"), rs.getLong("version"), rs.getString("title"), rs.getString("description"),
                    rs.getInt("likelihood"), rs.getInt("impact"), rs.getInt("score"), PlanningRules.level(rs.getInt("score")),
                    rs.getString("mitigation"), rs.getObject("residual_likelihood", Integer.class), rs.getObject("residual_impact", Integer.class),
                    residual, residual == null ? null : PlanningRules.level(residual), person(rs, "username", "display_name"), date(rs),
                    status == RiskStatus.OPEN && date(rs).isBefore(today), status, link(rs, "wp"), instant(rs, "updated_at"));
        };
    }

    private static final RowMapper<Decision> DECISION = (rs, n) -> new Decision(rs.getString("ref"), rs.getLong("version"), rs.getString("title"),
            rs.getString("context"), rs.getString("alternatives"), rs.getString("outcome"), rs.getString("rationale"),
            DecisionStatus.valueOf(rs.getString("status")), person(rs, "proposer", "proposer_name"), person(rs, "decider", "decider_name"),
            instant(rs, "decided_at"), rs.getString("decision_note"), link(rs, "wp"), link(rs, "req"), link(rs, "rev"), link(rs, "old"),
            rs.getString("new_ref"), instant(rs, "updated_at"));

    private String nextRef(String prefix, String sequence) {
        return prefix + "-" + sql.sql("SELECT nextval('" + sequence + "')").query(Long.class).single();
    }

    private static String name(Enum<?> value) {
        return value == null ? "" : value.name();
    }

    private static Person person(ResultSet rs, String username, String name) throws SQLException {
        return rs.getString(username) == null ? null : new Person(rs.getString(username), rs.getString(name));
    }

    private static Link link(ResultSet rs, String prefix) throws SQLException {
        String ref = rs.getString(prefix + "_ref");
        return ref == null ? null : new Link(ref, rs.getString(prefix + "_title"));
    }

    private static LocalDate date(ResultSet rs) throws SQLException {
        return rs.getObject("due_date", LocalDate.class);
    }

    private static Instant instant(ResultSet rs, String column) throws SQLException {
        OffsetDateTime value = rs.getObject(column, OffsetDateTime.class);
        return value == null ? null : value.toInstant();
    }

    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }
}
