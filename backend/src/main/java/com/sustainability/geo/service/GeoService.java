package com.sustainability.geo.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sustainability.common.RateLimiter;
import com.sustainability.config.AppProperties;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.geo.dto.GeoDtos.GeoConfigResponse;
import com.sustainability.geo.dto.GeoDtos.GeoRouteResponse;
import com.sustainability.geo.dto.GeoDtos.GeoSearchCacheValue;
import com.sustainability.geo.dto.GeoDtos.GeoSearchResult;
import com.sustainability.geo.exception.GeoServiceException;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.util.UriComponentsBuilder;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class GeoService {

    private static final Logger log = LoggerFactory.getLogger(GeoService.class);
    private static final int USER_SEARCH_LIMIT_PER_MIN = 10;
    private static final int USER_ROUTE_LIMIT_PER_MIN = 20;
    private static final double MIN_TRIP_KM = 0.005;
    private static final Set<String> VALID_PROFILES = Set.of("CAR", "BIKE", "FOOT");

    private final AppProperties appProperties;
    private final UserRepository userRepository;
    private final RateLimiter rateLimiter;
    private final GeoCacheService geoCacheService;
    private final RestClient restClient;
    private final ObjectMapper objectMapper;
    private final Object searchThrottleLock = new Object();
    private long nextOutboundSearchAtMs = 0L;

    public GeoService(
        AppProperties appProperties,
        UserRepository userRepository,
        RateLimiter rateLimiter,
        GeoCacheService geoCacheService,
        @Qualifier("geoRestClient") RestClient restClient,
        ObjectMapper objectMapper
    ) {
        this.appProperties = appProperties;
        this.userRepository = userRepository;
        this.rateLimiter = rateLimiter;
        this.geoCacheService = geoCacheService;
        this.restClient = restClient;
        this.objectMapper = objectMapper;
    }

    private User getAuthenticatedUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getName() == null) {
            throw new BadCredentialsException("No authenticated user in security context");
        }
        String email = auth.getName().toLowerCase().trim();
        return userRepository.findByEmail(email)
            .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found: " + email));
    }

    public GeoConfigResponse getConfig() {
        getAuthenticatedUser();
        AppProperties.Geo geo = appProperties.getGeo();
        boolean enabled = geo.isEnabled();
        boolean searchAvailable = enabled && isValidConfiguredUrl(geo.getSearchUrl());
        boolean routingAvailable = enabled && isValidConfiguredTemplate(geo.getRouteUrlTemplate());
        log.debug("Geo config status=200");
        return new GeoConfigResponse(enabled, searchAvailable, routingAvailable, geo.getAttribution());
    }

    public List<GeoSearchResult> searchPlaces(String rawQuery) {
        long startNs = System.nanoTime();
        User user = getAuthenticatedUser();
        AppProperties.Geo geo = appProperties.getGeo();

        if (!geo.isEnabled() || !isValidConfiguredUrl(geo.getSearchUrl())) {
            throw new GeoServiceException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "PLACE_SEARCH_UNAVAILABLE",
                "Place search service is currently disabled or unavailable"
            );
        }

        String normalized = GeoMath.normalizeQuery(rawQuery);
        if (normalized.length() < 2 || normalized.length() > 120) {
            throw new GeoServiceException(
                HttpStatus.BAD_REQUEST,
                "INVALID_QUERY",
                "Search query must be between 2 and 120 characters"
            );
        }

        boolean allowed = rateLimiter.allowRequest(
            "geo:search:" + user.getId(),
            USER_SEARCH_LIMIT_PER_MIN,
            Duration.ofMinutes(1)
        );
        if (!allowed) {
            throw new GeoServiceException(
                HttpStatus.TOO_MANY_REQUESTS,
                "RATE_LIMITED",
                "Too many place searches. Please wait a minute and try again."
            );
        }

        String queryHash = GeoMath.sha256Hex(normalized);
        GeoSearchCacheValue cached = geoCacheService.getOrLoadSearch(
            queryHash,
            () -> fetchSearchOutbound(normalized, startNs)
        );
        long ms = (System.nanoTime() - startNs) / 1_000_000L;
        log.info("Geo search status=200 durationMs={}", ms);
        return cached != null && cached.results() != null ? cached.results() : List.of();
    }

    public GeoRouteResponse getRoute(double fromLat, double fromLon, double toLat, double toLon, String rawProfile) {
        long startNs = System.nanoTime();
        User user = getAuthenticatedUser();
        AppProperties.Geo geo = appProperties.getGeo();

        if (!geo.isEnabled() || !isValidConfiguredTemplate(geo.getRouteUrlTemplate())) {
            throw new GeoServiceException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "ROUTE_UNAVAILABLE",
                "Route distance service is currently disabled or unavailable"
            );
        }

        validateCoordinates(fromLat, fromLon, toLat, toLon);
        String profile = normalizeProfile(rawProfile);

        double straightKm = GeoMath.haversineKm(fromLat, fromLon, toLat, toLon);
        if (straightKm < MIN_TRIP_KM) {
            throw new GeoServiceException(
                HttpStatus.BAD_REQUEST,
                "SAME_ORIGIN_DESTINATION",
                "Origin and destination must be at different locations"
            );
        }
        if (straightKm > geo.getMaxRouteKm()) {
            throw new GeoServiceException(
                HttpStatus.BAD_REQUEST,
                "ROUTE_TOO_LONG",
                "Route exceeds the maximum supported distance"
            );
        }

        boolean allowed = rateLimiter.allowRequest(
            "geo:route:" + user.getId(),
            USER_ROUTE_LIMIT_PER_MIN,
            Duration.ofMinutes(1)
        );
        if (!allowed) {
            throw new GeoServiceException(
                HttpStatus.TOO_MANY_REQUESTS,
                "RATE_LIMITED",
                "Too many route requests. Please wait a minute and try again."
            );
        }

        String cacheKey = GeoMath.round4(fromLat) + "," + GeoMath.round4(fromLon)
            + ":" + GeoMath.round4(toLat) + "," + GeoMath.round4(toLon)
            + ":" + profile;

        GeoRouteResponse response = geoCacheService.getOrLoadRoute(
            cacheKey,
            () -> fetchRouteOutbound(fromLat, fromLon, toLat, toLon, profile, straightKm, startNs)
        );
        long ms = (System.nanoTime() - startNs) / 1_000_000L;
        log.info("Geo route profile={} status=200 durationMs={}", profile, ms);
        return response;
    }

    public GeoRouteResponse getStraightLine(double fromLat, double fromLon, double toLat, double toLon) {
        long startNs = System.nanoTime();
        getAuthenticatedUser();
        validateCoordinates(fromLat, fromLon, toLat, toLon);

        double straightKm = GeoMath.haversineKm(fromLat, fromLon, toLat, toLon);
        if (straightKm < MIN_TRIP_KM) {
            throw new GeoServiceException(
                HttpStatus.BAD_REQUEST,
                "SAME_ORIGIN_DESTINATION",
                "Origin and destination must be at different locations"
            );
        }

        BigDecimal roundedKm = BigDecimal.valueOf(straightKm).setScale(2, RoundingMode.HALF_UP);
        List<List<Double>> pts = List.of(
            List.of(fromLat, fromLon),
            List.of(toLat, toLon)
        );
        long ms = (System.nanoTime() - startNs) / 1_000_000L;
        log.info("Geo straight-line status=200 durationMs={}", ms);
        return new GeoRouteResponse(
            roundedKm,
            roundedKm,
            null,
            "STRAIGHT_LINE",
            pts,
            2,
            false,
            "HAVERSINE",
            appProperties.getGeo().getAttribution()
        );
    }

    private List<GeoSearchResult> fetchSearchOutbound(String normalizedQuery, long startNs) {
        throttleOutboundSearch();
        AppProperties.Geo geo = appProperties.getGeo();
        URI targetUri = buildSearchUri(geo.getSearchUrl(), normalizedQuery, Math.max(1, geo.getMaxSearchResults()));

        try {
            String rawJson = restClient.get()
                .uri(targetUri)
                .header("User-Agent", sanitizeUserAgent(geo.getUserAgent()))
                .header("Accept", "application/json")
                .retrieve()
                .body(String.class);

            if (rawJson == null || rawJson.isBlank()) {
                return List.of();
            }

            JsonNode root = objectMapper.readTree(rawJson);
            if (!root.isArray()) {
                throw new GeoServiceException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "PLACE_SEARCH_UNAVAILABLE",
                    "Unexpected response from place search service"
                );
            }

            int maxResults = Math.max(1, geo.getMaxSearchResults());
            List<GeoSearchResult> out = new ArrayList<>();
            for (JsonNode item : root) {
                if (out.size() >= maxResults) {
                    break;
                }
                double lat = Double.parseDouble(item.path("lat").asText("NaN"));
                double lon = Double.parseDouble(item.path("lon").asText("NaN"));
                String displayName = item.path("display_name").asText("").trim();
                if (!Double.isFinite(lat) || !Double.isFinite(lon) || displayName.isEmpty()) {
                    continue;
                }
                String placeType = item.path("type").asText(item.path("category").asText("place"));
                Double importance = item.hasNonNull("importance") ? item.path("importance").asDouble() : null;
                out.add(new GeoSearchResult(displayName, lat, lon, placeType, importance));
            }
            return out;
        } catch (GeoServiceException ex) {
            throw ex;
        } catch (RestClientResponseException ex) {
            long ms = (System.nanoTime() - startNs) / 1_000_000L;
            log.warn("Geo search upstream failure status={} durationMs={}", ex.getStatusCode().value(), ms);
            throw new GeoServiceException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "PLACE_SEARCH_UNAVAILABLE",
                "Place search service is temporarily unavailable"
            );
        } catch (Exception ex) {
            long ms = (System.nanoTime() - startNs) / 1_000_000L;
            log.warn("Geo search upstream failure status=-1 durationMs={}", ms);
            throw new GeoServiceException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "PLACE_SEARCH_UNAVAILABLE",
                "Place search service is temporarily unavailable"
            );
        }
    }

    private GeoRouteResponse fetchRouteOutbound(
        double fromLat,
        double fromLon,
        double toLat,
        double toLon,
        String profile,
        double straightKm,
        long startNs
    ) {
        AppProperties.Geo geo = appProperties.getGeo();
        String osrmProfile = switch (profile) {
            case "BIKE" -> "cycling";
            case "FOOT" -> "walking";
            default -> "driving";
        };

        URI targetUri = buildRouteUri(geo.getRouteUrlTemplate(), osrmProfile, fromLat, fromLon, toLat, toLon);

        try {
            String rawJson = restClient.get()
                .uri(targetUri)
                .header("User-Agent", sanitizeUserAgent(geo.getUserAgent()))
                .header("Accept", "application/json")
                .retrieve()
                .body(String.class);

            if (rawJson == null || rawJson.isBlank()) {
                throw new GeoServiceException(
                    HttpStatus.NOT_FOUND,
                    "ROUTE_NOT_FOUND",
                    "No route could be found between the selected places"
                );
            }

            JsonNode root = objectMapper.readTree(rawJson);
            String osrmCode = root.path("code").asText("");
            JsonNode routes = root.path("routes");
            if (!"Ok".equalsIgnoreCase(osrmCode) || !routes.isArray() || routes.isEmpty()) {
                throw new GeoServiceException(
                    HttpStatus.NOT_FOUND,
                    "ROUTE_NOT_FOUND",
                    "No route could be found between the selected places"
                );
            }

            JsonNode firstRoute = routes.get(0);
            double distanceMeters = firstRoute.path("distance").asDouble(-1.0);
            double durationSeconds = firstRoute.path("duration").asDouble(0.0);
            if (!Double.isFinite(distanceMeters) || distanceMeters <= 0.0) {
                throw new GeoServiceException(
                    HttpStatus.NOT_FOUND,
                    "ROUTE_NOT_FOUND",
                    "No route could be found between the selected places"
                );
            }

            double distanceKm = distanceMeters / 1000.0;
            if (distanceKm > geo.getMaxRouteKm()) {
                throw new GeoServiceException(
                    HttpStatus.BAD_REQUEST,
                    "ROUTE_TOO_LONG",
                    "Route exceeds the maximum supported distance"
                );
            }

            JsonNode coordsNode = firstRoute.path("geometry").path("coordinates");
            List<double[]> rawPts = new ArrayList<>();
            if (coordsNode.isArray()) {
                for (JsonNode c : coordsNode) {
                    if (c.isArray() && c.size() >= 2) {
                        double lon = c.get(0).asDouble(Double.NaN);
                        double lat = c.get(1).asDouble(Double.NaN);
                        if (Double.isFinite(lat) && Double.isFinite(lon)) {
                            rawPts.add(new double[] { lat, lon });
                        }
                    }
                }
            }
            if (rawPts.size() < 2) {
                rawPts = List.of(new double[] { fromLat, fromLon }, new double[] { toLat, toLon });
            }

            boolean wasSimplified = rawPts.size() > GeoMath.MAX_ROUTE_POINTS;
            List<List<Double>> pts = GeoMath.simplifyToMaxPoints(rawPts, GeoMath.MAX_ROUTE_POINTS);
            int durationMin = Math.max(0, (int) Math.round(durationSeconds / 60.0));

            return new GeoRouteResponse(
                BigDecimal.valueOf(distanceKm).setScale(2, RoundingMode.HALF_UP),
                BigDecimal.valueOf(straightKm).setScale(2, RoundingMode.HALF_UP),
                durationMin,
                profile,
                pts,
                pts.size(),
                wasSimplified,
                "OSRM",
                geo.getAttribution()
            );
        } catch (GeoServiceException ex) {
            throw ex;
        } catch (RestClientResponseException ex) {
            long ms = (System.nanoTime() - startNs) / 1_000_000L;
            int code = ex.getStatusCode().value();
            log.warn("Geo route upstream failure status={} durationMs={}", code, ms);
            if (code == 404 || code == 400) {
                throw new GeoServiceException(
                    HttpStatus.NOT_FOUND,
                    "ROUTE_NOT_FOUND",
                    "No route could be found between the selected places"
                );
            }
            throw new GeoServiceException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "ROUTE_UNAVAILABLE",
                "Route distance service is temporarily unavailable"
            );
        } catch (Exception ex) {
            long ms = (System.nanoTime() - startNs) / 1_000_000L;
            log.warn("Geo route upstream failure status=-1 durationMs={}", ms);
            throw new GeoServiceException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "ROUTE_UNAVAILABLE",
                "Route distance service is temporarily unavailable"
            );
        }
    }

    private void throttleOutboundSearch() {
        long intervalMs = Math.max(0L, appProperties.getGeo().getOutboundMinIntervalMs());
        if (intervalMs == 0L) {
            return;
        }
        synchronized (searchThrottleLock) {
            long now = System.currentTimeMillis();
            if (now < nextOutboundSearchAtMs) {
                long waitMs = nextOutboundSearchAtMs - now;
                if (waitMs > 3000L) {
                    throw new GeoServiceException(
                        HttpStatus.TOO_MANY_REQUESTS,
                        "RATE_LIMITED",
                        "Place search service is busy. Please retry shortly."
                    );
                }
                try {
                    Thread.sleep(waitMs);
                } catch (InterruptedException ex) {
                    Thread.currentThread().interrupt();
                    throw new GeoServiceException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "PLACE_SEARCH_UNAVAILABLE",
                        "Place search request was interrupted"
                    );
                }
                now = System.currentTimeMillis();
            }
            nextOutboundSearchAtMs = now + intervalMs;
        }
    }

    public static boolean isValidConfiguredUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.isBlank()) {
            return false;
        }
        try {
            URI uri = URI.create(rawUrl.trim());
            String scheme = uri.getScheme();
            return ("https".equalsIgnoreCase(scheme) || "http".equalsIgnoreCase(scheme))
                && uri.getHost() != null
                && !uri.getHost().isBlank()
                && uri.getUserInfo() == null;
        } catch (Exception ex) {
            return false;
        }
    }

    public static boolean isValidConfiguredTemplate(String rawTemplate) {
        if (rawTemplate == null || rawTemplate.isBlank()) {
            return false;
        }
        String probe = rawTemplate
            .replace("{profile}", "driving")
            .replace("{lon1}", "0")
            .replace("{lat1}", "0")
            .replace("{lon2}", "1")
            .replace("{lat2}", "1");
        return isValidConfiguredUrl(probe);
    }

    private static URI buildSearchUri(String baseUrl, String query, int limit) {
        if (!isValidConfiguredUrl(baseUrl)) {
            throw new GeoServiceException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "PLACE_SEARCH_UNAVAILABLE",
                "Invalid geocoding endpoint configuration"
            );
        }
        return UriComponentsBuilder.fromUriString(baseUrl.trim())
            .queryParam("q", query)
            .queryParam("format", "jsonv2")
            .queryParam("limit", limit)
            .queryParam("addressdetails", 0)
            .build()
            .encode()
            .toUri();
    }

    private static URI buildRouteUri(
        String template,
        String osrmProfile,
        double fromLat,
        double fromLon,
        double toLat,
        double toLon
    ) {
        if (!isValidConfiguredTemplate(template)) {
            throw new GeoServiceException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "ROUTE_UNAVAILABLE",
                "Invalid routing endpoint configuration"
            );
        }
        String expanded = template.trim()
            .replace("{profile}", osrmProfile)
            .replace("{lon1}", GeoMath.formatCoord6(fromLon))
            .replace("{lat1}", GeoMath.formatCoord6(fromLat))
            .replace("{lon2}", GeoMath.formatCoord6(toLon))
            .replace("{lat2}", GeoMath.formatCoord6(toLat));
        URI uri = URI.create(expanded);
        String scheme = uri.getScheme();
        if ((!"https".equalsIgnoreCase(scheme) && !"http".equalsIgnoreCase(scheme))
            || uri.getHost() == null || uri.getHost().isBlank() || uri.getUserInfo() != null) {
            throw new GeoServiceException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "ROUTE_UNAVAILABLE",
                "Invalid routing target URI"
            );
        }
        return uri;
    }

    private static void validateCoordinates(double fromLat, double fromLon, double toLat, double toLon) {
        if (!isValidLat(fromLat) || !isValidLat(toLat) || !isValidLon(fromLon) || !isValidLon(toLon)) {
            throw new GeoServiceException(
                HttpStatus.BAD_REQUEST,
                "INVALID_COORDINATES",
                "Coordinates must be valid latitude [-90, 90] and longitude [-180, 180]"
            );
        }
    }

    private static boolean isValidLat(double lat) {
        return Double.isFinite(lat) && lat >= -90.0 && lat <= 90.0;
    }

    private static boolean isValidLon(double lon) {
        return Double.isFinite(lon) && lon >= -180.0 && lon <= 180.0;
    }

    private static String normalizeProfile(String rawProfile) {
        String p = (rawProfile == null || rawProfile.isBlank())
            ? "CAR"
            : rawProfile.trim().toUpperCase(Locale.ROOT);
        if (!VALID_PROFILES.contains(p)) {
            throw new GeoServiceException(
                HttpStatus.BAD_REQUEST,
                "INVALID_PROFILE",
                "Profile must be CAR, BIKE, or FOOT"
            );
        }
        return p;
    }

    private static String sanitizeUserAgent(String userAgent) {
        return (userAgent == null || userAgent.isBlank()) ? "VayuCarbonTracker/1.0" : userAgent.trim();
    }
}
