package com.sustainability.benchmark.dto;

import java.io.Serializable;
import java.math.BigDecimal;
import java.util.List;

public record BenchmarkResponse(
    boolean available,
    String reason,
    int days,
    Integer cohortSize,
    BigDecimal userDailyAverage,
    BigDecimal platformDailyAverage,
    BigDecimal lowerThanPct,
    List<BenchmarkCategoryComparison> categories
) implements Serializable {}

