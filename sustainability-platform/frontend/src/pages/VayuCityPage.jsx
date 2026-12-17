import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import activityService from '../api/activityService';
import analyticsService from '../api/analyticsService';
import PageHeader from '../components/common/PageHeader';
import Spinner from '../components/common/Spinner';
import Alert from '../components/common/Alert';
import VayuCityScene from '../components/three/VayuCityScene';

export default function VayuCityPage() {
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [cityStats, setCityStats] = useState({
    tramCount: 1,
    solarCount: 1,
    parkCount: 1,
    hazeLevel: 0.15
  });

  useEffect(() => {
    document.title = 'Vayu City (3D) | Vayu';
    let active = true;
    setLoading(true);
    Promise.allSettled([
      activityService.listActivities({ page: 0, size: 100 }),
      analyticsService.getStreak()
    ])
      .then(([actRes, streakRes]) => {
        if (!active) return;
        const pageData = actRes.status === 'fulfilled' ? actRes.value : {};
        const items = Array.isArray(pageData?.content) ? pageData.content : [];
        const streakData = streakRes.status === 'fulfilled' ? streakRes.value : {};

        let transitLogs = 0;
        let solarOrCleanElec = 0;
        let carKg = 0;
        let totalKg = 0;

        items.forEach((item) => {
          const type = String(item.activityType || '').toUpperCase();
          const kg = Number(item.emissionKgCo2e || 0);
          totalKg += kg;
          if (type.includes('METRO') || type.includes('RAIL') || type.includes('TRAIN') || type.includes('BUS') || type.includes('SUBWAY')) {
            transitLogs += 1;
          }
          if (type.includes('SOLAR') || type.includes('RENEWABLE') || item.category === 'ELECTRICITY') {
            solarOrCleanElec += 1;
          }
          if (type.includes('CAR_PETROL') || type.includes('CAR_DIESEL') || type.includes('CAR')) {
            carKg += kg;
          }
        });

        const streak = Math.max(1, Number(streakData?.currentStreak || streakData?.totalActiveDays || 1));
        const tramCount = Math.min(4, Math.max(transitLogs > 0 ? 1 : 0, Math.ceil(transitLogs / 2)));
        const solarCount = Math.min(8, solarOrCleanElec);
        const parkCount = Math.min(6, Math.max(1, Math.ceil(streak / 2)));
        const hazeLevel = totalKg > 0 ? Math.min(0.9, Number((carKg / totalKg).toFixed(2))) : 0.15;

        setCityStats({ tramCount, solarCount, parkCount, hazeLevel });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  return (
    <div className="page-container">
      <PageHeader
        title="Vayu City (3D)"
        description="A miniature 3D city that transforms with your habits: Metro/bus adds trams, electricity/solar adds rooftop panels, streaks add parks, and car-heavy weeks thicken skyline haze."
      />

      <div className="kpi-grid" style={{ marginBottom: '16px' }}>
        <div className="kpi-card">
          <div className="kpi-label">Transit Trams</div>
          <div className="kpi-value">{cityStats.tramCount}</div>
          <div className="kpi-meta">From Metro, rail &amp; bus logs</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Solar Rooftops</div>
          <div className="kpi-value">{cityStats.solarCount}</div>
          <div className="kpi-meta">From clean energy &amp; electricity logs</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">City Parks</div>
          <div className="kpi-value">{cityStats.parkCount}</div>
          <div className="kpi-meta">Added from logging &amp; goal streaks</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Skyline Haze</div>
          <div className="kpi-value">{Math.round(cityStats.hazeLevel * 100)}%</div>
          <div className="kpi-meta">Driven by car-heavy emissions</div>
        </div>
      </div>

      {selected && (
        <Alert variant="info" style={{ marginBottom: '12px' }}>
          <strong>{selected.label}:</strong> {selected.detail}
        </Alert>
      )}

      {loading ? (
        <Spinner label="Building Vayu City..." />
      ) : (
        <VayuCityScene
          tramCount={cityStats.tramCount}
          solarCount={cityStats.solarCount}
          parkCount={cityStats.parkCount}
          hazeLevel={cityStats.hazeLevel}
          onSelectFeature={setSelected}
        />
      )}

      <div style={{ display: 'flex', gap: '10px', marginTop: '16px', flexWrap: 'wrap' }}>
        <Link to="/log-activity" className="btn btn-primary btn-sm">Log Transit / Solar Action</Link>
        <Link to="/eco-world" className="btn btn-secondary btn-sm">Visit 3D Eco-World Island</Link>
      </div>
    </div>
  );
}
