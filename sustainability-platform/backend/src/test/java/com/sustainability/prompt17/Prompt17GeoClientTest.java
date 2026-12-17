package com.sustainability.prompt17;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sustainability.common.RateLimiter;
import com.sustainability.config.AppProperties;
import com.sustainability.geo.dto.GeoDtos.GeoConfigResponse;
import com.sustainability.geo.dto.GeoDtos.GeoRouteResponse;
import com.sustainability.geo.dto.GeoDtos.GeoSearchResult;
import com.sustainability.geo.exception.GeoServiceException;
import com.sustainability.geo.service.GeoCacheService;
import com.sustainability.geo.service.GeoService;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class Prompt17GeoClientTest {

    private AppProperties props;
    private RateLimiter rateLimiter;
    private MockRestServiceServer mockServer;
    private GeoService geoService;
    private ListAppender<ILoggingEvent> logAppender;

    @BeforeEach
    void setup() {
        props = new AppProperties();
        props.getGeo().setEnabled(true);
        props.getGeo().setSearchUrl("https://geo-search.test/search");
        props.getGeo().setRouteUrlTemplate("https://geo-route.test/route/v1/{profile}/{lon1},{lat1};{lon2},{lat2}?overview=full&geometries=geojson");
        props.getGeo().setAttribution("OpenStreetMap contributors");
        props.getGeo().setUserAgent("VayuTestAgent/1.0");
        props.getGeo().setOutboundMinIntervalMs(0L);
        props.getGeo().setMaxRouteKm(3000.0);

        UserRepository userRepo = Mockito.mock(UserRepository.class);
        User user = User.builder()
            .id(11L)
            .name("Geo User")
            .email("geouser@vayu.test")
            .passwordHash("x")
            .role(Role.USER)
            .enabled(true)
            .termsAcceptedAt(Instant.now())
            .build();
        Mockito.when(userRepo.findByEmail("geouser@vayu.test")).thenReturn(Optional.of(user));

        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken("geouser@vayu.test", null, List.of())
        );

        @SuppressWarnings("unchecked")
        ObjectProvider<org.springframework.data.redis.core.StringRedisTemplate> emptyRedis = Mockito.mock(ObjectProvider.class);
        rateLimiter = new RateLimiter(emptyRedis);

        RestClient.Builder builder = RestClient.builder();
        mockServer = MockRestServiceServer.bindTo(builder).build();
        RestClient restClient = builder.build();

        geoService = new GeoService(
            props,
            userRepo,
            rateLimiter,
            new GeoCacheService(),
            restClient,
            new ObjectMapper()
        );

        Logger geoLogger = (Logger) LoggerFactory.getLogger(GeoService.class);
        logAppender = new ListAppender<>();
        logAppender.start();
        geoLogger.addAppender(logAppender);
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
        Logger geoLogger = (Logger) LoggerFactory.getLogger(GeoService.class);
        geoLogger.detachAppender(logAppender);
    }

    @Test
    void configSearchRouteAndPrivacyLoggingVerification() {
        GeoConfigResponse cfg = geoService.getConfig();
        assertTrue(cfg.enabled());
        assertTrue(cfg.searchAvailable());
        assertTrue(cfg.routingAvailable());

        mockServer.expect(requestTo(containsString("https://geo-search.test/search")))
            .andExpect(method(HttpMethod.GET))
            .andExpect(header("User-Agent", "VayuTestAgent/1.0"))
            .andRespond(withSuccess(
                "[{\"display_name\":\"SecretHomeStreet Hyderabad\",\"lat\":\"17.3616\",\"lon\":\"78.4747\",\"type\":\"monument\",\"importance\":0.8}]",
                MediaType.APPLICATION_JSON
            ));

        List<GeoSearchResult> places = geoService.searchPlaces("SecretQueryPlace Hyderabad");
        assertEquals(1, places.size());
        assertEquals("SecretHomeStreet Hyderabad", places.get(0).displayName());
        mockServer.verify();
        mockServer.reset();

        mockServer.expect(requestTo(containsString("https://geo-route.test/route/v1/driving/")))
            .andExpect(method(HttpMethod.GET))
            .andRespond(withSuccess(
                "{\"code\":\"Ok\",\"routes\":[{\"distance\":14500.0,\"duration\":1500.0,\"geometry\":{\"coordinates\":[[78.4747,17.3616],[78.4867,17.3850]]}}]}",
                MediaType.APPLICATION_JSON
            ));

        GeoRouteResponse route = geoService.getRoute(17.3616, 78.4747, 17.3850, 78.4867, "CAR");
        assertEquals(0, new BigDecimal("14.50").compareTo(route.distanceKm()));
        assertEquals(25, route.durationMinutes());
        assertEquals("CAR", route.profile());
        assertEquals(2, route.pointCount());
        mockServer.verify();

        GeoRouteResponse straight = geoService.getStraightLine(17.3850, 78.4867, 12.9716, 77.5946);
        assertEquals("STRAIGHT_LINE", straight.profile());
        assertEquals(2, straight.pointCount());

        // Verify zero sensitive query strings, place labels, or coordinates leaked into logs
        for (ILoggingEvent event : logAppender.list) {
            String msg = event.getFormattedMessage();
            assertFalse(msg.contains("SecretQueryPlace"));
            assertFalse(msg.contains("SecretHomeStreet"));
            assertFalse(msg.contains("17.3616"));
            assertFalse(msg.contains("78.4747"));
        }
        mockServer.verify();
    }

    @Test
    void rateLimitsAndErrorMappingsAreEnforced() {
        // Trigger upstream NoRoute -> 404 ROUTE_NOT_FOUND
        mockServer.expect(requestTo(containsString("https://geo-route.test/route/v1/cycling/")))
            .andRespond(withSuccess("{\"code\":\"NoRoute\",\"routes\":[]}", MediaType.APPLICATION_JSON));
        GeoServiceException notFoundEx = assertThrows(GeoServiceException.class,
            () -> geoService.getRoute(17.3616, 78.4747, 17.3850, 78.4867, "BIKE"));
        assertEquals(HttpStatus.NOT_FOUND, notFoundEx.getStatus());
        assertEquals("ROUTE_NOT_FOUND", notFoundEx.getCode());
        mockServer.reset();

        // Trigger upstream 500 -> 503 PLACE_SEARCH_UNAVAILABLE without leaking body
        mockServer.expect(requestTo(containsString("https://geo-search.test/search")))
            .andRespond(withStatus(HttpStatus.INTERNAL_SERVER_ERROR).body("SENSITIVE_UPSTREAM_BODY"));
        GeoServiceException unavailEx = assertThrows(GeoServiceException.class,
            () -> geoService.searchPlaces("mumbai central"));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, unavailEx.getStatus());
        assertEquals("PLACE_SEARCH_UNAVAILABLE", unavailEx.getCode());
        mockServer.reset();

        for (ILoggingEvent event : logAppender.list) {
            assertFalse(event.getFormattedMessage().contains("SENSITIVE_UPSTREAM_BODY"));
        }

        // Route too long -> 400 ROUTE_TOO_LONG
        GeoServiceException tooLong = assertThrows(GeoServiceException.class,
            () -> geoService.getRoute(0.0, 0.0, 50.0, 50.0, "CAR"));
        assertEquals(HttpStatus.BAD_REQUEST, tooLong.getStatus());
        assertEquals("ROUTE_TOO_LONG", tooLong.getCode());

        // Per-user rate limit on search (10/min max -> 11th rejected with 429)
        for (int i = 0; i < 9; i++) {
            mockServer.expect(requestTo(containsString("https://geo-search.test/search")))
                .andRespond(withSuccess("[]", MediaType.APPLICATION_JSON));
            geoService.searchPlaces("place query " + i);
            mockServer.reset();
        }
        GeoServiceException rateLimited = assertThrows(GeoServiceException.class,
            () -> geoService.searchPlaces("eleventh query"));
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, rateLimited.getStatus());
        assertEquals("RATE_LIMITED", rateLimited.getCode());

        // Disabled flag -> 503
        props.getGeo().setEnabled(false);
        GeoServiceException disabledEx = assertThrows(GeoServiceException.class,
            () -> geoService.searchPlaces("anything"));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, disabledEx.getStatus());
    }
}
