package com.sustainability.geo.dto;

import java.io.Serializable;
import java.math.BigDecimal;
import java.util.List;

public final class GeoDtos {

    private GeoDtos() {}

    public record GeoConfigResponse(
        boolean enabled,
        boolean searchAvailable,
        boolean routingAvailable,
        String attribution
    ) implements Serializable {}

    public record GeoSearchResult(
        String displayName,
        double lat,
        double lon,
        String placeType,
        Double importance
    ) implements Serializable {}

    public record GeoSearchCacheValue(
        List<GeoSearchResult> results
    ) implements Serializable {}

    public record GeoRouteResponse(
        BigDecimal distanceKm,
        BigDecimal straightLineKm,
        Integer durationMinutes,
        String profile,
        List<List<Double>> points,
        int pointCount,
        boolean simplified,
        String provider,
        String attribution
    ) implements Serializable {}
}
