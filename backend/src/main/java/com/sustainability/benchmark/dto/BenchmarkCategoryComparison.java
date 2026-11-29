package com.sustainability.benchmark.dto;

import com.sustainability.emission.entity.ActivityCategory;

import java.io.Serializable;
import java.math.BigDecimal;

public record BenchmarkCategoryComparison(
    ActivityCategory category,
    BigDecimal userDailyAverage,
    BigDecimal platformDailyAverage
) implements Serializable {}

