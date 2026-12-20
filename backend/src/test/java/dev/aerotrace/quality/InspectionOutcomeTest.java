package dev.aerotrace.quality;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.aerotrace.asset.Requirement;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class InspectionOutcomeTest {

    private final Requirement clearance = new Requirement("REQ-1", "Clearance", "mm", new BigDecimal("1.20"), new BigDecimal("1.80"));
    private final Requirement runOut = new Requirement("REQ-2", "Run-out", "mm", null, new BigDecimal("0.050"));
    private final Requirement label = new Requirement("REQ-3", "Label", null, null, null);

    @ParameterizedTest
    @CsvSource({"1.1999,FAIL", "1.20,PASS", "1.2000,PASS", "1.5,PASS", "1.80,PASS", "1.8001,FAIL"})
    void limitsAreInclusiveOnBothSides(BigDecimal measured, InspectionOutcome expected) {
        assertThat(Inspection.determineOutcome(clearance, measured, null)).isEqualTo(expected);
    }

    @Test
    void oneSidedLimitOnlyChecksThatSide() {
        assertThat(Inspection.determineOutcome(runOut, BigDecimal.ZERO, null)).isEqualTo(InspectionOutcome.PASS);
        assertThat(Inspection.determineOutcome(runOut, new BigDecimal("0.051"), null)).isEqualTo(InspectionOutcome.FAIL);
    }

    @Test
    void measuredRequirementRejectsMissingValueAndManualOutcome() {
        assertThatThrownBy(() -> Inspection.determineOutcome(clearance, null, null)).hasMessageContaining("measured value in mm");
        assertThatThrownBy(() -> Inspection.determineOutcome(clearance, BigDecimal.ONE, InspectionOutcome.PASS))
                .hasMessageContaining("cannot be set");
    }

    @Test
    void visualRequirementNeedsAStatedOutcomeAndNoValue() {
        assertThat(Inspection.determineOutcome(label, null, InspectionOutcome.FAIL)).isEqualTo(InspectionOutcome.FAIL);
        assertThatThrownBy(() -> Inspection.determineOutcome(label, null, null)).hasMessageContaining("acceptance criteria");
        assertThatThrownBy(() -> Inspection.determineOutcome(label, BigDecimal.ONE, InspectionOutcome.PASS))
                .hasMessageContaining("no measured value");
    }
}
