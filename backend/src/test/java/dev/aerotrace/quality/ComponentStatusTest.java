package dev.aerotrace.quality;

import static dev.aerotrace.quality.ComponentStatus.derive;
import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class ComponentStatusTest {

    private final UUID a = UUID.randomUUID();
    private final UUID b = UUID.randomUUID();

    @Test
    void conformsOnlyWhenEveryRequirementPassedLast() {
        assertThat(derive(Set.of(a, b), Map.of(a, InspectionOutcome.PASS, b, InspectionOutcome.PASS), List.of()))
                .isEqualTo(ComponentStatus.CONFORMING);
        assertThat(derive(Set.of(a, b), Map.of(a, InspectionOutcome.PASS), List.of())).isEqualTo(ComponentStatus.INSPECTION_DUE);
    }

    @Test
    void neverInspectedOrWithoutRequirementsIsNotReportedAsConforming() {
        assertThat(derive(Set.of(a), Map.of(), List.of())).isEqualTo(ComponentStatus.INSPECTION_DUE);
        assertThat(derive(Set.of(), Map.of(), List.of())).isEqualTo(ComponentStatus.INSPECTION_DUE);
    }

    @Test
    void failedInspectionWithoutActiveFindingIsADeviation() {
        assertThat(derive(Set.of(a, b), Map.of(a, InspectionOutcome.FAIL), List.of(FindingStatus.RESOLVED)))
                .isEqualTo(ComponentStatus.DEVIATION);
    }

    @Test
    void openFindingOutranksEverythingElse() {
        assertThat(derive(Set.of(a), Map.of(a, InspectionOutcome.PASS),
                List.of(FindingStatus.AWAITING_VERIFICATION, FindingStatus.IN_PROGRESS))).isEqualTo(ComponentStatus.FINDING_OPEN);
        assertThat(derive(Set.of(a), Map.of(a, InspectionOutcome.FAIL), List.of(FindingStatus.AWAITING_VERIFICATION)))
                .isEqualTo(ComponentStatus.IN_VERIFICATION);
    }
}
