import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageHeader from '../components/common/PageHeader';
import SegmentedControl from '../components/common/SegmentedControl';
import CompareModesTab from '../components/planner/CompareModesTab';
import WhatIfTab from '../components/planner/WhatIfTab';
import TripMapTab from '../components/planner/TripMapTab';
import geoService from '../api/geoService';

function tabFromHash(hash) {
  const clean = String(hash || '').replace(/^#/, '');
  if (clean === 'what-if' || clean === 'whatif') return 'whatif';
  if (clean === 'trip-map') return 'trip-map';
  return 'compare';
}

export default function PlannerPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();

  const [geoConfig, setGeoConfig] = useState({
    enabled: false,
    searchAvailable: false,
    routingAvailable: false,
    attribution: 'OpenStreetMap contributors'
  });
  const [tab, setTab] = useState(() => tabFromHash(location.hash));
  const [comparePrefill, setComparePrefill] = useState(null);
  const [whatIfPrefill, setWhatIfPrefill] = useState(null);

  useEffect(() => {
    document.title = `${t('planner.title')} | Vayu`;
  }, [t]);

  useEffect(() => {
    let active = true;
    geoService.getConfig()
      .then((cfg) => {
        if (active && cfg) {
          setGeoConfig(cfg);
        }
      })
      .catch(() => {
        if (active) {
          setGeoConfig((prev) => ({ ...prev, enabled: false }));
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const tripMapAvailable = Boolean(
    geoConfig?.enabled && (geoConfig?.searchAvailable || geoConfig?.routingAvailable)
  );

  useEffect(() => {
    const hashed = tabFromHash(location.hash);
    if (hashed === 'trip-map' && !tripMapAvailable) {
      setTab('compare');
    } else {
      setTab(hashed);
    }
  }, [location.hash, tripMapAvailable]);

  function handleSelectTab(next) {
    setTab(next);
    const hash = next === 'whatif' ? '#what-if' : next === 'trip-map' ? '#trip-map' : '#compare';
    navigate(hash, { replace: true });
  }

  const tabOptions = [
    { value: 'compare', label: t('planner.compareTab') },
    { value: 'whatif', label: t('planner.whatIfTab') }
  ];
  if (tripMapAvailable) {
    tabOptions.push({ value: 'trip-map', label: t('planner.tripMapTab') });
  }

  return (
    <div className="page-container">
      <PageHeader title={t('planner.title')} description={t('planner.subtitle')}>
        <SegmentedControl
          options={tabOptions}
          value={tab}
          onChange={handleSelectTab}
          ariaLabel={t('planner.title')}
        />
      </PageHeader>

      {tab === 'compare' && <CompareModesTab prefill={comparePrefill} />}
      {tab === 'whatif' && <WhatIfTab prefill={whatIfPrefill} />}
      {tab === 'trip-map' && tripMapAvailable && (
        <TripMapTab
          geoConfig={geoConfig}
          onSwitchToCompare={(payload) => {
            setComparePrefill({ ...payload, nonce: Date.now() });
            handleSelectTab('compare');
          }}
          onSwitchToWhatIf={(payload) => {
            setWhatIfPrefill({ ...payload, nonce: Date.now() });
            handleSelectTab('whatif');
          }}
        />
      )}
    </div>
  );
}
