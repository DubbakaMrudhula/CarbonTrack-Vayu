package com.sustainability.analytics.dto;

import java.io.Serializable;
import java.math.BigDecimal;

public record CategoryDelta(
    BigDecimal currentTotalKgCo2e,
    BigDecimal previousTotalKgCo2e,
    BigDecimal absoluteChangeKgCo2e,
    BigDecimal percentageChange
) implements Serializable {}

