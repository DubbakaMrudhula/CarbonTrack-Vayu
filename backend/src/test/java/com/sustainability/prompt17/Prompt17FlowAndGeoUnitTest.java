package com.sustainability.prompt17;

import com.sustainability.analytics.dto.FlowDtos.FlowLinkDto;
import com.sustainability.analytics.dto.FlowDtos.FlowNodeDto;
import com.sustainability.analytics.dto.FlowDtos.FlowResponse;
import com.sustainability.analytics.service.FlowCacheService;
import com.sustainability.analytics.service.FlowCacheService.FlowRawRow;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.geo.exception.GeoServiceException;
import com.sustainability.geo.service.GeoClientConfig;
import com.sustainability.geo.service.GeoMath;
import com.sustainability.geo.service.GeoService;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.client.ClientHttpRequestFactory;

import java.math.BigDecimal;
import java.net.URI;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class Prompt17FlowAndGeoUnitTest {

    @Test
    void buildFlowFromRows_emptyReturnsNoActivityReason() {
        FlowResponse res = FlowCacheService.buildFlowFromRows(List.of());
        assertFalse(res.available());
        assertEquals("NO_ACTIVITY_IN_RANGE", res.reason());
        assertEquals(0, BigDecimal.ZERO.compareTo(res.totalKg()));
        assertTrue(res.nodes().isEmpty());
        assertTrue(res.links().isEmpty());
    }

    @Test
    void buildFlowFromRows_mergesSmallAndExcessTypesAndPreservesExactSums() {
        List<FlowRawRow> rows = new ArrayList<>();
        // 10 major types across groups (more than MAX_TYPE_NODES = 8) plus 2 under-2% types
        for (int i = 1; i <= 10; i++) {
            ActivityCategory cat = (i % 2 == 0) ? ActivityCategory.TRANSPORTATION : ActivityCategory.FOOD;
            String grp = (i % 2 == 0) ? "Car (own)" : "Meals";
            rows.add(new FlowRawRow(
                cat, grp, "TYPE_" + i, "Type " + i, "Hindi " + i, "Telugu " + i,
                new BigDecimal(String.valueOf(20.0 + i * 1.1234))
            ));
        }
        // Under 2 percent type in Car (own)
        rows.add(new FlowRawRow(
            ActivityCategory.TRANSPORTATION, "Car (own)", "TINY_CAR", "Tiny Car", "HindiTiny", "TeluguTiny",
            new BigDecimal("0.5000")
        ));
        // Under 2 percent type in Meals
        rows.add(new FlowRawRow(
            ActivityCategory.FOOD, "Meals", "TINY_MEAL", "Tiny Meal", null, null,
            new BigDecimal("0.2500")
        ));

        FlowResponse res = FlowCacheService.buildFlowFromRows(rows);
        assertTrue(res.available());
        assertNull(res.reason());

        long typeCount = res.nodes().stream().filter(n -> "TYPE".equals(n.kind())).count();
        long otherCount = res.nodes().stream().filter(n -> "OTHER".equals(n.kind())).count();
        assertEquals(FlowCacheService.MAX_TYPE_NODES, typeCount);
        assertTrue(otherCount >= 1);

        // Localized names strictly for TYPE nodes only
        for (FlowNodeDto node : res.nodes()) {
            if (!"TYPE".equals(node.kind())) {
                assertNull(node.displayNameHi(), "Non-TYPE node must not carry displayNameHi");
                assertNull(node.displayNameTe(), "Non-TYPE node must not carry displayNameTe");
            }
        }

        // Every column sums cleanly to totalKg
        for (int level = 0; level <= 3; level++) {
            final int lvl = level;
            BigDecimal colSum = res.nodes().stream()
                .filter(n -> n.level() == lvl)
                .map(FlowNodeDto::kg)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
            assertEquals(0, res.totalKg().compareTo(colSum), "Column " + lvl + " sum mismatch");
        }

        // Every node's kg equals the exact sum of its outgoing links (for levels 0, 1, 2)
        Map<String, BigDecimal> outgoingSums = new HashMap<>();
        for (FlowLinkDto link : res.links()) {
            outgoingSums.merge(link.source(), link.kg(), BigDecimal::add);
        }
        for (FlowNodeDto node : res.nodes()) {
            if (node.level() < 3) {
                BigDecimal outSum = outgoingSums.getOrDefault(node.id(), BigDecimal.ZERO);
                assertEquals(0, node.kg().compareTo(outSum), "Outgoing sum mismatch on " + node.id());
            }
        }
    }

    @Test
    void geoMath_haversineAndSimplifyRespectExactConstantsAndBounds() {
        double distZero = GeoMath.haversineKm(17.3850, 78.4867, 17.3850, 78.4867);
        assertEquals(0.0, distZero, 1e-6);

        // Hyderabad to Bengaluru great circle distance with EARTH_RADIUS_KM = 6371.0088
        double hydToBlr = GeoMath.haversineKm(17.3850, 78.4867, 12.9716, 77.5946);
        assertEquals(6371.0088, GeoMath.EARTH_RADIUS_KM, 1e-6);
        assertTrue(hydToBlr > 495.0 && hydToBlr < 510.0);

        // Simplify > 1500 points down to <= 1500 while keeping endpoints
        List<double[]> dense = new ArrayList<>();
        for (int i = 0; i < 4200; i++) {
            double lat = 17.0 + (i * 0.001);
            double lon = 78.0 + Math.sin(i * 0.1) * 0.02 + (i * 0.0005);
            dense.add(new double[] { lat, lon });
        }
        List<List<Double>> simplified = GeoMath.simplifyToMaxPoints(dense, GeoMath.MAX_ROUTE_POINTS);
        assertTrue(simplified.size() <= GeoMath.MAX_ROUTE_POINTS);
        assertTrue(simplified.size() >= 2);
        assertEquals(dense.get(0)[0], simplified.get(0).get(0), 1e-9);
        assertEquals(dense.get(dense.size() - 1)[0], simplified.get(simplified.size() - 1).get(0), 1e-9);
    }

    @Test
    void urlValidation_rejectsUnsafeOrUserinfoUrlsAndFactoryBuilds() throws Exception {
        assertTrue(GeoService.isValidConfiguredUrl("https://nominatim.openstreetmap.org/search"));
        assertFalse(GeoService.isValidConfiguredUrl("file:///etc/passwd"));
        assertFalse(GeoService.isValidConfiguredUrl("ftp://example.org/search"));
        assertFalse(GeoService.isValidConfiguredUrl("https://user:pass@example.org/search"));
        assertFalse(GeoService.isValidConfiguredUrl("   "));

        ClientHttpRequestFactory factory = GeoClientConfig.buildSafeRequestFactory(3000, 8192);
        assertNotNull(factory.createRequest(URI.create("https://nominatim.openstreetmap.org/search"), HttpMethod.GET));
        assertNotNull(new GeoServiceException(org.springframework.http.HttpStatus.BAD_REQUEST, "X", "Y").getCode());
    }
}
