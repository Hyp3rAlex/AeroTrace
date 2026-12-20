package dev.aerotrace;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

/** Each test changes the seeded review QA-0002 / REV-0001 inside a transaction that is rolled back. */
@Transactional
class ReviewIT extends PostgresIT {

    private static final String NEXT_WEEK = LocalDate.now().plusDays(7).toString();

    @Test
    void listSeparatesWaitingFromDecidedReviews() throws Exception {
        getAs("engineer", "/api/reviews?state=PENDING&q=AT-0042").andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].ref").value("REV-0001")).andExpect(jsonPath("$.items[0].finding.ref").value("QA-0002"))
                .andExpect(jsonPath("$.items[0].reviewer").value(nullValue()));
        getAs("reviewer", "/api/reviews?state=APPROVED").andExpect(jsonPath("$.items[*].ref").value(hasItem("REV-0002")))
                .andExpect(jsonPath("$.items[*].outcome").value(everyItem(is("APPROVED"))));
        getAs("engineer", "/api/reviews?q={q}", "%").andExpect(jsonPath("$.total").value(0));
        getAs("engineer", "/api/reviews?state=NOPE").andExpect(status().isBadRequest());
    }

    @Test
    void detailOffersTheDecisionOnlyToAnIndependentReviewer() throws Exception {
        getAs("reviewer", "/api/reviews/REV-0001").andExpect(jsonPath("$.review.ref").value("REV-0001"))
                .andExpect(jsonPath("$.finding.requirement.ref").exists())
                .andExpect(jsonPath("$.finding.commands[?(@.command=='APPROVE')].allowed").value(hasItem(true)));
        getAs("engineer", "/api/reviews/REV-0001").andExpect(jsonPath("$.finding.commands.length()").value(0));
        getAs("reviewer", "/api/reviews/REV-9999").andExpect(status().isNotFound());
    }

    @Test
    void rejectionCanRequestAFollowUpThatBlocksTheNextSubmission() throws Exception {
        reject(NEXT_WEEK, "engineer").andExpect(status().isOk()).andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.actions[?(@.requestedByReview=='REV-0001')].mandatory").value(hasItem(true)))
                .andExpect(jsonPath("$.actions[?(@.requestedByReview=='REV-0001')].status").value(hasItem("OPEN")))
                .andExpect(jsonPath("$.history[-2:].action").value(is(List.of("FINDING_REJECT", "ACTION_ADDED"))))
                .andExpect(jsonPath("$.history[-1:].actor").value(hasItem("reviewer")));
        getAs("engineer", "/api/findings/QA-0002").andExpect(jsonPath("$.commands[?(@.command=='SUBMIT')].reason")
                .value(hasItem(containsString("mandatory"))));
    }

    @Test
    void followUpIsValidatedAndBelongsToARejection() throws Exception {
        reject("2020-01-01", "engineer").andExpect(status().isBadRequest());
        reject(NEXT_WEEK, "reviewer").andExpect(status().isBadRequest());
        reject(NEXT_WEEK, "").andExpect(status().isBadRequest());
        decide("APPROVE", NEXT_WEEK, "engineer").andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value(containsString("rejection")));
    }

    @Test
    void packetHoldsTheStoredChainAndNoSecrets() throws Exception {
        getAs("reviewer", "/api/findings/QA-0003/packet").andExpect(status().isOk())
                .andExpect(jsonPath("$.generatedBy.username").value("reviewer")).andExpect(jsonPath("$.generatedAt").exists())
                .andExpect(jsonPath("$.finding.ref").value("QA-0003")).andExpect(jsonPath("$.finding.requirement.ref").value("REQ-0104"))
                .andExpect(jsonPath("$.finding.reviews[0].ref").value("REV-0002"))
                .andExpect(jsonPath("$.finding.reviews[0].evidence.ref").value("INS-0009"))
                .andExpect(result -> assertThat(result.getResponse().getContentAsString())
                        .doesNotContainIgnoringCase("password").doesNotContain("$2a$"));
        getAs("engineer", "/api/findings/QA-9999/packet").andExpect(status().isNotFound());
    }

    private ResultActions reject(String due, String owner) throws Exception {
        return decide("REJECT", due, owner);
    }

    private ResultActions decide(String command, String due, String owner) throws Exception {
        Number version = read(getAs("reviewer", "/api/findings/QA-0002"), "$.version");
        return postAs("reviewer", "/api/findings/QA-0002/transitions", """
                {"command":"%s","version":%s,"note":"Torque record is missing.",
                 "followUp":{"description":"Attach the torque record.","owner":"%s","dueDate":"%s"}}""".formatted(command, version, owner, due));
    }
}
