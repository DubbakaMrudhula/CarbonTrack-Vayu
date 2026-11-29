package com.sustainability.analytics.dto;

import java.io.Serializable;
import java.time.LocalDate;
import java.util.List;

public record AnalyticsTrendResponse(
    String granularity,
    LocalDate from,
    LocalDate to,
    List<TrendBucket> buckets
) implements Serializable {}

