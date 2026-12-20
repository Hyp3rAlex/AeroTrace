package dev.aerotrace.quality;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.aerotrace.common.ApiException;
import dev.aerotrace.identity.Role;
import dev.aerotrace.quality.FindingWorkflow.Context;
import dev.aerotrace.quality.FindingWorkflow.Verdict;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.http.HttpStatus;

class FindingWorkflowTest {

    private static Context ready(FindingStatus status) {
        return new Context(status, 1, 0, true, false);
    }

    @ParameterizedTest
    @CsvSource({
            "START,   ENGINEER, OPEN,                  IN_PROGRESS",
            "SUBMIT,  ENGINEER, IN_PROGRESS,           AWAITING_VERIFICATION",
            "APPROVE, REVIEWER, AWAITING_VERIFICATION, RESOLVED",
            "REJECT,  REVIEWER, AWAITING_VERIFICATION, IN_PROGRESS",
            "REOPEN,  REVIEWER, RESOLVED,              IN_PROGRESS"})
    void allowsExactlyTheDocumentedTransitions(FindingCommand command, Role role, FindingStatus from, FindingStatus to) {
        assertThat(command.to).isEqualTo(to);
        for (FindingStatus status : FindingStatus.values()) {
            var decision = FindingWorkflow.evaluate(command, role, ready(status));
            assertThat(decision.verdict()).as("%s from %s", command, status)
                    .isEqualTo(status == from ? Verdict.ALLOWED : Verdict.CONFLICT);
        }
    }

    @ParameterizedTest
    @EnumSource(FindingCommand.class)
    void refusesEveryOtherRole(FindingCommand command) {
        for (Role role : Role.values()) {
            if (role != command.role) {
                assertThat(FindingWorkflow.evaluate(command, role, ready(command.from)).verdict()).isEqualTo(Verdict.FORBIDDEN);
            }
        }
    }

    @Test
    void outdatedEvidenceCanBeRejectedButNotApproved() {
        Context outdated = new Context(FindingStatus.AWAITING_VERIFICATION, 1, 0, false, false);
        var approval = FindingWorkflow.evaluate(FindingCommand.APPROVE, Role.REVIEWER, outdated);
        assertThat(approval.verdict()).isEqualTo(Verdict.CONFLICT);
        assertThat(approval.reason()).contains("later inspection failed");
        assertThat(FindingWorkflow.evaluate(FindingCommand.REJECT, Role.REVIEWER, outdated).allowed()).isTrue();
    }

    @Test
    void submissionNeedsAnAction() {
        var decision = FindingWorkflow.evaluate(FindingCommand.SUBMIT, Role.ENGINEER,
                new Context(FindingStatus.IN_PROGRESS, 0, 0, true, true));
        assertThat(decision.verdict()).isEqualTo(Verdict.CONFLICT);
        assertThat(decision.reason()).contains("at least one corrective action");
    }

    @Test
    void submissionIsBlockedByOpenMandatoryActions() {
        var decision = FindingWorkflow.evaluate(FindingCommand.SUBMIT, Role.ENGINEER,
                new Context(FindingStatus.IN_PROGRESS, 3, 2, true, true));
        assertThat(decision.reason()).isEqualTo("2 mandatory corrective actions are still open.");
    }

    @Test
    void submissionNeedsAPassingReinspection() {
        var decision = FindingWorkflow.evaluate(FindingCommand.SUBMIT, Role.ENGINEER,
                new Context(FindingStatus.IN_PROGRESS, 1, 0, false, true));
        assertThat(decision.reason()).contains("re-inspection");
    }

    @ParameterizedTest
    @EnumSource(value = FindingCommand.class, names = {"APPROVE", "REJECT", "REOPEN"})
    void nobodyReviewsTheirOwnWork(FindingCommand command) {
        var decision = FindingWorkflow.evaluate(command, Role.REVIEWER, new Context(command.from, 1, 0, true, true));
        assertThat(decision.verdict()).isEqualTo(Verdict.FORBIDDEN);
    }

    @Test
    void refusalsBecomeMatchingHttpErrors() {
        var wrongRole = FindingWorkflow.evaluate(FindingCommand.APPROVE, Role.ENGINEER, ready(FindingStatus.AWAITING_VERIFICATION));
        assertThatThrownBy(wrongRole::orThrow).isInstanceOfSatisfying(ApiException.class,
                e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
        var wrongState = FindingWorkflow.evaluate(FindingCommand.START, Role.ENGINEER, ready(FindingStatus.RESOLVED));
        assertThatThrownBy(wrongState::orThrow).isInstanceOfSatisfying(ApiException.class,
                e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.CONFLICT));
    }
}
