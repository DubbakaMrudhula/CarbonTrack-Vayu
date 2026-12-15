package com.sustainability.activity.mapper;

import com.sustainability.activity.dto.ActivityResponse;
import com.sustainability.activity.entity.ActivityLog;
import com.sustainability.emission.entity.EmissionFactor;
import org.springframework.stereotype.Component;

@Component
public class ActivityMapper {

    public ActivityResponse toResponse(ActivityLog log) {
        if (log == null) {
            return null;
        }

        EmissionFactor factor = log.getEmissionFactor();
        String displayName = (factor != null && factor.getDisplayName() != null && !factor.getDisplayName().isBlank())
            ? factor.getDisplayName()
            : log.getActivityType();

        String sourceName = (factor != null && factor.getSourceName() != null && !factor.getSourceName().isBlank())
            ? factor.getSourceName().trim()
            : null;

        String sourceYear = (factor != null && factor.getSourceYear() != null && !factor.getSourceYear().isBlank())
            ? factor.getSourceYear().trim()
            : null;

        String factorUnitLabel = (log.getUnit() != null && !log.getUnit().isBlank())
            ? "kg CO2e per " + log.getUnit().trim()
            : "kg CO2e";

        return ActivityResponse.builder()
            .id(log.getId())
            .category(log.getCategory())
            .activityType(log.getActivityType())
            .displayName(displayName)
            .displayNameHi(factor != null ? factor.getDisplayNameHi() : null)
            .displayNameTe(factor != null ? factor.getDisplayNameTe() : null)
            .quantity(log.getQuantity())
            .unit(log.getUnit())
            .factorUsed(log.getFactorUsed())
            .factorUnitLabel(factorUnitLabel)
            .sourceName(sourceName)
            .sourceYear(sourceYear)
            .emissionKgCo2e(log.getEmissionKgCo2e())
            .logDate(log.getLogDate())
            .timeOfDay(log.getTimeOfDay())
            .notes(log.getNotes())
            .source(log.getSource())
            .routineId(log.getRoutineId())
            .build();
    }
}
