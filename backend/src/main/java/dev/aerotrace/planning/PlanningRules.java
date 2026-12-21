package dev.aerotrace.planning;

import dev.aerotrace.common.ApiException;

/** Rules of the planning records that need no database. */
final class PlanningRules {

    enum WorkPackageStatus {
        PLANNED, ACTIVE, DONE, CANCELLED;

        boolean closed() {
            return this == DONE || this == CANCELLED;
        }
    }

    enum RiskStatus { OPEN, MITIGATED, ACCEPTED, CLOSED }

    enum RiskLevel { LOW, MEDIUM, HIGH }

    enum DecisionStatus { PROPOSED, ACCEPTED, REJECTED, SUPERSEDED }

    private PlanningRules() {
    }

    static int score(int likelihood, int impact) {
        return likelihood * impact;
    }

    /** 1 to 5 low, 6 to 12 medium, 15 to 25 high. Other products of two factors up to 5 do not exist. */
    static RiskLevel level(int score) {
        return score >= 15 ? RiskLevel.HIGH : score >= 6 ? RiskLevel.MEDIUM : RiskLevel.LOW;
    }

    /** @param openActions linked corrective actions that are not done; {@code openRisks} linked risks still in state OPEN */
    static void requireChange(WorkPackageStatus from, WorkPackageStatus to, long openActions, long openRisks) {
        if (from.closed() && to != WorkPackageStatus.ACTIVE) {
            throw ApiException.conflict("This work package is closed. Set it to active to change it.");
        }
        if (to == WorkPackageStatus.DONE && openActions > 0) {
            throw ApiException.conflict(openActions == 1 ? "1 linked corrective action is still open."
                    : openActions + " linked corrective actions are still open.");
        }
        if (to == WorkPackageStatus.DONE && openRisks > 0) {
            throw ApiException.conflict(openRisks == 1 ? "1 linked risk has no treatment yet."
                    : openRisks + " linked risks have no treatment yet.");
        }
    }

    static void requireResidual(RiskStatus status, int likelihood, int impact, Integer residualLikelihood, Integer residualImpact) {
        if ((residualLikelihood == null) != (residualImpact == null)) {
            throw ApiException.invalid("Enter both values of the remaining risk, or none.");
        }
        if (residualLikelihood == null) {
            if (status == RiskStatus.MITIGATED) {
                throw ApiException.invalid("A mitigated risk needs an assessment of the remaining risk.");
            }
        } else if (score(residualLikelihood, residualImpact) > score(likelihood, impact)) {
            throw ApiException.invalid("The remaining risk cannot be higher than the original risk.");
        }
    }
}
