import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageHeader from '../components/common/PageHeader';
import Heatmap from '../components/explore/Heatmap';
import DayReplay from '../components/explore/DayReplay';
import Garden from '../components/explore/Garden';
import FlowDiagram from '../components/explore/FlowDiagram';

const VALID_TABS = ['heatmap', 'day-replay', 'garden', 'flow'];

function tabFromHash(hash) {
  const clean = String(hash || '').replace(/^#/, '');
  return VALID_TABS.includes(clean) ? clean : 'heatmap';
}

export default function ExplorePage() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState(() => tabFromHash(location.hash));

  useEffect(() => {
    document.title = `${t('explore.pageTitle')} | Vayu`;
  }, [t]);

  useEffect(() => {
    setActiveTab(tabFromHash(location.hash));
  }, [location.hash]);

  function selectTab(tab) {
    setActiveTab(tab);
    navigate(`#${tab}`, { replace: true });
  }

  return (
    <div className="page-container">
      <PageHeader
        eyebrow={t('explore.eyebrow')}
        title={t('explore.pageTitle')}
        subtitle={t('explore.subtitle')}
      />

      <div role="tablist" aria-label={t('explore.tabsAria')} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '20px' }}>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'heatmap'}
          className={`btn ${activeTab === 'heatmap' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => selectTab('heatmap')}
        >
          {t('explore.tabHeatmap')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'day-replay'}
          className={`btn ${activeTab === 'day-replay' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => selectTab('day-replay')}
        >
          {t('explore.tabDayReplay')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'garden'}
          className={`btn ${activeTab === 'garden' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => selectTab('garden')}
        >
          {t('explore.tabGarden')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'flow'}
          className={`btn ${activeTab === 'flow' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => selectTab('flow')}
        >
          {t('explore.tabFlow')}
        </button>
      </div>

      <div role="tabpanel" className="studio-panel" style={{ padding: '20px' }}>
        {activeTab === 'heatmap' && <Heatmap />}
        {activeTab === 'day-replay' && <DayReplay />}
        {activeTab === 'garden' && <Garden />}
        {activeTab === 'flow' && <FlowDiagram />}
      </div>
    </div>
  );
}
