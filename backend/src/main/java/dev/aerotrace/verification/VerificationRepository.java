package dev.aerotrace.verification;

import dev.aerotrace.common.PageResponse;
import dev.aerotrace.common.Search;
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
import dev.aerotrace.verification.VerificationViews.Counts;
import dev.aerotrace.verification.VerificationViews.RunDetail;
import dev.aerotrace.verification.VerificationViews.RunSummary;
import dev.aerotrace.verification.VerificationViews.SuiteView;
import dev.aerotrace.verification.VerificationViews.TestView;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Plain SQL: evidence is written once, in bulk, and read as summaries (ADR 0005). There is no update and no delete. */
@Repository
class VerificationRepository {

    private static final String COUNTS = """
            count(t.id) AS total, count(t.id) FILTER (WHERE t.status = 'PASSED') AS passed, count(t.id) FILTER (WHERE t.status = 'FAILED') AS failed,
            count(t.id) FILTER (WHERE t.status = 'ERROR') AS errors, count(t.id) FILTER (WHERE t.status = 'SKIPPED') AS skipped""";
    private static final String RUN = "SELECT r.*, u.display_name AS imported_by, " + COUNTS + """
             FROM verification_run r JOIN app_user u ON u.id = r.imported_by_id
             LEFT JOIN verification_suite s ON s.run_id = r.id LEFT JOIN verification_test t ON t.suite_id = s.id
            """;

    private final JdbcClient sql;
    private final JdbcTemplate batch;
    private final String revision;

    VerificationRepository(JdbcClient sql, JdbcTemplate batch, @Value("${aerotrace.revision:}") String revision) {
        this.sql = sql;
        this.batch = batch;
        this.revision = revision.strip();
    }

    Optional<String> refByFingerprint(String fingerprint) {
        return sql.sql("SELECT ref FROM verification_run WHERE fingerprint = ?").param(fingerprint).query(String.class).optional();
    }

    Optional<String> refByCiRun(String ciRunId) {
        return sql.sql("SELECT ref FROM verification_run WHERE ci_run_id = ?").param(ciRunId).query(String.class).optional();
    }

    String insert(EvidenceFile file, RunStatus status, String fingerprint, Instant importedAt, UUID importedBy) {
        UUID runId = UUID.randomUUID();
        String ref = "VRN-" + sql.sql("SELECT nextval('verification_run_ref_seq')").query(Long.class).single();
        sql.sql("""
                INSERT INTO verification_run (id, ref, source, environment, commit_sha, branch, working_tree_clean, executed_at, ci_run_id,
                                              ci_run_url, fingerprint, status, imported_at, imported_by_id)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""")
                .params(runId, ref, file.source().name(), file.environment(), file.commitSha(), file.branch(), file.workingTreeClean(),
                        utc(file.executedAt()), file.ciRunId(), file.ciRunUrl(), fingerprint, status.name(), utc(importedAt), importedBy)
                .update();
        List<Object[]> stages = new ArrayList<>();
        for (Stage s : file.stages()) {
            stages.add(new Object[] {runId, s.stage().name(), s.stage().ordinal(), s.status().name(), s.durationMs(), s.detail()});
        }
        batch.batchUpdate("INSERT INTO verification_stage (run_id, stage, position, status, duration_ms, detail) VALUES (?, ?, ?, ?, ?, ?)", stages);
        List<Object[]> suites = new ArrayList<>();
        List<Object[]> tests = new ArrayList<>();
        for (Suite suite : file.suites()) {
            UUID suiteId = UUID.randomUUID();
            suites.add(new Object[] {suiteId, runId, suites.size(), suite.category().name(), suite.name(), suite.durationMs(), suite.reportName(),
                    suite.reportSha256()});
            int position = 0;
            for (TestResult t : suite.tests()) {
                tests.add(new Object[] {UUID.randomUUID(), suiteId, position++, t.key(), t.name(), t.status().name(), t.durationMs(), t.message()});
            }
        }
        batch.batchUpdate("""
                INSERT INTO verification_suite (id, run_id, position, category, name, duration_ms, report_name, report_sha256)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)""", suites);
        batch.batchUpdate("""
                INSERT INTO verification_test (id, suite_id, position, test_key, name, status, duration_ms, message)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)""", tests);
        for (Coverage c : file.coverage()) {
            sql.sql("INSERT INTO verification_coverage (run_id, scope, metric, covered, total, minimum) VALUES (?, ?, ?, ?, ?, ?)")
                    .params(runId, c.scope().name(), c.metric().name(), c.covered(), c.total(), c.minimum()).update();
        }
        return ref;
    }

    PageResponse<RunSummary> runs(String q, RunStatus status, Source source, String branch, int page, int size) {
        String where = """
                 WHERE (:q = '' OR r.ref ILIKE :like OR r.branch ILIKE :like OR r.commit_sha ILIKE :like)
                   AND (:status = '' OR r.status = :status) AND (:source = '' OR r.source = :source)
                   AND (:branch = '' OR r.branch = :branch)
                """;
        String literal = Search.literal(q);
        String like = "%" + literal + "%";
        String statusName = status == null ? "" : status.name();
        String sourceName = source == null ? "" : source.name();
        long total = sql.sql("SELECT count(*) FROM verification_run r" + where).param("q", literal).param("like", like)
                .param("status", statusName).param("source", sourceName).param("branch", branch).query(Long.class).single();
        List<RunSummary> items = sql.sql(RUN + where + " GROUP BY r.id, u.display_name ORDER BY r.executed_at DESC, r.ref DESC LIMIT :size OFFSET :offset")
                .param("q", literal).param("like", like).param("status", statusName).param("source", sourceName).param("branch", branch)
                .param("size", size).param("offset", (long) page * size)
                .query((rs, n) -> summary(rs)).list();
        return new PageResponse<>(items, page, size, total);
    }

    Optional<RunDetail> detail(String ref) {
        return sql.sql(RUN + " WHERE r.ref = :ref GROUP BY r.id, u.display_name").param("ref", ref)
                .query((rs, n) -> new RunDetail(summary(rs), instant(rs, "imported_at"), rs.getString("imported_by"),
                        stages(rs.getObject("id", UUID.class)), suites(rs.getObject("id", UUID.class))))
                .optional();
    }

    PageResponse<TestView> tests(String ref, String q, List<TestStatus> statuses, UUID suite, int page, int size) {
        String from = """
                 FROM verification_test t JOIN verification_suite s ON s.id = t.suite_id JOIN verification_run r ON r.id = s.run_id
                 WHERE r.ref = :ref AND t.status IN (:statuses) AND (:q = '' OR t.name ILIKE :like OR s.name ILIKE :like)
                   AND (CAST(:suite AS uuid) IS NULL OR s.id = CAST(:suite AS uuid))
                """;
        List<String> names = (statuses == null || statuses.isEmpty() ? List.of(TestStatus.values()) : statuses).stream().map(Enum::name).toList();
        String literal = Search.literal(q);
        String suiteId = suite == null ? null : suite.toString();
        long total = sql.sql("SELECT count(*)" + from).param("ref", ref).param("statuses", names).param("q", literal)
                .param("like", "%" + literal + "%").param("suite", suiteId).query(Long.class).single();
        // what needs attention comes first
        List<TestView> items = sql.sql("SELECT t.*, s.name AS suite_name, s.category" + from + """
                 ORDER BY CASE t.status WHEN 'FAILED' THEN 0 WHEN 'ERROR' THEN 1 WHEN 'SKIPPED' THEN 2 ELSE 3 END, s.position, t.position
                 LIMIT :size OFFSET :offset""").param("ref", ref).param("statuses", names).param("q", literal)
                .param("like", "%" + literal + "%").param("suite", suiteId).param("size", size).param("offset", (long) page * size)
                .query((rs, n) -> test(rs)).list();
        return new PageResponse<>(items, page, size, total);
    }

    List<TestView> allTests(String ref) {
        return sql.sql("""
                SELECT t.*, s.name AS suite_name, s.category FROM verification_test t JOIN verification_suite s ON s.id = t.suite_id
                JOIN verification_run r ON r.id = s.run_id WHERE r.ref = ? ORDER BY s.position, t.position""").param(ref)
                .query((rs, n) -> test(rs)).list();
    }

    private List<Stage> stages(UUID runId) {
        return sql.sql("SELECT * FROM verification_stage WHERE run_id = ? ORDER BY position").param(runId)
                .query((rs, n) -> new Stage(StageName.valueOf(rs.getString("stage")), StageStatus.valueOf(rs.getString("status")),
                        rs.getObject("duration_ms", Long.class), rs.getString("detail"))).list();
    }

    private List<SuiteView> suites(UUID runId) {
        return sql.sql("SELECT s.*, " + COUNTS + " FROM verification_suite s JOIN verification_test t ON t.suite_id = s.id WHERE s.run_id = ? "
                        + "GROUP BY s.id ORDER BY s.position").param(runId)
                .query((rs, n) -> new SuiteView(rs.getObject("id", UUID.class), Category.valueOf(rs.getString("category")), rs.getString("name"),
                        rs.getLong("duration_ms"), rs.getString("report_name"), rs.getString("report_sha256"), counts(rs))).list();
    }

    private List<Coverage> coverage(UUID runId) {
        return sql.sql("SELECT * FROM verification_coverage WHERE run_id = ? ORDER BY scope, metric DESC").param(runId)
                .query((rs, n) -> new Coverage(Scope.valueOf(rs.getString("scope")), Metric.valueOf(rs.getString("metric")),
                        rs.getInt("covered"), rs.getInt("total"), rs.getBigDecimal("minimum"))).list();
    }

    private RunSummary summary(ResultSet rs) throws SQLException {
        String commit = rs.getString("commit_sha");
        return new RunSummary(rs.getString("ref"), RunStatus.valueOf(rs.getString("status")), Source.valueOf(rs.getString("source")),
                rs.getString("environment"), commit, rs.getString("branch"), rs.getBoolean("working_tree_clean"), instant(rs, "executed_at"),
                rs.getString("ci_run_url"), counts(rs), coverage(rs.getObject("id", UUID.class)),
                revision.isEmpty() ? null : revision.equals(commit));
    }

    private static TestView test(ResultSet rs) throws SQLException {
        return new TestView(rs.getString("test_key"), rs.getString("name"), TestStatus.valueOf(rs.getString("status")), rs.getLong("duration_ms"),
                rs.getString("message"), rs.getObject("suite_id", UUID.class), rs.getString("suite_name"), Category.valueOf(rs.getString("category")));
    }

    private static Counts counts(ResultSet rs) throws SQLException {
        return new Counts(rs.getInt("total"), rs.getInt("passed"), rs.getInt("failed"), rs.getInt("errors"), rs.getInt("skipped"));
    }

    private static Instant instant(ResultSet rs, String column) throws SQLException {
        return rs.getObject(column, OffsetDateTime.class).toInstant();
    }

    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }
}
