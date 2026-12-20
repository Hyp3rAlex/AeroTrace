package dev.aerotrace.traceability;

import static dev.aerotrace.traceability.EvidenceStatus.Check.FAILED;
import static dev.aerotrace.traceability.EvidenceStatus.Check.MISSING;
import static dev.aerotrace.traceability.EvidenceStatus.Check.PASSED;
import static dev.aerotrace.traceability.EvidenceStatus.Check.STALE;
import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

class EvidenceStatusTest {

    @Test
    void passesOnlyWhenEveryPlannedCheckPassedAndIsCurrent() {
        assertThat(EvidenceStatus.of(false, List.of(PASSED, PASSED))).isEqualTo(EvidenceStatus.PASSED);
        assertThat(EvidenceStatus.of(false, List.of(PASSED, STALE))).isEqualTo(EvidenceStatus.STALE);
        assertThat(EvidenceStatus.of(false, List.of(PASSED, STALE, MISSING))).isEqualTo(EvidenceStatus.NOT_RUN);
        assertThat(EvidenceStatus.of(false, List.of(PASSED, STALE, MISSING, FAILED))).isEqualTo(EvidenceStatus.FAILED);
    }

    @Test
    void aRequirementWithoutChecksIsAGapUnlessItIsDocumentedAsNotApplicable() {
        assertThat(EvidenceStatus.of(false, List.of())).isEqualTo(EvidenceStatus.UNVERIFIED);
        assertThat(EvidenceStatus.of(true, List.of())).isEqualTo(EvidenceStatus.NOT_APPLICABLE);
    }
}
