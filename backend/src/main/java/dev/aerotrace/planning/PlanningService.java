package dev.aerotrace.planning;

import dev.aerotrace.audit.AuditService;
import dev.aerotrace.common.ApiException;
import dev.aerotrace.common.PageResponse;
import dev.aerotrace.identity.CurrentUser;
import dev.aerotrace.identity.UserAccount;
import dev.aerotrace.planning.PlanningRequests.Decide;
import dev.aerotrace.planning.PlanningRequests.SaveDecision;
import dev.aerotrace.planning.PlanningRequests.SaveRisk;
import dev.aerotrace.planning.PlanningRequests.SaveWorkPackage;
import dev.aerotrace.planning.PlanningRules.DecisionStatus;
import dev.aerotrace.planning.PlanningRules.RiskStatus;
import dev.aerotrace.planning.PlanningRules.WorkPackageStatus;
import dev.aerotrace.planning.PlanningViews.Coverage;
import dev.aerotrace.planning.PlanningViews.Decision;
import dev.aerotrace.planning.PlanningViews.LinkedAction;
import dev.aerotrace.planning.PlanningViews.Overview;
import dev.aerotrace.planning.PlanningViews.Risk;
import dev.aerotrace.planning.PlanningViews.RiskCellFilter;
import dev.aerotrace.planning.PlanningViews.WorkPackage;
import dev.aerotrace.planning.PlanningViews.WorkPackageDetail;
import dev.aerotrace.traceability.EvidenceStatus;
import dev.aerotrace.traceability.TraceabilityService;
import java.time.Clock;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Work packages, risks and decisions. Every change is audited in the same transaction. */
@Service
@Transactional
class PlanningService {

    static final int DUE_WITHIN_DAYS = 14;
    private static final int DUE_SHOWN = 12;

    private final PlanningRepository records;
    private final TraceabilityService traceability;
    private final AuditService audit;
    private final CurrentUser currentUser;
    private final Clock clock;

    PlanningService(PlanningRepository records, TraceabilityService traceability, AuditService audit, CurrentUser currentUser, Clock clock) {
        this.records = records;
        this.traceability = traceability;
        this.audit = audit;
        this.currentUser = currentUser;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    Overview overview() {
        LocalDate today = today();
        LocalDate until = today.plusDays(DUE_WITHIN_DAYS);
        Map<EvidenceStatus, Long> states = traceability.matrix("", null, null).counts();
        long applicable = states.values().stream().mapToLong(Long::longValue).sum() - states.get(EvidenceStatus.NOT_APPLICABLE);
        return new Overview(records.counts(today), new Coverage((int) applicable, (int) (applicable - states.get(EvidenceStatus.PASSED))),
                records.due(until, today, DUE_SHOWN), records.dueCount(until), DUE_WITHIN_DAYS, records.riskMatrix());
    }

    @Transactional(readOnly = true)
    PageResponse<WorkPackage> workPackages(String q, WorkPackageStatus status, int page, int size) {
        return records.workPackages(q, status, today(), page, size);
    }

    @Transactional(readOnly = true)
    WorkPackageDetail workPackage(String ref) {
        WorkPackage found = records.workPackage(ref, today()).orElseThrow(() -> ApiException.notFound("Work package", ref));
        return new WorkPackageDetail(found, records.actionsOf(ref), records.risksOf(ref, today()), records.decisionsOf(ref), audit.historyOfRecord(ref));
    }

    @Transactional(readOnly = true)
    List<LinkedAction> linkableActions(String workPackage) {
        return records.linkable(workPackage);
    }

    WorkPackageDetail createWorkPackage(SaveWorkPackage req) {
        requireNotPast(req.dueDate());
        if (req.status().closed()) {
            throw ApiException.invalid("A new work package is planned or active.");
        }
        UserAccount actor = currentUser.get();
        String ref = records.insert(req, currentUser.assignable(req.owner()).getId(), clock.instant());
        link(ref, req.actions());
        audit.record(actor, "WORK_PACKAGE_CREATED", "WORK_PACKAGE", ref, null, "Work package created, due " + req.dueDate());
        return workPackage(ref);
    }

    WorkPackageDetail updateWorkPackage(String ref, SaveWorkPackage req) {
        WorkPackageStatus status = records.lockStatus(ref).orElseThrow(() -> ApiException.notFound("Work package", ref));
        WorkPackage before = records.workPackage(ref, today()).orElseThrow();
        requireVersion(req.version(), before.version());
        if (!req.dueDate().equals(before.dueDate())) {
            requireNotPast(req.dueDate());
        }
        UserAccount owner = currentUser.assignable(req.owner());
        link(ref, req.actions());
        long open = records.actionsOf(ref).stream().filter(a -> !"DONE".equals(a.status())).count();
        PlanningRules.requireChange(status, req.status(), open, records.openRisks(ref));
        if (!records.update(ref, req, owner.getId(), clock.instant())) {
            throw stale();
        }
        audit.record(currentUser.get(), "WORK_PACKAGE_UPDATED", "WORK_PACKAGE", ref, null,
                "Changed from [" + summary(before) + "] to [" + summary(records.workPackage(ref, today()).orElseThrow()) + "]");
        return workPackage(ref);
    }

    @Transactional(readOnly = true)
    PageResponse<Risk> risks(String q, RiskStatus status, RiskCellFilter cell, int page, int size) {
        return records.risks(q, status, cell, today(), page, size);
    }

    @Transactional(readOnly = true)
    Risk risk(String ref) {
        return records.risk(ref, today()).orElseThrow(() -> ApiException.notFound("Risk", ref));
    }

    Risk createRisk(SaveRisk req) {
        requireNotPast(req.dueDate());
        check(req);
        requireOpenWorkPackage(req.workPackage());
        String ref = records.insert(req, currentUser.assignable(req.owner()).getId(), clock.instant());
        Risk saved = risk(ref);
        audit.record(currentUser.get(), "RISK_CREATED", "RISK", ref, null, "Risk recorded: " + summary(saved));
        return saved;
    }

    Risk updateRisk(String ref, SaveRisk req) {
        Risk before = risk(ref);
        requireVersion(req.version(), before.version());
        if (!req.dueDate().equals(before.dueDate())) {
            requireNotPast(req.dueDate());
        }
        check(req);
        String linked = before.workPackage() == null ? null : before.workPackage().ref();
        if (req.workPackage() != null && (!req.workPackage().equals(linked) || req.status() == RiskStatus.OPEN)) {
            requireOpenWorkPackage(req.workPackage());
        }
        if (!records.update(ref, req, currentUser.assignable(req.owner()).getId(), clock.instant())) {
            throw stale();
        }
        Risk saved = risk(ref);
        audit.record(currentUser.get(), "RISK_UPDATED", "RISK", ref, null, "Changed from [" + summary(before) + "] to [" + summary(saved) + "]");
        return saved;
    }

    @Transactional(readOnly = true)
    PageResponse<Decision> decisions(String q, DecisionStatus status, int page, int size) {
        return records.decisions(q, status, page, size);
    }

    @Transactional(readOnly = true)
    Decision decision(String ref) {
        return records.decision(ref).orElseThrow(() -> ApiException.notFound("Decision", ref));
    }

    Decision proposeDecision(SaveDecision req) {
        requireLinks(req, null);
        UserAccount actor = currentUser.get();
        String ref = records.insert(req, actor.getId(), clock.instant());
        audit.record(actor, "DECISION_PROPOSED", "DECISION", ref, null, "Decision proposed" + replaces(req.supersedes()));
        return decision(ref);
    }

    Decision updateDecision(String ref, SaveDecision req) {
        Decision before = decision(ref);
        if (before.status() != DecisionStatus.PROPOSED) {
            throw ApiException.conflict("A decided record is not changed. Propose a new decision that replaces it.");
        }
        requireVersion(req.version(), before.version());
        requireLinks(req, ref);
        if (!records.update(ref, req, clock.instant())) {
            throw stale();
        }
        audit.record(currentUser.get(), "DECISION_UPDATED", "DECISION", ref, null, "Proposal changed" + replaces(req.supersedes()));
        return decision(ref);
    }

    Decision decide(String ref, Decide req) {
        Decision proposal = decision(ref);
        UserAccount actor = currentUser.get();
        if (proposal.status() != DecisionStatus.PROPOSED) {
            throw ApiException.conflict("This proposal was already decided.");
        }
        if (proposal.proposedBy().username().equals(actor.getUsername())) {
            throw ApiException.forbidden("You proposed this, so someone else must decide.");
        }
        requireVersion(req.version(), proposal.version());
        String note = req.note().strip();
        if (req.accept() && proposal.supersedes() != null) {
            // two proposals may name the same older decision; the row lock lets only the first one replace it
            if (records.lockDecision(proposal.supersedes().ref()).orElseThrow() != DecisionStatus.ACCEPTED) {
                throw ApiException.conflict(proposal.supersedes().ref() + " is no longer the valid decision. Reject this proposal.");
            }
            records.supersede(proposal.supersedes().ref(), clock.instant());
            audit.record(actor, "DECISION_SUPERSEDED", "DECISION", proposal.supersedes().ref(), null, "Replaced by " + ref);
        }
        DecisionStatus status = req.accept() ? DecisionStatus.ACCEPTED : DecisionStatus.REJECTED;
        if (!records.decide(ref, req.version(), status, actor.getId(), note, clock.instant())) {
            throw stale();
        }
        audit.record(actor, "DECISION_" + status, "DECISION", ref, null, "Decision " + status.name().toLowerCase(Locale.ROOT) + ": " + shorten(note));
        return decision(ref);
    }

    private void link(String ref, List<String> actions) {
        Set<String> wanted = new HashSet<>(actions);
        if (records.linkActions(ref, wanted) != wanted.size()) {
            throw ApiException.invalid("An action does not exist or already belongs to another work package.");
        }
    }

    private static void check(SaveRisk req) {
        PlanningRules.requireResidual(req.status(), req.likelihood(), req.impact(), req.residualLikelihood(), req.residualImpact());
    }

    private void requireOpenWorkPackage(String ref) {
        if (ref != null && records.lockStatus(ref).orElseThrow(() -> ApiException.notFound("Work package", ref)).closed()) {
            throw ApiException.conflict(ref + " is closed. Choose an open work package.");
        }
    }

    private void requireLinks(SaveDecision req, String self) {
        requireExists("work_package", "Work package", req.workPackage());
        requireExists("requirement", "Requirement", req.requirement());
        requireExists("technical_review", "Review", req.review());
        if (req.supersedes() != null) {
            if (req.supersedes().equals(self) || decision(req.supersedes()).status() != DecisionStatus.ACCEPTED) {
                throw ApiException.invalid("Only an accepted decision can be replaced.");
            }
        }
    }

    private void requireExists(String table, String label, String ref) {
        if (ref != null && !records.exists(table, ref)) {
            throw ApiException.notFound(label, ref);
        }
    }

    private static void requireVersion(Long seen, long current) {
        if (seen == null) {
            throw ApiException.invalid("The record version is missing.");
        }
        if (seen != current) {
            throw stale();
        }
    }

    private static ApiException stale() {
        return ApiException.conflict("Someone else changed this record. Reload it and try again.");
    }

    private void requireNotPast(LocalDate dueDate) {
        if (dueDate.isBefore(today())) {
            throw ApiException.invalid("The due date cannot be in the past.");
        }
    }

    private LocalDate today() {
        return LocalDate.now(clock);
    }

    private static String replaces(String ref) {
        return ref == null ? "" : ", would replace " + ref;
    }

    private static String summary(WorkPackage w) {
        return w.status() + ", " + w.owner().username() + ", due " + w.dueDate() + ", " + w.actions() + " actions, " + shorten(w.title());
    }

    private static String summary(Risk r) {
        return r.status() + ", score " + r.score() + (r.residualScore() == null ? "" : ", remaining " + r.residualScore()) + ", "
                + r.owner().username() + ", due " + r.dueDate() + ", " + shorten(r.title());
    }

    private static String shorten(String text) {
        return text.length() <= 120 ? text : text.substring(0, 119) + "…";
    }
}
