package dev.aerotrace;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;

class QualityWorkflowIT extends PostgresIT {

    private static final String TODAY = LocalDate.now().toString();
    private static final String NEXT_WEEK = LocalDate.now().plusDays(7).toString();

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void goldenPathFromFailedInspectionToVerifiedResolution() throws Exception {
        String failed = read(inspectFlatness("0.034").andExpect(status().isCreated()).andExpect(jsonPath("$.outcome").value("FAIL")), "$.ref");
        componentStatus("CMP-0011", "DEVIATION");

        String qa = raise(failed, "Reference surface out of flatness");
        componentStatus("CMP-0011", "FINDING_OPEN");
        step("engineer", qa, "START", null, null).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("IN_PROGRESS"));

        // every precondition of a submission is enforced, in order
        step("engineer", qa, "SUBMIT", "done", null).andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value(containsString("at least one corrective action")));
        String action = read(addAction(qa).andExpect(status().isCreated()), "$.actions[0].ref");
        step("engineer", qa, "SUBMIT", "done", null).andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value(containsString("mandatory")));
        postAs("engineer2", "/api/actions/" + action + "/complete", "{\"note\":\"Surface re-ground.\"}").andExpect(status().isOk());
        step("engineer", qa, "SUBMIT", "done", null).andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value(containsString("re-inspection")));
        String proof = read(inspectFlatness("0.020").andExpect(jsonPath("$.outcome").value("PASS")), "$.ref");
        step("engineer", qa, "SUBMIT", "done", "INS-0011").andExpect(status().isBadRequest()); // older than the finding
        step("engineer", qa, "SUBMIT", "Re-ground and re-measured.", proof).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("AWAITING_VERIFICATION")).andExpect(jsonPath("$.editable").value(false));
        componentStatus("CMP-0011", "IN_VERIFICATION");
        addAction(qa).andExpect(status().isConflict());

        // the engineer cannot approve; the reviewer rejects once, then approves
        step("engineer", qa, "APPROVE", "ok", null).andExpect(status().isForbidden());
        step("reviewer", qa, "REJECT", " ", null).andExpect(status().isBadRequest());
        step("reviewer", qa, "REJECT", "Name the measuring device.", null).andExpect(jsonPath("$.status").value("IN_PROGRESS"));
        step("engineer", qa, "SUBMIT", "Measured on granite table 2.", proof).andExpect(status().isOk());
        step("reviewer", qa, "APPROVE", "Evidence complete.", null).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESOLVED"));

        // a separate read shows the persisted chain, both reviews and the audit trail in order
        getAs("reviewer", "/api/findings/" + qa).andExpect(status().isOk())
                .andExpect(jsonPath("$.requirement.ref").value("REQ-0109"))
                .andExpect(jsonPath("$.inspection.ref").value(failed))
                .andExpect(jsonPath("$.actions[0].status").value("DONE"))
                .andExpect(jsonPath("$.reviews[*].outcome").value(is(List.of("REJECTED", "APPROVED"))))
                .andExpect(jsonPath("$.reviews[1].evidence.ref").value(proof))
                .andExpect(jsonPath("$.history[*].source").value(everyItem(is("APP"))))
                .andExpect(jsonPath("$.history[*].action").value(is(List.of("FINDING_RAISED", "FINDING_START", "ACTION_ADDED",
                        "ACTION_COMPLETED", "FINDING_SUBMIT", "FINDING_REJECT", "FINDING_SUBMIT", "FINDING_APPROVE"))));
        componentStatus("CMP-0011", "CONFORMING");

        step("reviewer", qa, "REOPEN", "Found a second low spot.", null).andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.resolvedAt").doesNotExist());
        componentStatus("CMP-0011", "FINDING_OPEN");
    }

    @Test
    void aLaterFailureMakesSubmittedEvidenceOutdated() throws Exception {
        String qa = raise(read(inspectFlatness("0.040"), "$.ref"), "Flatness drifted again");
        step("engineer", qa, "START", null, null).andExpect(status().isOk());
        String action = read(addAction(qa), "$.actions[0].ref");
        postAs("engineer2", "/api/actions/" + action + "/complete", "{\"note\":\"Re-ground.\"}").andExpect(status().isOk());
        String proof = read(inspectFlatness("0.020"), "$.ref");
        step("engineer", qa, "SUBMIT", "Re-measured.", proof).andExpect(status().isOk());
        inspectFlatness("0.041").andExpect(jsonPath("$.outcome").value("FAIL"));

        step("reviewer", qa, "APPROVE", "ok", null).andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value(containsString("outdated")));
        getAs("reviewer", "/api/findings/" + qa).andExpect(jsonPath("$.status").value("AWAITING_VERIFICATION"));
        step("reviewer", qa, "REJECT", "Measure again.", null).andExpect(status().isOk());
        step("engineer", qa, "SUBMIT", "Same proof.", proof).andExpect(status().isConflict());
        String fresh = read(inspectFlatness("0.018"), "$.ref");
        step("engineer", qa, "SUBMIT", "New measurement.", fresh).andExpect(status().isOk());
        step("reviewer", qa, "APPROVE", "New evidence is valid.", null).andExpect(jsonPath("$.status").value("RESOLVED"));
    }

    @Test
    void inspectionInputIsValidated() throws Exception {
        postAs("engineer", "/api/inspections", "{}").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.componentRef").exists()).andExpect(jsonPath("$.fields.performedOn").exists())
                .andExpect(jsonPath("$.fields.observation").exists());
        postAs("engineer", "/api/inspections", "not json").andExpect(status().isBadRequest());
        inspectLabel("CMP-0012", LocalDate.now().plusDays(2).toString(), "PASS").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.performedOn").value(containsString("future")));
        inspectLabel("CMP-0011", TODAY, "PASS").andExpect(status().isBadRequest()) // requirement of another component
                .andExpect(jsonPath("$.detail").value(containsString("does not apply")));
        inspectLabel("CMP-9999", TODAY, "PASS").andExpect(status().isNotFound());
        inspectLabel("CMP-0012", TODAY, "MAYBE").andExpect(status().isBadRequest());
    }

    @Test
    void findingNeedsAFailedInspectionAFutureDateAndAnEngineerAsOwner() throws Exception {
        raiseRaw("INS-0001", "engineer", NEXT_WEEK).andExpect(status().isConflict());
        raiseRaw("INS-9999", "engineer", NEXT_WEEK).andExpect(status().isNotFound());
        raiseRaw("INS-0002", "engineer", "2020-01-01").andExpect(status().isBadRequest());
        raiseRaw("INS-0002", "reviewer", NEXT_WEEK).andExpect(status().isBadRequest());
    }

    @Test
    void staleVersionIsAConflictAndNothingIsLost() throws Exception {
        String qa = raise(read(inspectLabel("CMP-0021", TODAY, "FAIL"), "$.ref"), "Label unreadable");
        Number version = read(getAs("engineer", "/api/findings/" + qa), "$.version");
        edit("engineer", qa, version, "First edit").andExpect(status().isOk()).andExpect(jsonPath("$.title").value("First edit"));
        edit("engineer2", qa, version, "Stale edit").andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value(containsString("Reload")));
        getAs("engineer", "/api/findings/" + qa).andExpect(jsonPath("$.title").value("First edit"));
    }

    @Test
    void seededAssetShowsStatusesDerivedFromItsRecords() throws Exception {
        componentStatus("CMP-0001", "CONFORMING");
        componentStatus("CMP-0002", "FINDING_OPEN");
        componentStatus("CMP-0005", "IN_VERIFICATION");
        componentStatus("CMP-0006", "INSPECTION_DUE");
        getAs("engineer", "/api/assets/AT-0042").andExpect(jsonPath("$.modelKey").value("turbofan-display"))
                .andExpect(jsonPath("$.components.length()").value(8));
        getAs("engineer", "/api/assets/AT-9999").andExpect(status().isNotFound());
    }

    @Test
    void searchFiltersAndSortsWithoutTreatingInputAsAPattern() throws Exception {
        getAs("engineer", "/api/assets?q=turbofan").andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].activeFindings").value(2));
        getAs("engineer", "/api/assets?q={q}", "%").andExpect(jsonPath("$.total").value(0));
        getAs("engineer", "/api/findings?q=CMP-0007&status=RESOLVED").andExpect(jsonPath("$.items[0].ref").value("QA-0003"))
                .andExpect(jsonPath("$.items[0].overdue").value(false));
        getAs("engineer", "/api/findings?severity=MAJOR&owner=engineer&sort=ref&direction=desc")
                .andExpect(jsonPath("$.items[*].severity").value(everyItem(is("MAJOR"))))
                .andExpect(jsonPath("$.items[*].ref").value(hasItem("QA-0001")));
        getAs("engineer", "/api/findings?q=AT-0042&sort=severity&direction=desc").andExpect(jsonPath("$.items[0].severity").value("MAJOR"));
        getAs("engineer", "/api/findings?q=AT-0042&sort=severity&direction=asc").andExpect(jsonPath("$.items[0].severity").value("MINOR"));
        getAs("engineer", "/api/findings?sort=passwordHash").andExpect(status().isBadRequest());
        getAs("engineer", "/api/findings?status=NOPE").andExpect(status().isBadRequest());
    }

    /** Seed data has no overdue finding, so the due dates are moved inside a transaction that is rolled back. */
    @Test
    @Transactional
    void overdueFilterLeavesOutResolvedFindings() throws Exception {
        jdbc.update("UPDATE finding SET due_date = current_date - 3 WHERE ref IN ('QA-0001', 'QA-0003')");
        getAs("engineer", "/api/findings?overdue=true&q=AT-0042").andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].ref").value("QA-0001")).andExpect(jsonPath("$.items[0].overdue").value(true));
    }

    @Test
    void databaseProtectsAuditTrailAndReferences() {
        assertThatThrownBy(() -> jdbc.update("update audit_event set summary = 'changed'")).isInstanceOf(DataAccessException.class)
                .hasMessageContaining("append-only");
        assertThatThrownBy(() -> jdbc.update("delete from audit_event")).isInstanceOf(DataAccessException.class);
        assertThatThrownBy(() -> jdbc.update("update asset set ref = 'AT-0042' where ref = 'AT-0043'")).isInstanceOf(DataAccessException.class);
        assertThatThrownBy(() -> jdbc.update("update technical_review set reviewer_id = submitted_by_id where ref = 'REV-0002'"))
                .isInstanceOf(DataAccessException.class);
        assertThat(jdbc.queryForObject("select count(*) from audit_event where source = 'SEED'", Long.class)).isPositive();
    }

    private org.springframework.test.web.servlet.ResultActions inspectFlatness(String value) throws Exception {
        return postAs("engineer", "/api/inspections", """
                {"componentRef":"CMP-0011","requirementRef":"REQ-0109","performedOn":"%s","observation":"Granite table check.","measuredValue":%s}"""
                .formatted(TODAY, value));
    }

    private org.springframework.test.web.servlet.ResultActions inspectLabel(String component, String date, String outcome) throws Exception {
        return postAs("engineer", "/api/inspections", """
                {"componentRef":"%s","requirementRef":"REQ-0106","performedOn":"%s","observation":"Label check.","outcome":"%s"}"""
                .formatted(component, date, outcome));
    }

    private org.springframework.test.web.servlet.ResultActions raiseRaw(String inspection, String owner, String due) throws Exception {
        return postAs("engineer", "/api/findings", """
                {"inspectionRef":"%s","title":"Deviation","description":"Outside criteria.","severity":"MAJOR","owner":"%s","dueDate":"%s"}"""
                .formatted(inspection, owner, due));
    }

    private String raise(String inspection, String title) throws Exception {
        return read(postAs("engineer", "/api/findings", """
                {"inspectionRef":"%s","title":"%s","description":"Outside criteria.","severity":"MINOR","owner":"engineer","dueDate":"%s"}"""
                .formatted(inspection, title, NEXT_WEEK)).andExpect(status().isCreated()), "$.ref");
    }

    private org.springframework.test.web.servlet.ResultActions edit(String who, String qa, Number version, String title) throws Exception {
        return putAs(who, "/api/findings/" + qa, """
                {"version":%s,"title":"%s","description":"Outside criteria.","severity":"MINOR","owner":"engineer","dueDate":"%s"}"""
                .formatted(version, title, NEXT_WEEK));
    }

    private org.springframework.test.web.servlet.ResultActions addAction(String qa) throws Exception {
        return postAs("engineer", "/api/findings/" + qa + "/actions", """
                {"description":"Re-grind the surface.","mandatory":true,"owner":"engineer2","dueDate":"%s"}""".formatted(NEXT_WEEK));
    }

    private org.springframework.test.web.servlet.ResultActions step(String who, String qa, String command, String note, String evidence) throws Exception {
        Number version = read(getAs(who, "/api/findings/" + qa), "$.version");
        return postAs(who, "/api/findings/" + qa + "/transitions", "{\"command\":\"%s\",\"version\":%s,\"note\":%s,\"evidenceInspectionRef\":%s}"
                .formatted(command, version, quote(note), quote(evidence)));
    }

    private void componentStatus(String ref, String expected) throws Exception {
        getAs("engineer", "/api/components/" + ref).andExpect(status().isOk()).andExpect(jsonPath("$.status").value(expected));
    }

    private static String quote(String value) {
        return value == null ? "null" : "\"" + value + "\"";
    }
}
