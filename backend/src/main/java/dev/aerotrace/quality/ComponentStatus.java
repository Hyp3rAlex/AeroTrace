package dev.aerotrace.quality;

import java.util.Collection;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/** Always derived from inspections and findings, never stored, so it cannot contradict the records. */
public enum ComponentStatus {
    FINDING_OPEN, IN_VERIFICATION, DEVIATION, INSPECTION_DUE, CONFORMING;

    /**
     * @param requirementIds requirements that apply to the component
     * @param latestOutcome  latest inspection outcome per requirement
     * @param findings       status of every finding on the component
     */
    public static ComponentStatus derive(Set<UUID> requirementIds, Map<UUID, InspectionOutcome> latestOutcome,
                                         Collection<FindingStatus> findings) {
        if (findings.stream().anyMatch(FindingStatus::isEditable)) {
            return FINDING_OPEN;
        }
        if (findings.contains(FindingStatus.AWAITING_VERIFICATION)) {
            return IN_VERIFICATION;
        }
        if (requirementIds.stream().anyMatch(id -> latestOutcome.get(id) == InspectionOutcome.FAIL)) {
            return DEVIATION;
        }
        if (requirementIds.isEmpty() || !latestOutcome.keySet().containsAll(requirementIds)) {
            return INSPECTION_DUE;
        }
        return CONFORMING;
    }
}
