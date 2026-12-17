package com.sustainability.analytics.dto;

import java.io.Serializable;
import java.math.BigDecimal;
import java.util.List;

public final class FlowDtos {

    private FlowDtos() {}

    public record FlowNodeDto(
        String id,
        int level,
        String kind,
        String code,
        String name,
        String displayName,
        String displayNameHi,
        String displayNameTe,
        BigDecimal kg,
        BigDecimal share
    ) implements Serializable {}

    public record FlowLinkDto(
        String source,
        String target,
        BigDecimal kg
    ) implements Serializable {}

    public record FlowResponse(
        boolean available,
        String reason,
        BigDecimal totalKg,
        List<FlowNodeDto> nodes,
        List<FlowLinkDto> links
    ) implements Serializable {}
}
