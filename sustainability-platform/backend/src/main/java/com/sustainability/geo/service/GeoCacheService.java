package com.sustainability.geo.service;

import com.sustainability.analytics.listener.AnalyticsCacheEvictionListener;
import com.sustainability.geo.dto.GeoDtos.GeoRouteResponse;
import com.sustainability.geo.dto.GeoDtos.GeoSearchCacheValue;
import com.sustainability.geo.dto.GeoDtos.GeoSearchResult;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.function.Supplier;

@Service
public class GeoCacheService {

    @Cacheable(
        value = AnalyticsCacheEvictionListener.CACHE_GEO_SEARCH,
        key = "#queryHash"
    )
    public GeoSearchCacheValue getOrLoadSearch(String queryHash, Supplier<List<GeoSearchResult>> loader) {
        List<GeoSearchResult> results = loader.get();
        return new GeoSearchCacheValue(results != null ? List.copyOf(results) : List.of());
    }

    @Cacheable(
        value = AnalyticsCacheEvictionListener.CACHE_GEO_ROUTE,
        key = "#routeCacheKey"
    )
    public GeoRouteResponse getOrLoadRoute(String routeCacheKey, Supplier<GeoRouteResponse> loader) {
        return loader.get();
    }
}
