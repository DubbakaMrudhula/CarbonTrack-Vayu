import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import useAuth from '../hooks/useAuth';
import wrappedService from '../api/wrappedService';
import PageHeader from '../components/common/PageHeader';
import WrappedStory from '../components/wrapped/WrappedStory';
import Spinner from '../components/common/Spinner';
import Alert from '../components/common/Alert';
import Button from '../components/common/Button';

function currentYearMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export default function WrappedPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const thisMonth = currentYearMonth();
  const thisYear = new Date().getFullYear();

  const [period, setPeriod] = useState('MONTH');
  const [monthValue, setMonthValue] = useState(thisMonth);
  const [yearValue, setYearValue] = useState(String(thisYear));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = `${t('wrapped.pageTitle')} | Vayu`;
  }, [t]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const val = period === 'MONTH' ? monthValue : yearValue;
    wrappedService.getWrapped(period, val)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          setData(null);
          setError(err?.message || t('wrapped.loadError'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [period, monthValue, yearValue, t]);

  const yearOptions = [];
  for (let y = thisYear; y >= thisYear - 5; y--) {
    yearOptions.push(String(y));
  }

  const firstName = (user?.name || '').trim().split(/\s+/)[0] || '';

  return (
    <div className="page-container wrapped-page">
      <div className="wrapped-page-heading">
        <p className="wrapped-eyebrow">{t('wrapped.eyebrow')}</p>
        <PageHeader
          title={t('wrapped.pageTitle')}
          description={t('wrapped.subtitle')}
          className="wrapped-header"
        />
      </div>

      <section className="studio-panel wrapped-controls" aria-label={t('wrapped.periodModeLabel')}>
        <div className="wrapped-period-switch" role="group" aria-label={t('wrapped.periodModeLabel')}>
          <Button
            type="button"
            variant={period === 'MONTH' ? 'primary' : 'secondary'}
            onClick={() => setPeriod('MONTH')}
            aria-pressed={period === 'MONTH'}
            className="wrapped-period-button"
          >
            {t('wrapped.monthOption')}
          </Button>
          <Button
            type="button"
            variant={period === 'YEAR' ? 'primary' : 'secondary'}
            onClick={() => setPeriod('YEAR')}
            aria-pressed={period === 'YEAR'}
            className="wrapped-period-button"
          >
            {t('wrapped.yearOption')}
          </Button>
        </div>

        {period === 'MONTH' ? (
          <div className="wrapped-period-picker">
            <label htmlFor="wrapped-month" className="form-label">
              {t('wrapped.selectMonth')}
            </label>
            <input
              id="wrapped-month"
              type="month"
              className="form-input"
              value={monthValue}
              max={thisMonth}
              min={`${thisYear - 5}-01`}
              onChange={(e) => setMonthValue(e.target.value)}
            />
          </div>
        ) : (
          <div className="wrapped-period-picker">
            <label htmlFor="wrapped-year" className="form-label">
              {t('wrapped.selectYear')}
            </label>
            <select
              id="wrapped-year"
              className="form-input"
              value={yearValue}
              aria-label={t('wrapped.selectYear')}
              onChange={(e) => setYearValue(e.target.value)}
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
        )}
      </section>

      {loading && (
        <div className="wrapped-state wrapped-loading" role="status">
          <Spinner label={t('common.loading')} />
        </div>
      )}
      {error && !loading && (
        <div className="wrapped-state" role="alert">
          <Alert variant="danger">{error}</Alert>
        </div>
      )}

      {!loading && !error && data && !data.available && (
        <div className="empty-state wrapped-empty-state">
          <p className="empty-state-text">{t('wrapped.notEnough')}</p>
          <Link to="/log-activity" className="btn btn-primary">
            {t('wrapped.logActivityLink')}
          </Link>
        </div>
      )}

      {!loading && !error && data && data.available && (
        <WrappedStory data={data} userFirstName={firstName} />
      )}
    </div>
  );
}
