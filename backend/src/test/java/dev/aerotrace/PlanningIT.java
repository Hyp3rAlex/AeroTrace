package dev.aerotrace;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasItems;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.ResultActions;

class PlanningIT extends PostgresIT {

    private static final String API = "/api/planning/";
    private static final String NEXT_WEEK = LocalDate.now().plusDays(7).toString();

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void workPackageLinksActionsAndClosesOnlyWhenTheyAreDone() throws Exception {
        String action = openAction();
        ResultActions created = workPackage(null, null, "ACTIVE", NEXT_WEEK, action).andExpect(status().isCreated())
                .andExpect(jsonPath("$.workPackage.actions").value(1)).andExpect(jsonPath("$.actions[0].ref").value(action))
                .andExpect(jsonPath("$.history[0].action").value("WORK_PACKAGE_CREATED"));
        String ref = read(created, "$.workPackage.ref");
        String risk = read(risk(null, null, 4, 4, null, null, "OPEN", ref).andExpect(status().isCreated())
                .andExpect(jsonPath("$.score").value(16)).andExpect(jsonPath("$.level").value("HIGH")), "$.ref");

        // an action belongs to one work package only, and nothing of the refused request is stored
        workPackage(null, null, "PLANNED", NEXT_WEEK, action).andExpect(status().isBadRequest());
        assertThat(jdbc.queryForObject("select count(*) from work_package where title = 'Work package under test'", Long.class)).isEqualTo(1);

        workPackage(ref, 0, "DONE", NEXT_WEEK, action).andExpect(status().isConflict()).andExpect(jsonPath("$.detail").value(containsString("corrective action")));
        postAs("engineer", "/api/actions/" + action + "/complete", "{\"note\":\"Done.\"}").andExpect(status().isOk());
        workPackage(ref, 0, "DONE", NEXT_WEEK, action).andExpect(status().isConflict()).andExpect(jsonPath("$.detail").value(containsString("risk")));
        risk(risk, 0, 4, 4, 2, 3, "MITIGATED", ref).andExpect(status().isOk()).andExpect(jsonPath("$.residualScore").value(6))
                .andExpect(jsonPath("$.residualLevel").value("MEDIUM"));
        workPackage(ref, 0, "DONE", NEXT_WEEK, action).andExpect(status().isOk()).andExpect(jsonPath("$.workPackage.actionsDone").value(1));

        // closed: no edits, no new risks, but it can be reopened
        workPackage(ref, 1, "DONE", NEXT_WEEK, action).andExpect(status().isConflict());
        risk(null, null, 1, 1, null, null, "OPEN", ref).andExpect(status().isConflict());
        workPackage(ref, 1, "ACTIVE", NEXT_WEEK, action).andExpect(status().isOk())
                .andExpect(jsonPath("$.history[*].action").value(is(List.of("WORK_PACKAGE_CREATED", "WORK_PACKAGE_UPDATED", "WORK_PACKAGE_UPDATED"))));
        workPackage(ref, 1, "ACTIVE", NEXT_WEEK, action).andExpect(status().isConflict()).andExpect(jsonPath("$.detail").value(containsString("Reload")));
    }

    @Test
    void riskInputIsValidated() throws Exception {
        risk(null, null, 6, 1, null, null, "OPEN", null).andExpect(status().isBadRequest()).andExpect(jsonPath("$.fields.likelihood").exists());
        risk(null, null, 2, 2, 3, 3, "MITIGATED", null).andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value(containsString("cannot be higher")));
        risk(null, null, 2, 2, null, null, "MITIGATED", null).andExpect(status().isBadRequest());
        risk(null, null, 2, 2, null, null, "OPEN", "WP-9999").andExpect(status().isNotFound());
        assertThatThrownBy(() -> jdbc.update("update risk set residual_likelihood = 5, residual_impact = 5 where ref = 'RSK-0002'"))
                .isInstanceOf(DataAccessException.class);
    }

    @Test
    void aDecisionNeedsASecondPersonAndIsReplacedNotEdited() throws Exception {
        String first = read(decision(null, null, "First option", null).andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("PROPOSED")), "$.ref");
        decision(first, 0, "First option, worded better", null).andExpect(status().isOk()).andExpect(jsonPath("$.version").value(1));
        decide("engineer", first, 1, true).andExpect(status().isForbidden());
        decide("reviewer", first, 0, true).andExpect(status().isConflict());
        decide("reviewer", first, 1, true).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ACCEPTED"))
                .andExpect(jsonPath("$.decidedBy.username").value("reviewer"));
        decide("reviewer", first, 2, false).andExpect(status().isConflict());
        decision(first, 2, "Changed later", null).andExpect(status().isConflict()).andExpect(jsonPath("$.detail").value(containsString("new decision")));

        // two proposals want to replace it; only the first accepted one does
        String second = read(decision(null, null, "Second option", first), "$.ref");
        String third = read(decision(null, null, "Third option", first), "$.ref");
        decide("reviewer", second, 0, true).andExpect(status().isOk()).andExpect(jsonPath("$.supersedes.ref").value(first));
        getAs("engineer", API + "decisions/" + first).andExpect(jsonPath("$.status").value("SUPERSEDED")).andExpect(jsonPath("$.supersededBy").value(second));
        decide("reviewer", third, 0, true).andExpect(status().isConflict()).andExpect(jsonPath("$.detail").value(containsString("no longer")));
        decide("reviewer", third, 0, false).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("REJECTED"));
        decision(null, null, "Fourth option", first).andExpect(status().isBadRequest());
        getAs("engineer", "/api/timeline?type=PLANNING&record=" + first).andExpect(jsonPath("$.items[*].summary").value(hasItem("Replaced by " + second)));
    }

    @Test
    void rolesAreEnforced() throws Exception {
        for (String who : List.of("reviewer", "admin")) {
            postAs(who, API + "work-packages", "{}").andExpect(status().isForbidden());
            postAs(who, API + "risks", "{}").andExpect(status().isForbidden());
            postAs(who, API + "decisions", "{}").andExpect(status().isForbidden());
            putAs(who, API + "risks/RSK-0001", "{}").andExpect(status().isForbidden());
        }
        postAs("admin", API + "decisions/DEC-0002/decide", "{}").andExpect(status().isForbidden());
        postAs("engineer", API + "work-packages", "{}").andExpect(status().isBadRequest()).andExpect(jsonPath("$.fields.title").exists());
    }

    @Test
    void listsFilterAndSearchLiterally() throws Exception {
        getAs("reviewer", API + "work-packages?status=DONE&q=nozzle").andExpect(jsonPath("$.items[*].ref").value(is(List.of("WP-0003"))));
        getAs("reviewer", API + "risks?q=WP-0001").andExpect(jsonPath("$.items[*].ref").value(is(List.of("RSK-0003", "RSK-0001"))));
        getAs("reviewer", API + "decisions?q=REV-0002").andExpect(jsonPath("$.items[*].ref").value(is(List.of("DEC-0001"))));
        getAs("reviewer", API + "risks?q={q}", "%").andExpect(jsonPath("$.total").value(0));
        getAs("reviewer", API + "work-packages/WP-0001").andExpect(jsonPath("$.actions.length()").value(2)).andExpect(jsonPath("$.risks.length()").value(2))
                .andExpect(jsonPath("$.decisions[0].ref").value("DEC-0002"));
        getAs("reviewer", API + "work-packages/WP-9999").andExpect(status().isNotFound());
        getAs("reviewer", "/api/search?q=RSK-0001").andExpect(jsonPath("$[0].type").value("RISK"));
    }

    @Test
    void overviewCountsMatchTheRecords() throws Exception {
        ResultActions overview = getAs("reviewer", API + "overview").andExpect(status().isOk())
                .andExpect(jsonPath("$.due[*].ref").value(hasItems("QA-0001", "CA-0001", "WP-0001", "RSK-0001")))
                .andExpect(jsonPath("$.dueWithinDays").value(14));
        Integer active = read(overview, "$.counts.findingsActive");
        Integer total = read(getAs("reviewer", "/api/findings?status=OPEN&status=IN_PROGRESS&status=AWAITING_VERIFICATION"), "$.total");
        assertThat(active).isEqualTo(total);
        Integer inMatrix = jdbc.queryForObject("select count(*) from risk where status <> 'CLOSED'", Integer.class);
        List<Integer> cells = read(overview, "$.riskMatrix[*].count");
        assertThat(cells.stream().mapToInt(Integer::intValue).sum()).isEqualTo(inMatrix);
        // each cell opens exactly the risks it counts
        List<Map<String, Integer>> matrix = read(overview, "$.riskMatrix");
        for (Map<String, Integer> cell : matrix) {
            Integer listed = read(getAs("reviewer", API + "risks?likelihood={l}&impact={i}&active=true", cell.get("likelihood"),
                    cell.get("impact")), "$.total");
            assertThat(listed).isEqualTo(cell.get("count"));
        }
        Integer anyState = read(getAs("reviewer", API + "risks"), "$.total");
        Integer notClosed = read(getAs("reviewer", API + "risks?active=true"), "$.total");
        assertThat(notClosed).isEqualTo(inMatrix).isLessThanOrEqualTo(anyState);
        getAs("reviewer", API + "risks?likelihood=6").andExpect(status().isBadRequest());
        Integer gaps = read(overview, "$.requirements.gaps");
        List<String> states = read(getAs("reviewer", "/api/requirements"), "$.items[*].status");
        assertThat(gaps).isEqualTo((int) states.stream().filter(s -> !s.equals("PASSED") && !s.equals("NOT_APPLICABLE")).count());
    }

    /** A corrective action on a fresh finding, so that other tests keep their records. */
    private String openAction() throws Exception {
        String inspection = read(postAs("engineer", "/api/inspections", """
                {"componentRef":"CMP-0021","requirementRef":"REQ-0106","performedOn":"%s","observation":"Label check.","outcome":"FAIL"}"""
                .formatted(LocalDate.now())), "$.ref");
        String finding = read(postAs("engineer", "/api/findings", """
                {"inspectionRef":"%s","title":"Label loose","description":"Label came off.","severity":"MINOR","owner":"engineer","dueDate":"%s"}"""
                .formatted(inspection, NEXT_WEEK)), "$.ref");
        postAs("engineer", "/api/findings/" + finding + "/transitions", "{\"command\":\"START\",\"version\":0}").andExpect(status().isOk());
        return read(postAs("engineer", "/api/findings/" + finding + "/actions", """
                {"description":"Attach a new label.","mandatory":true,"owner":"engineer","dueDate":"%s"}""".formatted(NEXT_WEEK)), "$.actions[0].ref");
    }

    private ResultActions workPackage(String ref, Integer version, String state, String due, String action) throws Exception {
        String body = """
                {"version":%s,"title":"Work package under test","scope":"Label.","deliverable":"New label.","owner":"engineer2","dueDate":"%s",
                 "status":"%s","actions":["%s"]}""".formatted(version, due, state, action);
        return ref == null ? postAs("engineer", API + "work-packages", body) : putAs("engineer", API + "work-packages/" + ref, body);
    }

    private ResultActions risk(String ref, Integer version, int likelihood, int impact, Integer restLikelihood, Integer restImpact, String state,
                               String workPackage) throws Exception {
        String body = """
                {"version":%s,"title":"Risk under test","description":"Cause and effect.","likelihood":%d,"impact":%d,"mitigation":"Check twice.",
                 "residualLikelihood":%s,"residualImpact":%s,"owner":"engineer","dueDate":"%s","status":"%s","workPackage":%s}"""
                .formatted(version, likelihood, impact, restLikelihood, restImpact, NEXT_WEEK, state, quote(workPackage));
        return ref == null ? postAs("engineer", API + "risks", body) : putAs("engineer", API + "risks/" + ref, body);
    }

    private ResultActions decision(String ref, Integer version, String title, String supersedes) throws Exception {
        String body = """
                {"version":%s,"title":"%s","context":"Context.","alternatives":"Do nothing.","outcome":"Do it.","rationale":"Reasons.",
                 "requirement":"REQ-0106","supersedes":%s}""".formatted(version, title, quote(supersedes));
        return ref == null ? postAs("engineer", API + "decisions", body) : putAs("engineer", API + "decisions/" + ref, body);
    }

    private ResultActions decide(String who, String ref, int version, boolean accept) throws Exception {
        return postAs(who, API + "decisions/" + ref + "/decide", "{\"version\":%d,\"accept\":%s,\"note\":\"Looked at both.\"}".formatted(version, accept));
    }

    private static String quote(String value) {
        return value == null ? "null" : "\"" + value + "\"";
    }
}
