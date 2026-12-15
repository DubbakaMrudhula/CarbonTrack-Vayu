import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import '../../../styles/leaflet-core.css';

const DEFAULT_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const DEFAULT_ATTRIBUTION = 'OpenStreetMap contributors';

function makeMarkerIcon(label, fill) {
  const html = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><circle cx="14" cy="14" r="11" fill="${fill}" stroke="#ffffff" stroke-width="2"/><text x="14" y="18" text-anchor="middle" fill="#ffffff" font-size="12" font-weight="700" font-family="sans-serif">${label}</text></svg>`;
  return L.divIcon({
    className: 'vayu-map-div-icon',
    html,
    iconSize: [28, 28],
    iconAnchor: [14, 14]
  });
}

export default function TripMapView({
  origin = null,
  destination = null,
  points = [],
  attribution = '',
  isStraightLine = false
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const tileUrl = import.meta.env.VITE_TILE_URL || DEFAULT_TILE_URL;
    const attrText = import.meta.env.VITE_TILE_ATTRIBUTION || attribution || DEFAULT_ATTRIBUTION;

    const map = L.map(el, {
      center: [20.5937, 78.9629],
      zoom: 5
    });

    L.tileLayer(tileUrl, {
      attribution: attrText,
      maxZoom: 19
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, [attribution]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPts = [];

    if (origin && Number.isFinite(Number(origin.lat)) && Number.isFinite(Number(origin.lon))) {
      const p = [Number(origin.lat), Number(origin.lon)];
      L.marker(p, { icon: makeMarkerIcon('A', '#14532D') }).addTo(group);
      boundsPts.push(p);
    }

    if (destination && Number.isFinite(Number(destination.lat)) && Number.isFinite(Number(destination.lon))) {
      const p = [Number(destination.lat), Number(destination.lon)];
      L.marker(p, { icon: makeMarkerIcon('B', '#16A34A') }).addTo(group);
      boundsPts.push(p);
    }

    if (Array.isArray(points) && points.length >= 2) {
      const cleanPts = points
        .filter((pt) => Array.isArray(pt) && pt.length >= 2)
        .map((pt) => [Number(pt[0]), Number(pt[1])]);

      if (cleanPts.length >= 2) {
        L.polyline(cleanPts, {
          color: isStraightLine ? '#F2C14E' : '#15803D',
          weight: 4,
          dashArray: isStraightLine ? '8 6' : undefined
        }).addTo(group);
        cleanPts.forEach((pt) => boundsPts.push(pt));
      }
    }

    if (boundsPts.length >= 2) {
      map.fitBounds(boundsPts, { padding: [32, 32] });
    } else if (boundsPts.length === 1) {
      map.setView(boundsPts[0], 11);
    }
  }, [origin, destination, points, isStraightLine]);

  return (
    <div className="fun-surface">
      <div
        ref={containerRef}
        className="fun-map-stage"
        style={{ height: '360px', width: '100%' }}
      />
    </div>
  );
}
