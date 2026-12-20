package dev.aerotrace.planning;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.aerotrace.planning.PlanningRules.RiskLevel;
import dev.aerotrace.planning.PlanningRules.RiskStatus;
import dev.aerotrace.planning.PlanningRules.WorkPackageStatus;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;

class PlanningRulesTest {

    @ParameterizedTest
    @CsvSource({"1,1,LOW", "1,5,LOW", "2,3,MEDIUM", "3,4,MEDIUM", "3,5,HIGH", "4,4,HIGH", "5,5,HIGH"})
    void levelFollowsFromLikelihoodTimesImpact(int likelihood, int impact, RiskLevel expected) {
        assertThat(PlanningRules.level(PlanningRules.score(likelihood, impact))).isEqualTo(expected);
        assertThat(PlanningRules.score(impact, likelihood)).isEqualTo(PlanningRules.score(likelihood, impact));
    }

    @Test
    void aWorkPackageIsDoneOnlyWithoutOpenActionsAndUntreatedRisks() {
        assertThatThrownBy(() -> PlanningRules.requireChange(WorkPackageStatus.ACTIVE, WorkPackageStatus.DONE, 1, 0)).hasMessageContaining("1 linked corrective action is");
        assertThatThrownBy(() -> PlanningRules.requireChange(WorkPackageStatus.ACTIVE, WorkPackageStatus.DONE, 2, 0)).hasMessageContaining("2 linked corrective actions are");
        assertThatThrownBy(() -> PlanningRules.requireChange(WorkPackageStatus.ACTIVE, WorkPackageStatus.DONE, 0, 1)).hasMessageContaining("1 linked risk has");
        assertThatCode(() -> PlanningRules.requireChange(WorkPackageStatus.ACTIVE, WorkPackageStatus.DONE, 0, 0)).doesNotThrowAnyException();
        assertThatCode(() -> PlanningRules.requireChange(WorkPackageStatus.ACTIVE, WorkPackageStatus.CANCELLED, 3, 3)).doesNotThrowAnyException();
    }

    @ParameterizedTest
    @EnumSource(value = WorkPackageStatus.class, names = {"DONE", "CANCELLED"})
    void aClosedWorkPackageCanOnlyBeReopened(WorkPackageStatus closed) {
        assertThatThrownBy(() -> PlanningRules.requireChange(closed, closed, 0, 0)).hasMessageContaining("closed");
        assertThatThrownBy(() -> PlanningRules.requireChange(closed, WorkPackageStatus.PLANNED, 0, 0)).hasMessageContaining("closed");
        assertThatCode(() -> PlanningRules.requireChange(closed, WorkPackageStatus.ACTIVE, 0, 0)).doesNotThrowAnyException();
    }

    @Test
    void theRemainingRiskIsCompleteAndNeverHigher() {
        assertThatThrownBy(() -> PlanningRules.requireResidual(RiskStatus.OPEN, 3, 3, 2, null)).hasMessageContaining("both values");
        assertThatThrownBy(() -> PlanningRules.requireResidual(RiskStatus.MITIGATED, 3, 3, null, null)).hasMessageContaining("remaining risk");
        assertThatThrownBy(() -> PlanningRules.requireResidual(RiskStatus.MITIGATED, 2, 3, 4, 2)).hasMessageContaining("cannot be higher");
        assertThatCode(() -> PlanningRules.requireResidual(RiskStatus.MITIGATED, 2, 3, 3, 2)).doesNotThrowAnyException();
        assertThatCode(() -> PlanningRules.requireResidual(RiskStatus.ACCEPTED, 2, 3, null, null)).doesNotThrowAnyException();
    }
}
