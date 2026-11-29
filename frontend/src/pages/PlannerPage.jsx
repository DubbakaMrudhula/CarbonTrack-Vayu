import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import PageHeader from '../components/common/PageHeader';
import SegmentedControl from '../components/common/SegmentedControl';
import CompareModesTab from '../components/planner/CompareModesTab';
import WhatIfTab from '../components/planner/WhatIfTab';

export default function PlannerPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState('compare');

  useEffect(() => {
    document.title = `${t('planner.title')} | Vayu`;
  }, [t]);

  const tabOptions = [
    { value: 'compare', label: t('planner.compareTab') },
    { value: 'whatif', label: t('planner.whatIfTab') }
  ];

  return (
    <div className="page-container">
      <PageHeader title={t('planner.title')} description={t('planner.subtitle')}>
        <SegmentedControl
          options={tabOptions}
          value={tab}
          onChange={setTab}
          ariaLabel={t('planner.title')}
        />
      </PageHeader>

      {tab === 'compare' ? <CompareModesTab /> : <WhatIfTab />}
    </div>
  );
}
