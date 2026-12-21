package dev.aerotrace.planning;

import dev.aerotrace.planning.PlanningRules.RiskStatus;
import dev.aerotrace.planning.PlanningRules.WorkPackageStatus;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;

/** Validated request bodies. {@code version} is null for a new record and required for a change. */
final class PlanningRequests {

    private PlanningRequests() {
    }

    record SaveWorkPackage(
            Long version,
            @NotBlank(message = "Enter a title.") @Size(max = 160, message = "Use at most 160 characters.") String title,
            @NotBlank(message = "Describe the scope.") @Size(max = 2000, message = "Use at most 2000 characters.") String scope,
            @NotBlank(message = "Describe the deliverable.") @Size(max = 1000, message = "Use at most 1000 characters.") String deliverable,
            @NotBlank(message = "Choose an owner.") String owner,
            @NotNull(message = "Enter a due date.") LocalDate dueDate,
            @NotNull(message = "Choose a status.") WorkPackageStatus status,
            @NotNull(message = "Send the linked actions.") @Size(max = 50, message = "Link at most 50 actions.") List<@NotBlank String> actions) {
    }

    record SaveRisk(
            Long version,
            @NotBlank(message = "Enter a title.") @Size(max = 160, message = "Use at most 160 characters.") String title,
            @NotBlank(message = "Describe cause and effect.") @Size(max = 2000, message = "Use at most 2000 characters.") String description,
            @NotNull(message = "Choose the likelihood.") @Min(value = 1, message = "Use 1 to 5.") @Max(value = 5, message = "Use 1 to 5.") Integer likelihood,
            @NotNull(message = "Choose the impact.") @Min(value = 1, message = "Use 1 to 5.") @Max(value = 5, message = "Use 1 to 5.") Integer impact,
            @NotBlank(message = "Describe the mitigation.") @Size(max = 2000, message = "Use at most 2000 characters.") String mitigation,
            @Min(value = 1, message = "Use 1 to 5.") @Max(value = 5, message = "Use 1 to 5.") Integer residualLikelihood,
            @Min(value = 1, message = "Use 1 to 5.") @Max(value = 5, message = "Use 1 to 5.") Integer residualImpact,
            @NotBlank(message = "Choose an owner.") String owner,
            @NotNull(message = "Enter a due date.") LocalDate dueDate,
            @NotNull(message = "Choose a status.") RiskStatus status,
            String workPackage) {
    }

    record SaveDecision(
            Long version,
            @NotBlank(message = "Enter a title.") @Size(max = 160, message = "Use at most 160 characters.") String title,
            @NotBlank(message = "Describe the context.") @Size(max = 2000, message = "Use at most 2000 characters.") String context,
            @NotBlank(message = "Name the alternatives.") @Size(max = 2000, message = "Use at most 2000 characters.") String alternatives,
            @NotBlank(message = "Describe the proposed outcome.") @Size(max = 2000, message = "Use at most 2000 characters.") String outcome,
            @NotBlank(message = "Give the reasons.") @Size(max = 2000, message = "Use at most 2000 characters.") String rationale,
            String workPackage,
            String requirement,
            String review,
            String supersedes) {
    }

    record Decide(
            @NotNull(message = "The record version is missing.") Long version,
            @NotNull(message = "Accept or reject the proposal.") Boolean accept,
            @NotBlank(message = "Give a reason.") @Size(max = 1000, message = "Use at most 1000 characters.") String note) {
    }
}
