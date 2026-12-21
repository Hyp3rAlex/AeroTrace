package dev.aerotrace.asset;

import dev.aerotrace.common.BaseEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import java.math.BigDecimal;

@Entity
public class Requirement extends BaseEntity {

    private String ref;
    private String title;
    private String description;
    @Enumerated(EnumType.STRING)
    private RequirementCategory category;
    private String acceptanceCriteria;
    private String unit;
    private BigDecimal minValue;
    private BigDecimal maxValue;
    @Enumerated(EnumType.STRING)
    private RequirementStatus status;

    protected Requirement() {
    }

    /** Creates a requirement; a null unit makes it qualitative. */
    public Requirement(String ref, String title, String unit, BigDecimal minValue, BigDecimal maxValue) {
        this.ref = ref;
        this.title = title;
        this.unit = unit;
        this.minValue = minValue;
        this.maxValue = maxValue;
        this.category = RequirementCategory.ASSET;
        this.status = RequirementStatus.APPROVED;
    }

    public boolean isQuantitative() {
        return unit != null;
    }

    /** Limits are inclusive. */
    public boolean accepts(BigDecimal value) {
        return (minValue == null || value.compareTo(minValue) >= 0)
                && (maxValue == null || value.compareTo(maxValue) <= 0);
    }

    public String getRef() {
        return ref;
    }

    public String getTitle() {
        return title;
    }

    public String getDescription() {
        return description;
    }

    public RequirementCategory getCategory() {
        return category;
    }

    public String getAcceptanceCriteria() {
        return acceptanceCriteria;
    }

    public String getUnit() {
        return unit;
    }

    public BigDecimal getMinValue() {
        return minValue;
    }

    public BigDecimal getMaxValue() {
        return maxValue;
    }

    public RequirementStatus getStatus() {
        return status;
    }
}
