package dev.aerotrace.asset;

import java.math.BigDecimal;

public record RequirementView(String ref, String title, String description, RequirementCategory category,
                              String acceptanceCriteria, String unit, BigDecimal minValue, BigDecimal maxValue,
                              RequirementStatus status) {

    public static RequirementView of(Requirement r) {
        return new RequirementView(r.getRef(), r.getTitle(), r.getDescription(), r.getCategory(),
                r.getAcceptanceCriteria(), r.getUnit(), r.getMinValue(), r.getMaxValue(), r.getStatus());
    }
}
