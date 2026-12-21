package dev.aerotrace.quality;

import dev.aerotrace.asset.Asset;
import dev.aerotrace.asset.AssetComponent;
import dev.aerotrace.asset.LifecycleStatus;
import dev.aerotrace.asset.RequirementView;
import dev.aerotrace.audit.AuditEventView;
import dev.aerotrace.identity.UserView;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/** Response bodies of the quality module. Entities never leave the API. */
final class QualityViews {

    private QualityViews() {
    }

    record AssetRef(String ref, String name) {
        static AssetRef of(Asset a) {
            return new AssetRef(a.getRef(), a.getName());
        }
    }

    record ComponentRef(String ref, String name, String meshKey) {
        static ComponentRef of(AssetComponent c) {
            return new ComponentRef(c.getRef(), c.getName(), c.getMeshKey());
        }
    }

    record AssetSummary(String ref, String name, String assetType, String serialNumber, LifecycleStatus lifecycleStatus,
                        boolean hasModel, int components, long activeFindings, long overdueFindings) {
    }

    record AssetDetail(String ref, long version, String name, String assetType, String serialNumber, String description, String location,
                       LifecycleStatus lifecycleStatus, String modelKey, List<ComponentSummary> components) {
    }

    record ComponentSummary(String ref, String name, String meshKey, ComponentStatus status, long activeFindings) {
    }

    record ComponentDetail(String ref, String name, String meshKey, String description, AssetRef asset,
                           ComponentStatus status, List<RequirementCheck> requirements, List<FindingSummary> findings) {
    }

    /** A requirement on a component together with its inspections, newest first. */
    record RequirementCheck(RequirementView requirement, List<InspectionView> inspections) {
    }

    record InspectionView(String ref, String requirementRef, LocalDate performedOn, String observation,
                          BigDecimal measuredValue, String unit, InspectionOutcome outcome, UserView inspector, Instant recordedAt) {
        static InspectionView of(Inspection i) {
            return new InspectionView(i.getRef(), i.getRequirement().getRef(), i.getPerformedOn(), i.getObservation(),
                    i.getMeasuredValue(), i.getRequirement().getUnit(), i.getOutcome(), UserView.of(i.getInspector()), i.getCreatedAt());
        }
    }

    record FindingSummary(String ref, String title, Severity severity, FindingStatus status, AssetRef asset,
                          ComponentRef component, UserView owner, LocalDate dueDate, boolean overdue, Instant updatedAt) {
        static FindingSummary of(Finding f, LocalDate today) {
            AssetComponent c = f.getInspection().getComponent();
            return new FindingSummary(f.getRef(), f.getTitle(), f.getSeverity(), f.getStatus(), AssetRef.of(c.getAsset()),
                    ComponentRef.of(c), UserView.of(f.getOwner()), f.getDueDate(), isOverdue(f, today), f.getUpdatedAt());
        }
    }

    record ActionView(String ref, String description, boolean mandatory, ActionStatus status, UserView owner,
                      LocalDate dueDate, String completionNote, Instant completedAt, String requestedByReview) {
        static ActionView of(CorrectiveAction a) {
            return new ActionView(a.getRef(), a.getDescription(), a.isMandatory(), a.getStatus(), UserView.of(a.getOwner()),
                    a.getDueDate(), a.getCompletionNote(), a.getCompletedAt(),
                    a.getRequestedByReview() == null ? null : a.getRequestedByReview().getRef());
        }
    }

    record ReviewView(String ref, InspectionView evidence, UserView submittedBy, Instant submittedAt, String submissionNote,
                      UserView reviewer, ReviewOutcome outcome, String comment, Instant decidedAt) {
        static ReviewView of(TechnicalReview r) {
            return new ReviewView(r.getRef(), InspectionView.of(r.getEvidenceInspection()), UserView.of(r.getSubmittedBy()),
                    r.getSubmittedAt(), r.getSubmissionNote(), UserView.of(r.getReviewer()), r.getOutcome(), r.getComment(), r.getDecidedAt());
        }
    }

    /** One entry of the review list. {@code outcome} is null while the review waits for a decision. */
    record ReviewSummary(String ref, ReviewOutcome outcome, FindingSummary finding, String requirementRef, UserView submittedBy,
                         Instant submittedAt, UserView reviewer, Instant decidedAt) {
        static ReviewSummary of(TechnicalReview r, LocalDate today) {
            return new ReviewSummary(r.getRef(), r.getOutcome(), FindingSummary.of(r.getFinding(), today),
                    r.getEvidenceInspection().getRequirement().getRef(), UserView.of(r.getSubmittedBy()), r.getSubmittedAt(),
                    UserView.of(r.getReviewer()), r.getDecidedAt());
        }
    }

    record ReviewDetail(ReviewSummary review, FindingDetail finding) {
    }

    /** @param applicationVersion commit of the running application, null when unknown */
    record Packet(Instant generatedAt, UserView generatedBy, String applicationVersion, FindingDetail finding) {
    }

    /** A step in the current role's lifecycle; when not allowed, the reason says what is missing. */
    record CommandView(FindingCommand command, boolean allowed, String reason) {
    }

    record FindingDetail(String ref, long version, String title, String description, Severity severity, FindingStatus status,
                         AssetRef asset, ComponentRef component, RequirementView requirement, InspectionView inspection,
                         UserView owner, UserView createdBy, LocalDate dueDate, boolean overdue, Instant createdAt,
                         Instant updatedAt, Instant resolvedAt, boolean editable, List<ActionView> actions, List<ReviewView> reviews,
                         List<InspectionView> evidenceCandidates, List<CommandView> commands, List<AuditEventView> history) {
    }

    static boolean isOverdue(Finding f, LocalDate today) {
        return f.getStatus() != FindingStatus.RESOLVED && f.getDueDate().isBefore(today);
    }
}
