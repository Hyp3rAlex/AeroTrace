package dev.aerotrace;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.ResultActions;

class VerificationIT extends PostgresIT {

    private static final String RUNS = "/api/verification/runs";

    @Autowired
    private JdbcClient sql;

    private static String test(String name, String status, String message) {
        return """
                {"key":"backend:x.A#%s","name":"%s","status":"%s","durationMs":3,"message":%s}""".formatted(name, name, status,
                message == null ? "null" : "\"" + message + "\"");
    }

    /** One backend unit suite; digest makes the evidence distinct. */
    private static String evidence(String digest, String stageStatus, String... tests) {
        return """
                {"schema":"aerotrace-evidence/1","source":"LOCAL","environment":"integration test","commitSha":"%s","branch":"it/%s",
                 "workingTreeClean":true,"executedAt":"2026-01-02T10:00:00Z","ciRunId":null,"ciRunUrl":null,
                 "stages":[{"stage":"UNIT_TESTS","status":"%s","durationMs":1200,"detail":null}],
                 "suites":[{"category":"BACKEND_UNIT","name":"x.A","durationMs":9,"reportName":"TEST-x.A.xml","reportSha256":"%s","tests":[%s]}],
                 "coverage":[{"scope":"BACKEND","metric":"LINE","covered":603,"total":620}]}"""
                .formatted("c".repeat(40), digest, stageStatus, digest.repeat(64), String.join(",", tests));
    }

    private ResultActions upload(String json) throws Exception {
        return postAs("admin", RUNS, json);
    }

    @Test
    void importedRunIsStoredWithCountsCoverageAndAuditEntry() throws Exception {
        ResultActions created = upload(evidence("1", "FAILED", test("good", "PASSED", null), test("bad", "FAILED", "expected <b>1</b>"),
                test("later", "SKIPPED", null))).andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("FAILED"));
        String ref = read(created, "$.ref");

        getAs("engineer", RUNS + "/{ref}", ref).andExpect(status().isOk())
                .andExpect(jsonPath("$.run.counts.total").value(3)).andExpect(jsonPath("$.run.counts.passed").value(1))
                .andExpect(jsonPath("$.run.counts.failed").value(1)).andExpect(jsonPath("$.run.counts.skipped").value(1))
                .andExpect(jsonPath("$.run.coverage[0].covered").value(603)).andExpect(jsonPath("$.run.coverage[0].total").value(620))
                .andExpect(jsonPath("$.run.coverage[0].minimum").value(Matchers.nullValue())) // this file records no gate
                .andExpect(jsonPath("$.run.executedAt").value("2026-01-02T10:00:00Z"))
                .andExpect(jsonPath("$.run.matchesRunningApp").value(Matchers.nullValue()))
                .andExpect(jsonPath("$.importedBy").isNotEmpty()).andExpect(jsonPath("$.suites[0].counts.total").value(3));
        getAs("engineer", RUNS + "/{ref}/tests", ref).andExpect(jsonPath("$.items[0].name").value("bad"))
                .andExpect(jsonPath("$.items[0].message").value("expected <b>1</b>"));
        getAs("engineer", RUNS + "/{ref}/tests?status=PASSED,SKIPPED&size=1", ref).andExpect(jsonPath("$.total").value(2))
                .andExpect(jsonPath("$.items.length()").value(1));
        getAs("engineer", RUNS + "/{ref}/tests?q=%", ref).andExpect(jsonPath("$.total").value(0));
        // a branch is matched exactly, so a prefix lists nothing
        getAs("engineer", RUNS + "?branch=it/1").andExpect(jsonPath("$.items[*].ref").value(Matchers.contains(ref)));
        getAs("engineer", RUNS + "?branch=it/").andExpect(jsonPath("$.total").value(0));
        getAs("admin", "/api/audit").andExpect(jsonPath("$.items[?(@.entityRef == '" + ref + "')].action").value("EVIDENCE_IMPORTED"));
    }

    @Test
    void theGateMinimumIsStoredAsTheFileRecordsIt() throws Exception {
        String ref = read(upload(evidence("a", "PASSED", test("good", "PASSED", null)).replace("\"total\":620}", "\"total\":620,\"minimum\":0.8}"))
                .andExpect(status().isCreated()), "$.ref");
        getAs("engineer", RUNS + "/{ref}", ref).andExpect(jsonPath("$.run.coverage[0].minimum").value(0.8));
    }

    @Test
    void importingTwiceChangesNothing() throws Exception {
        String json = evidence("2", "PASSED", test("good", "PASSED", null));
        String ref = read(upload(json).andExpect(status().isCreated()), "$.ref");
        upload(json.replace("2026-01-02T10:00:00Z", "2026-01-02T11:00:00Z")).andExpect(status().isOk()).andExpect(jsonPath("$.ref").value(ref));
        getAs("engineer", RUNS + "?q=it/2").andExpect(jsonPath("$.total").value(1));
        assertThat(sql.sql("SELECT count(*) FROM audit_event WHERE entity_ref = ?").param(ref).query(Long.class).single()).isEqualTo(1);
    }

    @Test
    void aHostedRunCannotBeReplacedByOtherContent() throws Exception {
        String hosted = evidence("3", "PASSED", test("good", "PASSED", null)).replace("\"LOCAL\"", "\"GITHUB_ACTIONS\"");
        upload(hosted).andExpect(status().isBadRequest());
        hosted = hosted.replace("\"ciRunId\":null", "\"ciRunId\":\"77-1\"");
        upload(hosted).andExpect(status().isCreated());
        upload(hosted.replace("3".repeat(64), "4".repeat(64))).andExpect(status().isConflict());
    }

    @Test
    void contradictoryMalformedAndOversizedFilesAreRefusedAndLeaveNothingBehind() throws Exception {
        long before = sql.sql("SELECT count(*) FROM verification_run").query(Long.class).single();
        for (String bad : List.of(
                evidence("5", "PASSED", test("bad", "FAILED", null)),
                evidence("5", "PASSED", test("good", "PERFECT", null)),
                evidence("5", "PASSED", test("good", "PASSED", null)).replace("evidence/1", "evidence/9"),
                evidence("5", "PASSED", test("good", "PASSED", null)).replace("c".repeat(40), "main"),
                evidence("5", "PASSED", test("good", "PASSED", null)).replace("\"covered\":603", "\"covered\":621"),
                evidence("5", "PASSED", test("good", "PASSED", null)).replace("\"total\":620}", "\"total\":620,\"minimum\":1.5}"),
                evidence("5", "PASSED", test("good", "PASSED", null)).replace("\"ciRunUrl\":null", "\"ciRunUrl\":\"javascript:alert(1)\""),
                "{\"schema\":", "null", "")) {
            upload(bad).andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").isNotEmpty());
        }
        upload("\"" + "x".repeat(2 * 1024 * 1024) + "\"").andExpect(status().is(413));
        assertThat(sql.sql("SELECT count(*) FROM verification_run").query(Long.class).single()).isEqualTo(before);
    }

    @Test
    void onlyAdministratorsImportAndSignInIsNeededToRead() throws Exception {
        String json = evidence("6", "PASSED", test("good", "PASSED", null));
        postAs("engineer", RUNS, json).andExpect(status().isForbidden());
        postAs("reviewer", RUNS, json).andExpect(status().isForbidden());
        mvc.perform(post(RUNS).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(json)).andExpect(status().isUnauthorized());
        getAs("engineer", RUNS + "/VRN-1").andExpect(status().isNotFound());
        getAs("engineer", RUNS + "?size=500").andExpect(status().isBadRequest());
    }

    @Test
    void comparisonNamesNewFailuresFixesAndMissingTests() throws Exception {
        String base = read(upload(evidence("7", "FAILED", test("a", "PASSED", null), test("b", "FAILED", "x"), test("gone", "PASSED", null))), "$.ref");
        String next = read(upload(evidence("8", "FAILED", test("a", "FAILED", "y"), test("b", "PASSED", null), test("new", "PASSED", null))), "$.ref");
        getAs("engineer", RUNS + "/{ref}/comparison?with={base}", next, base).andExpect(status().isOk())
                .andExpect(jsonPath("$.changes.length()").value(4))
                .andExpect(jsonPath("$.changes[?(@.name == 'a')].after").value("FAILED"))
                .andExpect(jsonPath("$.changes[?(@.name == 'b')].before").value("FAILED"))
                .andExpect(jsonPath("$.changes[?(@.name == 'gone')].after").value(Matchers.contains(Matchers.nullValue())))
                .andExpect(jsonPath("$.notCompared").isEmpty());
    }

    @Test
    void softwareEvidenceDoesNotChangeAnyAssetStatus() throws Exception {
        String before = getAs("engineer", "/api/assets/AT-0042").andReturn().getResponse().getContentAsString();
        upload(evidence("9", "FAILED", test("bad", "FAILED", "x"))).andExpect(status().isCreated());
        assertThat(getAs("engineer", "/api/assets/AT-0042").andReturn().getResponse().getContentAsString()).isEqualTo(before);
    }
}
