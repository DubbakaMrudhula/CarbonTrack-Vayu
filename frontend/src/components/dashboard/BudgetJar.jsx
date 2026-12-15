import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import exploreService from '../../api/exploreService';
import { formatNumber, todayISO } from '../../utils/formatters';
import '../../styles/fun.css';

export default function BudgetJar({ refreshKey = 0 }) {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadBudget() {
      try {
        const res = await exploreService.getBudgetToday(todayISO());
        if (active) {
          setData(res);
          setLoaded(true);
        }
      } catch {
        if (active) setLoaded(true);
      }
    }
    loadBudget();

    function handleLogged() {
      loadBudget();
    }
    window.addEventListener('vayu:activity-logged', handleLogged);
    return () => {
      active = false;
      window.removeEventListener('vayu:activity-logged', handleLogged);
    };
  }, [refreshKey]);

  if (!loaded || !data) {
    return null;
  }

  if (!data.available) {
    return (
      <section className="studio-panel" style={{ marginTop: '20px', padding: '18px 20px' }} aria-label={t('budget.title')}>
        <h2 className="section-title" style={{ marginBottom: '6px' }}>{t('budget.title')}</h2>
        <p style={{ fontSize: '13.5px', color: 'var(--color-text-muted)', marginBottom: '10px' }}>
          {t('budget.noGoal')}
        </p>
        <Link to="/goals" className="btn btn-secondary">
          {t('budget.setGoalLink')}
        </Link>
      </section>
    );
  }

  const target = Number(data.targetDailyKg) || 0;
  const todayKg = Number(data.todayKg) || 0;
  const remaining = Number(data.remainingKg) || 0;
  const over = Number(data.overKg) || 0;
  const ratio = target > 0 ? Math.min(1, Math.max(0, todayKg / target)) : 0;
  const isOver = over > 0;
  const fillColor = isOver ? '#D97706' : '#1B7A4A';

  return (
    <section className="studio-panel" style={{ marginTop: '20px', padding: '18px 20px' }} aria-label={t('budget.title')}>
      <h2 className="section-title" style={{ marginBottom: '12px' }}>{t('budget.title')}</h2>
      <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
        <div className="fun-surface" style={{ padding: '12px 16px' }}>
          <svg
            width="84"
            height="112"
            viewBox="0 0 84 112"
            role="img"
            aria-label={
              isOver
                ? t('budget.overText', { over: formatNumber(over, 2) })
                : t('budget.leftText', { left: formatNumber(remaining, 2), target: formatNumber(target, 2) })
            }
          >
            <defs>
              <clipPath id="vayu-jar-clip">
                <rect x="14" y="22" width="56" height="80" rx="8" />
              </clipPath>
            </defs>
            <rect x="26" y="8" width="32" height="10" rx="2" fill="#E3EDE7" stroke="#2E6B56" strokeWidth="2" />
            <rect x="14" y="22" width="56" height="80" rx="8" fill="#FFFFFF" stroke="#2E6B56" strokeWidth="2.5" />
            <g clipPath="url(#vayu-jar-clip)">
              <rect
                x="14"
                y="22"
                width="56"
                height="80"
                fill={fillColor}
                opacity="0.82"
                className="fun-jar-fill"
                style={{
                  transform: `scaleY(${ratio})`,
                  transformOrigin: '42px 102px'
                }}
              />
            </g>
          </svg>
        </div>

        <div style={{ flex: '1 1 220px' }}>
          <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--color-text)', marginBottom: '6px' }}>
            {isOver
              ? t('budget.overText', { over: formatNumber(over, 2) })
              : t('budget.leftText', { left: formatNumber(remaining, 2), target: formatNumber(target, 2) })}
          </div>
          <p style={{ fontSize: '13px', color: 'var(--color-text-muted)', marginBottom: '12px' }}>
            {t('budget.loggedToday', { today: formatNumber(todayKg, 2), target: formatNumber(target, 2) })}
          </p>
          <Link to="/goals" className="btn btn-secondary">
            {t('budget.viewGoalsLink')}
          </Link>
        </div>
      </div>
    </section>
  );
}
