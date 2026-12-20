package dev.aerotrace.quality;

import dev.aerotrace.asset.AssetComponent;
import dev.aerotrace.asset.AssetComponentRepository;
import dev.aerotrace.asset.Requirement;
import dev.aerotrace.asset.RequirementStatus;
import dev.aerotrace.asset.RequirementView;
import dev.aerotrace.audit.AuditService;
import dev.aerotrace.common.ApiException;
import dev.aerotrace.common.PageResponse;
import dev.aerotrace.common.Search;
import dev.aerotrace.identity.CurrentUser;
import dev.aerotrace.identity.UserAccount;
import dev.aerotrace.identity.UserView;
import dev.aerotrace.quality.QualityRequests.AddAction;
import dev.aerotrace.quality.QualityRequests.FollowUp;
import dev.aerotrace.quality.QualityRequests.RaiseFinding;
import dev.aerotrace.quality.QualityRequests.RecordInspection;
import dev.aerotrace.quality.QualityRequests.Transition;
import dev.aerotrace.quality.QualityRequests.UpdateFinding;
import dev.aerotrace.quality.QualityViews.ActionView;
import dev.aerotrace.quality.QualityViews.AssetRef;
import dev.aerotrace.quality.QualityViews.CommandView;
import dev.aerotrace.quality.QualityViews.ComponentRef;
import dev.aerotrace.quality.QualityViews.FindingDetail;
import dev.aerotrace.quality.QualityViews.FindingSummary;
import dev.aerotrace.quality.QualityViews.InspectionView;
import dev.aerotrace.quality.QualityViews.ReviewView;
import jakarta.persistence.criteria.Predicate;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.stream.Stream;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Inspections, findings, corrective actions and reviews. Every change is audited in the same transaction. */
@Service
@Transactional
class FindingService {

    private final AssetComponentRepository components;
    private final InspectionRepository inspections;
    private final FindingRepository findings;
    private final CorrectiveActionRepository actions;
    private final TechnicalReviewRepository reviews;
    private final AuditService audit;
    private final CurrentUser currentUser;
    private final Clock clock;

    FindingService(AssetComponentRepository components, InspectionRepository inspections, FindingRepository findings,
                   CorrectiveActionRepository actions, TechnicalReviewRepository reviews, AuditService audit,
                   CurrentUser currentUser, Clock clock) {
        this.components = components;
        this.inspections = inspections;
        this.findings = findings;
        this.actions = actions;
        this.reviews = reviews;
        this.audit = audit;
        this.currentUser = currentUser;
        this.clock = clock;
    }

    InspectionView recordInspection(RecordInspection req) {
        AssetComponent component = components.findByRefWithRequirements(req.componentRef())
                .orElseThrow(() -> ApiException.notFound("Component", req.componentRef()));
        Requirement requirement = component.getRequirements().stream()
                .filter(r -> r.getRef().equals(req.requirementRef())).findFirst()
                .orElseThrow(() -> ApiException.invalid("Requirement " + req.requirementRef() + " does not apply to " + component.getRef() + "."));
        if (requirement.getStatus() != RequirementStatus.APPROVED) {
            throw ApiException.conflict("Only approved requirements can be inspected.");
        }
        InspectionOutcome outcome = Inspection.determineOutcome(requirement, req.measuredValue(), req.outcome());
        UserAccount actor = currentUser.get();
        Inspection saved = inspections.save(new Inspection(ref("INS", inspections.nextRef()), component, requirement, actor,
                req.performedOn(), req.observation().strip(), req.measuredValue(), outcome, clock.instant()));
        audit.record(actor, "INSPECTION_RECORDED", "INSPECTION", saved.getRef(), null,
                "Inspection of " + requirement.getRef() + " on " + component.getRef() + ": " + outcome);
        return InspectionView.of(saved);
    }

    FindingDetail raise(RaiseFinding req) {
        Inspection inspection = inspections.findByRef(req.inspectionRef())
                .orElseThrow(() -> ApiException.notFound("Inspection", req.inspectionRef()));
        if (inspection.getOutcome() != InspectionOutcome.FAIL) {
            throw ApiException.conflict("A finding needs a failed inspection; " + inspection.getRef() + " passed.");
        }
        requireNotPast(req.dueDate());
        UserAccount actor = currentUser.get();
        Instant now = clock.instant();
        Finding finding = new Finding(ref("QA", findings.nextRef()), inspection, actor, now);
        finding.describe(req.title().strip(), req.description().strip(), req.severity(), currentUser.assignable(req.owner()), req.dueDate(), now);
        findings.saveAndFlush(finding);
        audit.record(actor, "FINDING_RAISED", "FINDING", finding.getRef(), finding.getRef(),
                "Finding raised from " + inspection.getRef() + " with severity " + finding.getSeverity());
        return detail(finding, actor);
    }

    FindingDetail update(String ref, UpdateFinding req) {
        Finding finding = load(ref);
        requireVersion(finding, req.version());
        requireEditable(finding);
        if (!req.dueDate().equals(finding.getDueDate())) {
            requireNotPast(req.dueDate());
        }
        UserAccount actor = currentUser.get();
        String before = summary(finding);
        finding.describe(req.title().strip(), req.description().strip(), req.severity(), currentUser.assignable(req.owner()), req.dueDate(), clock.instant());
        findings.flush();
        audit.record(actor, "FINDING_UPDATED", "FINDING", ref, ref, "Changed from [" + before + "] to [" + summary(finding) + "]");
        return detail(finding, actor);
    }

    FindingDetail addAction(String findingRef, AddAction req) {
        Finding finding = load(findingRef);
        requireEditable(finding);
        requireNotPast(req.dueDate());
        UserAccount actor = currentUser.get();
        Instant now = clock.instant();
        CorrectiveAction action = actions.save(new CorrectiveAction(ref("CA", actions.nextRef()), finding, req.description().strip(),
                req.mandatory(), currentUser.assignable(req.owner()), req.dueDate(), now));
        finding.touch(now);
        findings.flush();
        audit.record(actor, "ACTION_ADDED", "ACTION", action.getRef(), findingRef,
                (action.isMandatory() ? "Mandatory" : "Optional") + " corrective action " + action.getRef() + " added");
        return detail(finding, actor);
    }

    FindingDetail completeAction(String actionRef, String note) {
        CorrectiveAction action = actions.findByRef(actionRef).orElseThrow(() -> ApiException.notFound("Action", actionRef));
        Finding finding = load(action.getFinding().getRef());
        if (finding.getStatus() != FindingStatus.IN_PROGRESS) {
            throw ApiException.conflict("Actions can only be completed while the finding is in progress.");
        }
        if (action.getStatus() == ActionStatus.DONE) {
            throw ApiException.conflict(actionRef + " is already done.");
        }
        UserAccount actor = currentUser.get();
        Instant now = clock.instant();
        action.complete(note.strip(), now);
        finding.touch(now);
        findings.flush();
        audit.record(actor, "ACTION_COMPLETED", "ACTION", actionRef, finding.getRef(), "Corrective action " + actionRef + " completed");
        return detail(finding, actor);
    }

    FindingDetail transition(String ref, Transition req) {
        Finding finding = load(ref);
        UserAccount actor = currentUser.get();
        List<CorrectiveAction> own = actions.findByFindingIdOrderByRef(finding.getId());
        List<TechnicalReview> history = reviews.findByFindingIdOrderBySubmittedAt(finding.getId());
        List<Inspection> evidence = evidenceFor(finding);

        FindingWorkflow.evaluate(req.command(), actor.getRole(), context(finding, actor, own, history, evidence)).orThrow();
        requireVersion(finding, req.version());
        UserAccount followUpOwner = null;
        if (req.followUp() != null) {
            if (req.command() != FindingCommand.REJECT) {
                throw ApiException.invalid("A follow-up action belongs to a rejection.");
            }
            requireNotPast(req.followUp().dueDate());
            followUpOwner = currentUser.assignable(req.followUp().owner());
        }
        String note = req.note() == null ? "" : req.note().strip();
        if (req.command() != FindingCommand.START && note.isEmpty()) {
            throw ApiException.invalid("Add a note that explains this step.");
        }

        Instant now = clock.instant();
        String summary = switch (req.command()) {
            case START -> "Work started";
            case REOPEN -> "Reopened: " + shorten(note);
            case SUBMIT -> {
                Inspection proof = evidence.stream().filter(i -> i.getRef().equals(req.evidenceInspectionRef())).findFirst()
                        .orElseThrow(() -> ApiException.invalid("Choose a passing re-inspection as evidence."));
                TechnicalReview review = reviews.save(new TechnicalReview(ref("REV", reviews.nextRef()), finding, proof, actor, note, now));
                yield "Submitted for verification as " + review.getRef() + " with evidence " + proof.getRef();
            }
            case APPROVE, REJECT -> {
                TechnicalReview pending = history.stream().filter(r -> r.getOutcome() == null).findFirst()
                        .orElseThrow(() -> ApiException.conflict("There is no pending review."));
                ReviewOutcome outcome = req.command() == FindingCommand.APPROVE ? ReviewOutcome.APPROVED : ReviewOutcome.REJECTED;
                pending.decide(outcome, actor, note, now);
                yield "Review " + pending.getRef() + " " + outcome.name().toLowerCase(Locale.ROOT) + ": " + shorten(note);
            }
        };
        finding.moveTo(req.command().to, now);
        findings.flush();
        audit.record(actor, "FINDING_" + req.command(), "FINDING", ref, ref, summary);
        if (req.followUp() != null) {
            addFollowUp(finding, history.getLast(), req.followUp(), followUpOwner, actor, now); // the pending review is always the newest
        }
        return detail(finding, actor);
    }

    private void addFollowUp(Finding finding, TechnicalReview review, FollowUp req, UserAccount owner, UserAccount actor,
                             Instant now) {
        CorrectiveAction action = new CorrectiveAction(ref("CA", actions.nextRef()), finding, req.description().strip(), true,
                owner, req.dueDate(), now);
        action.requestedBy(review);
        actions.save(action);
        audit.record(actor, "ACTION_ADDED", "ACTION", action.getRef(), finding.getRef(),
                "Follow-up action " + action.getRef() + " requested by " + review.getRef());
    }

    @Transactional(readOnly = true)
    FindingDetail get(String ref) {
        return detail(load(ref), currentUser.get());
    }

    @Transactional(readOnly = true)
    PageResponse<FindingSummary> search(String q, List<FindingStatus> status, List<Severity> severity, String owner, boolean overdue,
                                        Pageable pageable) {
        LocalDate today = LocalDate.now(clock);
        Specification<Finding> spec = (root, query, cb) -> {
            List<Predicate> where = new ArrayList<>();
            String literal = Search.literal(q);
            if (!literal.isEmpty()) {
                String like = "%" + literal.toLowerCase(Locale.ROOT) + "%";
                var component = root.get("inspection").get("component");
                where.add(cb.or(Stream.of(root.<String>get("ref"), root.<String>get("title"), component.<String>get("ref"),
                                component.<String>get("name"), component.get("asset").<String>get("ref"))
                        .map(path -> cb.like(cb.lower(path), like, '\\')).toArray(Predicate[]::new)));
            }
            if (status != null && !status.isEmpty()) {
                where.add(root.get("status").in(status));
            }
            if (severity != null && !severity.isEmpty()) {
                where.add(root.get("severity").in(severity));
            }
            if (owner != null && !owner.isBlank()) {
                where.add(cb.equal(root.get("owner").get("username"), owner));
            }
            if (overdue) { // same rule as QualityViews.isOverdue
                where.add(cb.notEqual(root.get("status"), FindingStatus.RESOLVED));
                where.add(cb.lessThan(root.get("dueDate"), today));
            }
            return cb.and(where.toArray(Predicate[]::new));
        };
        return PageResponse.of(findings.findAll(spec, pageable), f -> FindingSummary.of(f, today));
    }

    private FindingDetail detail(Finding f, UserAccount actor) {
        List<CorrectiveAction> own = actions.findByFindingIdOrderByRef(f.getId());
        List<TechnicalReview> history = reviews.findByFindingIdOrderBySubmittedAt(f.getId());
        List<Inspection> evidence = evidenceFor(f);
        var ctx = context(f, actor, own, history, evidence);
        List<CommandView> commands = Arrays.stream(FindingCommand.values())
                .filter(c -> c.from == f.getStatus() && c.role == actor.getRole())
                .map(c -> {
                    var decision = FindingWorkflow.evaluate(c, actor.getRole(), ctx);
                    return new CommandView(c, decision.allowed(), decision.reason());
                }).toList();
        Inspection i = f.getInspection();
        return new FindingDetail(f.getRef(), f.getVersion(), f.getTitle(), f.getDescription(), f.getSeverity(), f.getStatus(),
                AssetRef.of(i.getComponent().getAsset()), ComponentRef.of(i.getComponent()), RequirementView.of(i.getRequirement()),
                InspectionView.of(i), UserView.of(f.getOwner()), UserView.of(f.getCreatedBy()), f.getDueDate(),
                QualityViews.isOverdue(f, LocalDate.now(clock)), f.getCreatedAt(), f.getUpdatedAt(), f.getResolvedAt(),
                f.getStatus().isEditable(), own.stream().map(ActionView::of).toList(), history.stream().map(ReviewView::of).toList(),
                evidence.stream().map(InspectionView::of).toList(), commands, audit.historyOf(f.getRef()));
    }

    /** Passing inspections of the same requirement and component, recorded after the finding and not followed by a failure. */
    private List<Inspection> evidenceFor(Finding f) {
        Inspection origin = f.getInspection();
        List<Inspection> same = inspections.findForComponents(List.of(origin.getComponent().getId())).stream()
                .filter(i -> i.getRequirement().getId().equals(origin.getRequirement().getId())).toList();
        Instant lastFailure = same.stream().filter(i -> i.getOutcome() == InspectionOutcome.FAIL).map(Inspection::getCreatedAt)
                .filter(f.getCreatedAt()::isBefore).max(Instant::compareTo).orElse(f.getCreatedAt());
        return same.stream().filter(i -> i.getOutcome() == InspectionOutcome.PASS && i.getCreatedAt().isAfter(lastFailure)).toList();
    }

    private static FindingWorkflow.Context context(Finding f, UserAccount actor, List<CorrectiveAction> own,
                                                   List<TechnicalReview> history, List<Inspection> evidence) {
        UUID me = actor.getId();
        boolean involved = Stream.of(Stream.of(f.getOwner(), f.getCreatedBy()), own.stream().map(CorrectiveAction::getOwner),
                        history.stream().map(TechnicalReview::getSubmittedBy))
                .flatMap(s -> s).anyMatch(u -> u.getId().equals(me));
        boolean valid = history.stream().filter(r -> r.getOutcome() == null).findFirst()
                .map(r -> evidence.stream().anyMatch(i -> i.getId().equals(r.getEvidenceInspection().getId()))).orElse(!evidence.isEmpty());
        return new FindingWorkflow.Context(f.getStatus(), own.size(),
                own.stream().filter(CorrectiveAction::blocksSubmission).count(), valid, involved);
    }

    private Finding load(String ref) {
        return findings.findByRef(ref).orElseThrow(() -> ApiException.notFound("Finding", ref));
    }

    private static void requireVersion(Finding finding, long expected) {
        if (finding.getVersion() != expected) {
            throw ApiException.conflict("Someone else changed this record. Reload it and try again.");
        }
    }

    private static void requireEditable(Finding finding) {
        if (!finding.getStatus().isEditable()) {
            throw ApiException.conflict("The finding is under review or resolved and cannot be changed.");
        }
    }

    private void requireNotPast(LocalDate dueDate) {
        if (dueDate.isBefore(LocalDate.now(clock))) {
            throw ApiException.invalid("The due date cannot be in the past.");
        }
    }

    private static String summary(Finding f) {
        return f.getSeverity() + ", " + f.getOwner().getUsername() + ", due " + f.getDueDate() + ", " + shorten(f.getTitle());
    }

    private static String shorten(String text) {
        return text.length() <= 120 ? text : text.substring(0, 119) + "…";
    }

    private static String ref(String prefix, long number) {
        return "%s-%04d".formatted(prefix, number);
    }
}
