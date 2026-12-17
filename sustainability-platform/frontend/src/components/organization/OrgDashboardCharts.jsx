import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  LabelList,
  Cell,
  LineChart,
  Line
} from 'recharts';
import { formatCO2e, formatNumber } from '../../utils/formatters';
import ChartAxisLegend from '../common/ChartAxisLegend';

const GREEN_PALETTE = ['#15803D', '#2E6B56', '#5D9E7B', '#9BBFA9'];

export default function OrgDashboardCharts({ byCategory = [], trend = [] }) {
  const { t } = useTranslation();

  const categoryData = byCategory.map((item, idx) => ({
    name: t(`habits.categories.${item.category}`, item.category),
    kg: Number(item.kg || 0),
    share: Number(item.share || 0),
    fill: GREEN_PALETTE[idx % GREEN_PALETTE.length],
    label: `${formatCO2e(item.kg || 0)} kg (${formatNumber(item.share || 0, 1)}%)`
  }));

  const trendData = trend.map((pt) => ({
    month: pt.month,
    totalKg: Number(pt.totalKg || 0)
  }));

  return (
    <div className="dashboard-bento-grid" style={{ marginBottom: '24px' }}>
      <section className="studio-panel" aria-labelledby="org-cat-chart-heading">
        <h3 id="org-cat-chart-heading" className="section-title" style={{ marginBottom: '8px' }}>
          {t('org.categoryBreakdownTitle')}
        </h3>

        <table className="sr-only-table">
          <caption>{t('org.categoryBreakdownTitle')}</caption>
          <thead>
            <tr>
              <th>{t('insights.category')}</th>
              <th>{t('common.kgCo2e')}</th>
              <th>%</th>
            </tr>
          </thead>
          <tbody>
            {categoryData.map((row) => (
              <tr key={row.name}>
                <td>{row.name}</td>
                <td>{formatCO2e(row.kg)}</td>
                <td>{formatNumber(row.share, 1)}%</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div style={{ width: '100%', height: 240 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categoryData} accessibilityLayer margin={{ top: 18, right: 20, left: 10, bottom: 8 }}>
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip formatter={(val) => `${formatCO2e(val)} ${t('common.kgCo2e')}`} />
              <Bar dataKey="kg" isAnimationActive={false} radius={[4, 4, 0, 0]}>
                {categoryData.map((entry, idx) => (
                  <Cell key={`cell-${idx}`} fill={entry.fill} />
                ))}
                <LabelList dataKey="share" position="top" formatter={(v) => `${formatNumber(v, 0)}%`} style={{ fontSize: 11 }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <ChartAxisLegend
          xAxis={t('org.catChartXAxis')}
          yAxis={t('org.catChartYAxis')}
          compact
        />
      </section>

      <section className="studio-panel" aria-labelledby="org-trend-chart-heading">
        <h3 id="org-trend-chart-heading" className="section-title" style={{ marginBottom: '8px' }}>
          {t('org.trendChartTitle')}
        </h3>

        <table className="sr-only-table">
          <caption>{t('org.trendChartTitle')}</caption>
          <thead>
            <tr>
              <th>{t('insights.selectMonth')}</th>
              <th>{t('common.kgCo2e')}</th>
            </tr>
          </thead>
          <tbody>
            {trendData.map((row) => (
              <tr key={row.month}>
                <td>{row.month}</td>
                <td>{formatCO2e(row.totalKg)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div style={{ width: '100%', height: 240 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trendData} accessibilityLayer margin={{ top: 18, right: 20, left: 10, bottom: 8 }}>
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip formatter={(val) => `${formatCO2e(val)} ${t('common.kgCo2e')}`} />
              <Line
                type="monotone"
                dataKey="totalKg"
                stroke="#166534"
                strokeWidth={2}
                dot={{ r: 3, fill: '#166534' }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <ChartAxisLegend
          xAxis={t('org.trendChartXAxis')}
          yAxis={t('org.trendChartYAxis')}
          compact
        />
      </section>
    </div>
  );
}

