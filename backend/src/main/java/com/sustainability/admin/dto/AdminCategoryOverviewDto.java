package com.sustainability.admin.dto;

import com.sustainability.emission.entity.ActivityCategory;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminCategoryOverviewDto {

    private ActivityCategory category;
    private long activityCount;
    private BigDecimal totalKgCo2e;
}

