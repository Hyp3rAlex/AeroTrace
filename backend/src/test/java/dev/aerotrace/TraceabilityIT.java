package dev.aerotrace;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItems;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;

class TraceabilityIT extends PostgresIT {

    private static final String KEY = "backend:dev.aerotrace.quality.FindingWorkflowTest#nobodyReviewsTheirOwnWork";
    private static int counter = 10;

    @Autowired
    private JdbcClient sql;

    /** Other test classes import runs into the same database; here the newest run decides. */
    @BeforeEach
    void startWithoutRuns() {
        for (String table : List.of("verification_test", "verification_suite", "verification_stage", "verification_coverage", "verification_run")) {
            sql.sql("DELETE FROM " + table).update();
        }
    }

    private void importRun(char commit, int hour, boolean clean, String testStatus) throws Exception {
        String stage = "FAILED".equals(testStatus) ? "FAILED" : "PASSED";
        postAs("admin", "/api/verification/runs", """
                {"schema":"aerotrace-evidence/1","source":"LOCAL","environment":"it","commitSha":"%s","branch":"it","workingTreeClean":%s,
                 "executedAt":"2026-02-01T%02d:00:00Z","stages":[{"stage":"UNIT_TESTS","status":"%s"}],"coverage":[],
                 "suites":[{"category":"BACKEND_UNIT","name":"s","durationMs":1,"reportName":"r.xml","reportSha256":"%064d",
                 "tests":[{"key":"%s","name":"n","status":"%s","durationMs":1}]}]}"""
                .formatted(String.valueOf(commit).repeat(40), clean, hour, stage, counter++, KEY, testStatus)).andExpect(status().isCreated());
    }

    private String statusOf(String ref) throws Exception {
        return read(getAs("engineer", "/api/requirements/{ref}", ref).andExpect(status().isOk()), "$.requirement.status");
    }

    @Test
    void searchFindsEveryTypeOfRecordAndPutsTheExactReferenceFirst() throws Exception {
        importRun('a', 1, true, "PASSED");
        getAs("engineer", "/api/search?q=cmp-0002").andExpect(jsonPath("$[0].type").value("COMPONENT"))
                .andExpect(jsonPath("$[0].parent").value("AT-0042"));
        getAs("engineer", "/api/search?q=fan tip").andExpect(jsonPath("$[*].type", hasItems("FINDING", "REQUIREMENT")));
        getAs("engineer", "/api/search?q=SYN-TDA").andExpect(jsonPath("$[0].ref").value("AT-0042"));
        getAs("engineer", "/api/search?q=aaaaaaa").andExpect(jsonPath("$[0].type").value("TEST_RUN"));
        getAs("engineer", "/api/search?q=%25").andExpect(jsonPath("$.length()").value(0));
        getAs("engineer", "/api/search?q= ").andExpect(status().isBadRequest());
    }

    @Test
    void softwareRequirementFollowsItsNewestTestResult() throws Exception {
        assertThat(statusOf("REQ-0203")).isEqualTo("NOT_RUN");
        importRun('a', 1, true, "PASSED");
        assertThat(statusOf("REQ-0203")).isEqualTo("PASSED");
        importRun('b', 2, true, "FAILED");
        assertThat(statusOf("REQ-0203")).isEqualTo("FAILED");
        importRun('c', 3, true, "SKIPPED");
        assertThat(statusOf("REQ-0203")).isEqualTo("NOT_RUN");
        importRun('d', 4, false, "PASSED");
        assertThat(statusOf("REQ-0203")).isEqualTo("STALE");
        // an older run imported later does not replace newer evidence
        importRun('e', 0, true, "PASSED");
        assertThat(statusOf("REQ-0203")).isEqualTo("STALE");
    }

    @Test
    void resultOfAnotherVersionIsStale() throws Exception {
        importRun('a', 1, true, "PASSED");
        postAs("admin", "/api/verification/runs", """
                {"schema":"aerotrace-evidence/1","source":"LOCAL","environment":"it","commitSha":"%s","branch":"it","workingTreeClean":true,
                 "executedAt":"2026-02-02T00:00:00Z","stages":[{"stage":"BUILD","status":"PASSED"}],"coverage":[],"suites":[]}"""
                .formatted("f".repeat(40))).andExpect(status().isCreated());
        getAs("engineer", "/api/requirements/REQ-0203").andExpect(jsonPath("$.requirement.status").value("STALE"))
                .andExpect(jsonPath("$.requirement.evidence[0].version").value("a".repeat(40)))
                .andExpect(jsonPath("$.requirement.evidence[0].note").isNotEmpty());
    }

    @Test
    void assetRequirementsUseInspectionsAndGapsStayVisible() throws Exception {
        assertThat(statusOf("REQ-0103")).isEqualTo("PASSED");
        assertThat(statusOf("REQ-0108")).isEqualTo("NOT_RUN");
        assertThat(statusOf("REQ-0212")).isEqualTo("UNVERIFIED");
        assertThat(statusOf("REQ-0214")).isEqualTo("NOT_APPLICABLE");
        getAs("engineer", "/api/requirements?category=SOFTWARE&status=UNVERIFIED").andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.counts.NOT_APPLICABLE").value(1)).andExpect(jsonPath("$.items[*].category").value(
                        org.hamcrest.Matchers.everyItem(org.hamcrest.Matchers.is("SOFTWARE"))));
        getAs("engineer", "/api/requirements?q=CMP-0008").andExpect(jsonPath("$.items[0].ref").value("REQ-0103"));
        getAs("engineer", "/api/requirements/REQ-9999").andExpect(status().isNotFound());
    }

    @Test
    void inspectionBeforeTheLastCorrectiveActionIsStale() throws Exception {
        sql.sql("UPDATE corrective_action SET completed_at = now() WHERE ref = 'CA-0003'").update();
        try {
            assertThat(statusOf("REQ-0104")).isEqualTo("STALE");
        } finally {
            sql.sql("UPDATE corrective_action SET completed_at = created_at + interval '9 days' WHERE ref = 'CA-0003'").update();
        }
        assertThat(statusOf("REQ-0104")).isEqualTo("PASSED");
    }

    @Test
    void engineersLinkOnlyKnownTestsToSoftwareRequirementsAndItIsAudited() throws Exception {
        String body = """
                {"testKey":"%s","rationale":"Same rule"}""".formatted(KEY);
        postAs("engineer", "/api/requirements/REQ-0213/tests", body).andExpect(status().isBadRequest());
        importRun('a', 1, true, "PASSED");
        postAs("reviewer", "/api/requirements/REQ-0213/tests", body).andExpect(status().isForbidden());
        postAs("engineer", "/api/requirements/REQ-0101/tests", body).andExpect(status().isBadRequest());
        postAs("engineer", "/api/requirements/REQ-0214/tests", body).andExpect(status().isBadRequest());
        postAs("engineer", "/api/requirements/REQ-0213/tests", body).andExpect(status().isCreated())
                .andExpect(jsonPath("$.requirement.status").value("PASSED"));
        postAs("engineer", "/api/requirements/REQ-0213/tests", body).andExpect(status().isConflict());
        getAs("engineer", "/api/timeline?type=OTHER").andExpect(jsonPath("$.items[0].recordRef").value("REQ-0213"));
        mvc.perform(delete("/api/requirements/REQ-0213/tests").param("key", KEY).with(user("engineer").roles("ENGINEER")).with(csrf()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.requirement.status").value("UNVERIFIED"));
        mvc.perform(delete("/api/requirements/REQ-0213/tests").param("key", KEY).with(user("engineer").roles("ENGINEER")).with(csrf()))
                .andExpect(status().isNotFound());
    }

    @Test
    void graphContainsOnlyStoredRecordsAndNoLooseEdges() throws Exception {
        var graph = getAs("engineer", "/api/traceability/graph").andExpect(status().isOk());
        List<String> ids = read(graph, "$.nodes[*].id");
        List<Map<String, String>> edges = read(graph, "$.edges[*]");
        assertThat(ids).doesNotHaveDuplicates().contains("CMP-0002", "REQ-0101", "INS-0002", "QA-0001", KEY);
        assertThat(edges).isNotEmpty().allSatisfy(e -> assertThat(ids).contains(e.get("source"), e.get("target")));
        assertThat(edges).contains(Map.of("source", "CMP-0002", "target", "REQ-0101", "type", "HAS_REQUIREMENT"),
                Map.of("source", "INS-0002", "target", "QA-0001", "type", "RAISED"),
                Map.of("source", "REQ-0203", "target", "REQ-0202", "type", "REFINES"));
    }

    @Test
    void timelineIsNewestFirstFilterableAndSeparatesSoftwareRuns() throws Exception {
        importRun('a', 1, true, "PASSED");
        List<String> times = read(getAs("engineer", "/api/timeline?size=100"), "$.items[*].at");
        assertThat(times.stream().map(java.time.Instant::parse).toList()).isSortedAccordingTo(java.util.Comparator.reverseOrder());
        getAs("engineer", "/api/timeline?type=TEST_RUN").andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].at").value("2026-02-01T01:00:00Z")).andExpect(jsonPath("$.items[0].summary").value(
                        org.hamcrest.Matchers.containsString("1 tests, 0 failed")));
        getAs("engineer", "/api/timeline?type=REVIEW&actor=reviewer&record=CMP-0007").andExpect(jsonPath("$.items[0].findingRef").value("QA-0003"))
                .andExpect(jsonPath("$.items[0].seeded").value(true)).andExpect(jsonPath("$.items[0].assetRef").value("AT-0042"));
        getAs("engineer", "/api/timeline?from=2000-01-01T00:00:00Z&to=2000-01-02T00:00:00Z").andExpect(jsonPath("$.total").value(0));
        getAs("engineer", "/api/timeline?from=yesterday").andExpect(status().isBadRequest());
    }
}
