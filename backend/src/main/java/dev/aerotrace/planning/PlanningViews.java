package dev.aerotrace.planning;

import dev.aerotrace.audit.AuditEventView;
import dev.aerotrace.planning.PlanningRules.DecisionStatus;
import dev.aerotrace.planning.PlanningRules.RiskLevel;
import dev.aerotrace.planning.PlanningRules.RiskStatus;
import dev.aerotrace.planning.PlanningRules.WorkPackageStatus;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/** Response bodies of the planning module. */
final class PlanningViews {

    private PlanningViews() {
    }

    record Person(String username, String displayName) {
    }

    record Link(String ref, String title) {
    }

    record WorkPackage(String ref, long version, String title, String scope, String deliverable, Person owner, LocalDate dueDate,
                       boolean overdue, WorkPackageStatus status, int actions, int actionsDone, int risks, Instant updatedAt) {
    }

    record LinkedAction(String ref, String description, String status, LocalDate dueDate, String findingRef) {
    }

    record WorkPackageDetail(WorkPackage workPackage, List<LinkedAction> actions, List<Risk> risks, List<Decision> decisions,
                             List<AuditEventView> history) {
    }

    record Risk(String ref, long version, String title, String description, int likelihood, int impact, int score, RiskLevel level,
                String mitigation, Integer residualLikelihood, Integer residualImpact, Integer residualScore, RiskLevel residualLevel,
                Person owner, LocalDate dueDate, boolean overdue, RiskStatus status, Link workPackage, Instant updatedAt) {
    }

    record Decision(String ref, long version, String title, String context, String alternatives, String outcome, String rationale,
                    DecisionStatus status, Person proposedBy, Person decidedBy, Instant decidedAt, String decisionNote,
                    Link workPackage, Link requirement, Link review, Link supersedes, String supersededBy, Instant updatedAt) {
    }

    enum DueType { FINDING, ACTION, WORK_PACKAGE, RISK }

    /** @param parent the finding of a corrective action, otherwise null */
    record DueItem(DueType type, String ref, String title, String parent, String owner, LocalDate dueDate, boolean overdue) {
    }

    /** How many risks that are not closed sit in one cell of the matrix. */
    /** One cell of the risk matrix as a list filter; a null coordinate leaves that axis open. */
    record RiskCellFilter(Integer likelihood, Integer impact, boolean active) {
    }

    record RiskCell(int likelihood, int impact, int count) {
    }

    record Counts(int findings, int findingsActive, int findingsOverdue, int reviewsPending, Instant oldestPendingReview,
                  int actions, int actionsOpen, int actionsOverdue, int workPackages, int workPackagesOpen, int workPackagesOverdue,
                  int risks, int risksActive, int risksHigh, int decisions, int decisionsProposed) {
    }

    /** @param gaps requirements without current passing evidence, out of those that apply */
    record Coverage(int applicable, int gaps) {
    }

    record Overview(Counts counts, Coverage requirements, List<DueItem> due, int dueTotal, int dueWithinDays, List<RiskCell> riskMatrix) {
    }
}
