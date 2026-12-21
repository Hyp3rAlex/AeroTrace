package dev.aerotrace.quality;

import dev.aerotrace.asset.LifecycleStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;

/** Validated request bodies of the quality module. */
final class QualityRequests {

    private QualityRequests() {
    }

    record RecordInspection(
            @NotBlank(message = "Choose a component.") String componentRef,
            @NotBlank(message = "Choose a requirement.") String requirementRef,
            @NotNull(message = "Enter the inspection date.") @PastOrPresent(message = "The date cannot be in the future.") LocalDate performedOn,
            @NotBlank(message = "Describe what was observed.") @Size(max = 2000, message = "Use at most 2000 characters.") String observation,
            @PositiveOrZero(message = "The value cannot be negative.") @Digits(integer = 8, fraction = 4, message = "Use at most 4 decimal places.") BigDecimal measuredValue,
            InspectionOutcome outcome) {
    }

    record RaiseFinding(
            @NotBlank(message = "Choose the inspection.") String inspectionRef,
            @NotBlank(message = "Enter a title.") @Size(max = 160, message = "Use at most 160 characters.") String title,
            @NotBlank(message = "Describe the deviation.") @Size(max = 2000, message = "Use at most 2000 characters.") String description,
            @NotNull(message = "Choose a severity.") Severity severity,
            @NotBlank(message = "Choose an owner.") String owner,
            @NotNull(message = "Enter a due date.") LocalDate dueDate) {
    }

    record UpdateAsset(
            @NotNull(message = "The record version is missing.") Long version,
            @NotBlank(message = "Enter a name.") @Size(max = 120, message = "Use at most 120 characters.") String name,
            @NotBlank(message = "Enter a description.") @Size(max = 1000, message = "Use at most 1000 characters.") String description,
            @NotBlank(message = "Enter a location.") @Size(max = 120, message = "Use at most 120 characters.") String location,
            @NotNull(message = "Choose a lifecycle status.") LifecycleStatus lifecycleStatus) {
    }

    record UpdateFinding(
            @NotNull(message = "The record version is missing.") Long version,
            @NotBlank(message = "Enter a title.") @Size(max = 160, message = "Use at most 160 characters.") String title,
            @NotBlank(message = "Describe the deviation.") @Size(max = 2000, message = "Use at most 2000 characters.") String description,
            @NotNull(message = "Choose a severity.") Severity severity,
            @NotBlank(message = "Choose an owner.") String owner,
            @NotNull(message = "Enter a due date.") LocalDate dueDate) {
    }

    record AddAction(
            @NotBlank(message = "Describe the action.") @Size(max = 1000, message = "Use at most 1000 characters.") String description,
            @NotNull(message = "State whether the action is mandatory.") Boolean mandatory,
            @NotBlank(message = "Choose an owner.") String owner,
            @NotNull(message = "Enter a due date.") LocalDate dueDate) {
    }

    record CompleteAction(
            @NotBlank(message = "Describe what was done.") @Size(max = 1000, message = "Use at most 1000 characters.") String note) {
    }

    record Transition(
            @NotNull(message = "Choose a step.") FindingCommand command,
            @NotNull(message = "The record version is missing.") Long version,
            @Size(max = 1000, message = "Use at most 1000 characters.") String note,
            String evidenceInspectionRef,
            @Valid FollowUp followUp) {
    }

    /** A mandatory corrective action that a reviewer asks for together with a rejection. */
    record FollowUp(
            @NotBlank(message = "Describe the action.") @Size(max = 1000, message = "Use at most 1000 characters.") String description,
            @NotBlank(message = "Choose an owner.") String owner,
            @NotNull(message = "Enter a due date.") LocalDate dueDate) {
    }
}
