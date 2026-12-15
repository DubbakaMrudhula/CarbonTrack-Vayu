import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

export default function SimpleRouteView({
  origin = null,
  destination = null,
  points = [],
  isStraightLine = false
}) {
  const { t } = useTranslation();

  const projected = useMemo(() => {
    const rawPts = [];
    if (Array.isArray(points) && points.length >= 2) {
      points.forEach((p) => {
        if (Array.isArray(p) && p.length >= 2) {
          rawPts.push([Number(p[0]), Number(p[1])]);
        }
      });
    } else if (origin && destination) {
      rawPts.push([Number(origin.lat), Number(origin.lon)]);
      rawPts.push([Number(destination.lat), Number(destination.lon)]);
    }

    if (rawPts.length === 0) return null;

    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLon = Infinity;
    let maxLon = -Infinity;

    rawPts.forEach(([lat, lon]) => {
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
    });

    const w = 640;
    const h = 320;
    const pad = 44;
    const latSpan = Math.max(0.01, maxLat - minLat);
    const lonSpan = Math.max(0.01, maxLon - minLon);

    const toXY = ([lat, lon]) => {
      const x = pad + ((lon - minLon) / lonSpan) * (w - pad * 2);
      const y = h - pad - ((lat - minLat) / latSpan) * (h - pad * 2);
      return [Number(x.toFixed(1)), Number(y.toFixed(1))];
    };

    const coords = rawPts.map(toXY);
    const startPt = coords[0];
    const endPt = coords[coords.length - 1];
    const pathString = coords.map((p) => `${p[0]},${p[1]}`).join(' ');

    return { w, h, pathString, startPt, endPt };
  }, [origin, destination, points]);

  return (
    <div className="fun-surface">
      <div className="fun-map-stage" style={{ padding: '12px' }}>
        {!projected ? (
          <div
            style={{
              height: '320px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-text-muted)',
              fontSize: '14px',
              textAlign: 'center',
              padding: '20px'
            }}
          >
            {t('tripmap.simpleEmpty')}
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${projected.w} ${projected.h}`}
            width="100%"
            style={{ display: 'block', height: '320px' }}
            role="img"
            aria-label={t('tripmap.simpleMapAria')}
          >
            {[0.25, 0.5, 0.75].map((ratio) => (
              <g key={ratio}>
                <line
                  x1={0}
                  y1={projected.h * ratio}
                  x2={projected.w}
                  y2={projected.h * ratio}
                  stroke="#D8E6DE"
                  strokeDasharray="4 4"
                  strokeWidth="1"
                />
                <line
                  x1={projected.w * ratio}
                  y1={0}
                  x2={projected.w * ratio}
                  y2={projected.h}
                  stroke="#D8E6DE"
                  strokeDasharray="4 4"
                  strokeWidth="1"
                />
              </g>
            ))}

            <polyline
              fill="none"
              stroke={isStraightLine ? '#F2C14E' : '#15803D'}
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={isStraightLine ? '8 6' : undefined}
              points={projected.pathString}
            />

            <g transform={`translate(${projected.startPt[0]}, ${projected.startPt[1]})`}>
              <circle r="11" fill="#14532D" stroke="#FFFFFF" strokeWidth="2" />
              <text y="4" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">A</text>
            </g>

            <g transform={`translate(${projected.endPt[0]}, ${projected.endPt[1]})`}>
              <circle r="11" fill="#16A34A" stroke="#FFFFFF" strokeWidth="2" />
              <text y="4" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">B</text>
            </g>
          </svg>
        )}
      </div>
    </div>
  );
}
