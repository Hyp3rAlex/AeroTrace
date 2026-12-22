package dev.aerotrace.planning;

import dev.aerotrace.common.PageResponse;
import dev.aerotrace.planning.PlanningRequests.Decide;
import dev.aerotrace.planning.PlanningRequests.SaveDecision;
import dev.aerotrace.planning.PlanningRequests.SaveRisk;
import dev.aerotrace.planning.PlanningRequests.SaveWorkPackage;
import dev.aerotrace.planning.PlanningRules.DecisionStatus;
import dev.aerotrace.planning.PlanningRules.RiskStatus;
import dev.aerotrace.planning.PlanningRules.WorkPackageStatus;
import dev.aerotrace.planning.PlanningViews.Decision;
import dev.aerotrace.planning.PlanningViews.LinkedAction;
import dev.aerotrace.planning.PlanningViews.Overview;
import dev.aerotrace.planning.PlanningViews.Risk;
import dev.aerotrace.planning.PlanningViews.RiskCellFilter;
import dev.aerotrace.planning.PlanningViews.WorkPackage;
import dev.aerotrace.planning.PlanningViews.WorkPackageDetail;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/planning")
class PlanningController {

    private final PlanningService service;

    PlanningController(PlanningService service) {
        this.service = service;
    }

    @GetMapping("/overview")
    Overview overview() {
        return service.overview();
    }

    @GetMapping("/work-packages")
    PageResponse<WorkPackage> workPackages(@RequestParam(defaultValue = "") @Size(max = 100) String q,
                                           @RequestParam(required = false) WorkPackageStatus status,
                                           @RequestParam(defaultValue = "0") @Min(0) int page,
                                           @RequestParam(defaultValue = "25") @Min(1) @Max(100) int size) {
        return service.workPackages(q, status, page, size);
    }

    @GetMapping("/work-packages/{ref}")
    WorkPackageDetail workPackage(@PathVariable String ref) {
        return service.workPackage(ref);
    }

    /** Corrective actions that a form can offer for linking. */
    @GetMapping("/linkable-actions")
    List<LinkedAction> linkableActions(@RequestParam(defaultValue = "") @Size(max = 20) String workPackage) {
        return service.linkableActions(workPackage);
    }

    @PostMapping("/work-packages")
    @ResponseStatus(HttpStatus.CREATED)
    WorkPackageDetail createWorkPackage(@Valid @RequestBody SaveWorkPackage request) {
        return service.createWorkPackage(request);
    }

    @PutMapping("/work-packages/{ref}")
    WorkPackageDetail updateWorkPackage(@PathVariable String ref, @Valid @RequestBody SaveWorkPackage request) {
        return service.updateWorkPackage(ref, request);
    }

    @GetMapping("/risks")
    /** {@code likelihood}, {@code impact} and {@code active} select one cell of the overview's risk matrix. */
    PageResponse<Risk> risks(@RequestParam(defaultValue = "") @Size(max = 100) String q,
                             @RequestParam(required = false) RiskStatus status,
                             @RequestParam(required = false) @Min(1) @Max(5) Integer likelihood,
                             @RequestParam(required = false) @Min(1) @Max(5) Integer impact,
                             @RequestParam(defaultValue = "false") boolean active,
                             @RequestParam(defaultValue = "0") @Min(0) int page,
                             @RequestParam(defaultValue = "25") @Min(1) @Max(100) int size) {
        return service.risks(q, status, new RiskCellFilter(likelihood, impact, active), page, size);
    }

    @GetMapping("/risks/{ref}")
    Risk risk(@PathVariable String ref) {
        return service.risk(ref);
    }

    @PostMapping("/risks")
    @ResponseStatus(HttpStatus.CREATED)
    Risk createRisk(@Valid @RequestBody SaveRisk request) {
        return service.createRisk(request);
    }

    @PutMapping("/risks/{ref}")
    Risk updateRisk(@PathVariable String ref, @Valid @RequestBody SaveRisk request) {
        return service.updateRisk(ref, request);
    }

    @GetMapping("/decisions")
    PageResponse<Decision> decisions(@RequestParam(defaultValue = "") @Size(max = 100) String q,
                                     @RequestParam(required = false) DecisionStatus status,
                                     @RequestParam(defaultValue = "0") @Min(0) int page,
                                     @RequestParam(defaultValue = "25") @Min(1) @Max(100) int size) {
        return service.decisions(q, status, page, size);
    }

    @GetMapping("/decisions/{ref}")
    Decision decision(@PathVariable String ref) {
        return service.decision(ref);
    }

    @PostMapping("/decisions")
    @ResponseStatus(HttpStatus.CREATED)
    Decision proposeDecision(@Valid @RequestBody SaveDecision request) {
        return service.proposeDecision(request);
    }

    @PutMapping("/decisions/{ref}")
    Decision updateDecision(@PathVariable String ref, @Valid @RequestBody SaveDecision request) {
        return service.updateDecision(ref, request);
    }

    @PostMapping("/decisions/{ref}/decide")
    Decision decide(@PathVariable String ref, @Valid @RequestBody Decide request) {
        return service.decide(ref, request);
    }
}
