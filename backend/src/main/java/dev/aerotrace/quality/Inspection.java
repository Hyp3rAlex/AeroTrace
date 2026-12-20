package dev.aerotrace.quality;

import dev.aerotrace.asset.AssetComponent;
import dev.aerotrace.asset.Requirement;
import dev.aerotrace.common.ApiException;
import dev.aerotrace.common.BaseEntity;
import dev.aerotrace.identity.UserAccount;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.ManyToOne;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

/** A recorded inspection is evidence and has no setters. A mistake is corrected by a new inspection. */
@Entity
public class Inspection extends BaseEntity {

    private String ref;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private AssetComponent component;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Requirement requirement;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private UserAccount inspector;
    private LocalDate performedOn;
    private String observation;
    private BigDecimal measuredValue;
    @Enumerated(EnumType.STRING)
    private InspectionOutcome outcome;
    private Instant createdAt;

    protected Inspection() {
    }

    Inspection(String ref, AssetComponent component, Requirement requirement, UserAccount inspector,
               LocalDate performedOn, String observation, BigDecimal measuredValue,
               InspectionOutcome outcome, Instant createdAt) {
        this.ref = ref;
        this.component = component;
        this.requirement = requirement;
        this.inspector = inspector;
        this.performedOn = performedOn;
        this.observation = observation;
        this.measuredValue = measuredValue;
        this.outcome = outcome;
        this.createdAt = createdAt;
    }

    /** With numeric limits the outcome follows from the measurement; otherwise the inspector states it. */
    static InspectionOutcome determineOutcome(Requirement requirement, BigDecimal measured, InspectionOutcome stated) {
        if (requirement.isQuantitative()) {
            if (measured == null) {
                throw ApiException.invalid("Enter the measured value in " + requirement.getUnit() + ".");
            }
            if (stated != null) {
                throw ApiException.invalid("The outcome is calculated from the measured value and cannot be set.");
            }
            return requirement.accepts(measured) ? InspectionOutcome.PASS : InspectionOutcome.FAIL;
        }
        if (measured != null) {
            throw ApiException.invalid("This requirement has no measured value.");
        }
        if (stated == null) {
            throw ApiException.invalid("Choose whether the acceptance criteria are met.");
        }
        return stated;
    }

    public String getRef() {
        return ref;
    }

    public AssetComponent getComponent() {
        return component;
    }

    public Requirement getRequirement() {
        return requirement;
    }

    public UserAccount getInspector() {
        return inspector;
    }

    public LocalDate getPerformedOn() {
        return performedOn;
    }

    public String getObservation() {
        return observation;
    }

    public BigDecimal getMeasuredValue() {
        return measuredValue;
    }

    public InspectionOutcome getOutcome() {
        return outcome;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
