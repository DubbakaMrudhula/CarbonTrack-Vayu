package com.sustainability.geo.controller;

import com.sustainability.geo.dto.GeoDtos.GeoConfigResponse;
import com.sustainability.geo.dto.GeoDtos.GeoRouteResponse;
import com.sustainability.geo.dto.GeoDtos.GeoSearchResult;
import com.sustainability.geo.service.GeoService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/geo")
@PreAuthorize("hasRole('USER')")
public class GeoController {

    private final GeoService geoService;

    public GeoController(GeoService geoService) {
        this.geoService = geoService;
    }

    @GetMapping("/config")
    public ResponseEntity<GeoConfigResponse> getConfig() {
        return ResponseEntity.ok(geoService.getConfig());
    }

    @GetMapping("/search")
    public ResponseEntity<List<GeoSearchResult>> search(
        @RequestParam(defaultValue = "") String q
    ) {
        return ResponseEntity.ok(geoService.searchPlaces(q));
    }

    @GetMapping("/route")
    public ResponseEntity<GeoRouteResponse> getRoute(
        @RequestParam double fromLat,
        @RequestParam double fromLon,
        @RequestParam double toLat,
        @RequestParam double toLon,
        @RequestParam(defaultValue = "CAR") String profile
    ) {
        return ResponseEntity.ok(geoService.getRoute(fromLat, fromLon, toLat, toLon, profile));
    }

    @GetMapping("/straight-line")
    public ResponseEntity<GeoRouteResponse> getStraightLine(
        @RequestParam double fromLat,
        @RequestParam double fromLon,
        @RequestParam double toLat,
        @RequestParam double toLon
    ) {
        return ResponseEntity.ok(geoService.getStraightLine(fromLat, fromLon, toLat, toLon));
    }
}
