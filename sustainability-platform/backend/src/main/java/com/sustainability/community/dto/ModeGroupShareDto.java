package com.sustainability.community.dto;

import java.math.BigDecimal;

public record ModeGroupShareDto(
    String modeGroup,
    BigDecimal sharePct
) {}
