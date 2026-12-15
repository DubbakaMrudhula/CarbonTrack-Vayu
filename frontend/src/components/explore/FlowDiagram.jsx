import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import analyticsService from '../../api/analyticsService';
import SegmentedControl from '../common/SegmentedControl';
import Spinner from '../common/Spinner';
import Alert from '../common/Alert';
import Button from '../common/Button';
import { computeSankeyLayout, collectConnectedGraph } from '../../utils/sankeyLayout';
import { formatCO2e, formatDate, formatNumber } from '../../utils/formatters';

function toLocalIsoDate(d) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function getPresetDates(preset) {
  const end = new Date();
  const endIso = toLocalIsoDate(end);
  if (preset === '7d') {
    const start = new Date(end);
    start.setDate(start.getDate() - 6);
    return { from: toLocalIsoDate(start), to: endIso };
  }
  if (preset === '90d') {
    const start = new Date(end);
    start.setDate(start.getDate() - 89);
    return { from: toLocalIsoDate(start), to: endIso };
  }
  if (preset === '365d') {
    const start = new Date(end);
    start.setDate(start.getDate() - 364);
    return { from: toLocalIsoDate(start), to: endIso };
  }
  const start = new Date(end);
  start.setDate(start.getDate() - 29);
  return { from: toLocalIsoDate(start), to: endIso };
}

function nodeColors(node) {
  if (!node) return { fill: '#15803D', stroke: '#14532D' };
  if (node.kind === 'TOTAL') return { fill: '#14532D', stroke: '#0F3D21' };
  if (node.kind === 'CATEGORY') {
    switch (node.code) {
      case 'TRANSPORTATION': return { fill: '#15803D', stroke: '#14532D' };
      case 'ELECTRICITY': return { fill: '#166534', stroke: '#14532D' };
      case 'FOOD': return { fill: '#16A34A', stroke: '#15803D' };
      case 'SHOPPING': return { fill: '#22C55E', stroke: '#166534' };
      default: return { fill: '#15803D', stroke: '#14532D' };
    }
  }
  if (node.kind === 'GROUP') return { fill: '#2E8B57', stroke: '#166534' };
  if (node.kind === 'OTHER') return { fill: '#F2C14E', stroke: '#92400E' };
  return { fill: '#16A34A', stroke: '#14532D' };
}

export default function FlowDiagram() {
  const { t, i18n } = useTranslation();
  const todayIso = useMemo(() => toLocalIsoDate(new Date()), []);
  const [rangePreset, setRangePreset] = useState('30d');
  const [customFrom, setCustomFrom] = useState(() => getPresetDates('30d').from);
  const [customTo, setCustomTo] = useState(() => getPresetDates('30d').to);
  const [appliedRange, setAppliedRange] = useState(() => getPresetDates('30d'));

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeNodeId, setActiveNodeId] = useState(null);
  const [tableView, setTableView] = useState(() => {
    try {
      return typeof window !== 'undefined' && window.innerWidth < 700;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(max-width: 699px)');
    const onChange = (e) => {
      if (e.matches) setTableView(true);
    };
    if (mq.matches) setTableView(true);
    if (mq.addEventListener) {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    return undefined;
  }, []);

  const fetchFlow = useCallback(async (from, to) => {
    setLoading(true);
    setError('');
    setActiveNodeId(null);
    try {
      const res = await analyticsService.getFlow(from, to);
      setData(res);
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchFlow(appliedRange.from, appliedRange.to);
  }, [appliedRange.from, appliedRange.to, fetchFlow]);

  function handlePresetChange(next) {
    setRangePreset(next);
    setError('');
    if (next !== 'custom') {
      const resolved = getPresetDates(next);
      setCustomFrom(resolved.from);
      setCustomTo(resolved.to);
      setAppliedRange(resolved);
    }
  }

  function handleApplyCustom(e) {
    e.preventDefault();
    setError('');
    if (!customFrom || !customTo) {
      setError(t('flow.invalidRange'));
      return;
    }
    if (customFrom > customTo || customTo > todayIso) {
      setError(t('flow.invalidRange'));
      return;
    }
    const startMs = new Date(`${customFrom}T00:00:00`).getTime();
    const endMs = new Date(`${customTo}T00:00:00`).getTime();
    const diffDays = Math.round((endMs - startMs) / 86400000) + 1;
    if (diffDays > 366) {
      setError(t('flow.maxDaysError'));
      return;
    }
    setAppliedRange({ from: customFrom, to: customTo });
  }

  const getNodeLabel = useCallback((node) => {
    if (!node) return '';
    if (node.kind === 'TOTAL') return t('flow.totalNode');
    if (node.kind === 'OTHER') return t('flow.otherNode');
    if (node.kind === 'CATEGORY') {
      const catKey = `activity.${String(node.code || '').toLowerCase()}`;
      return t(catKey, node.displayName || node.code);
    }
    if (node.kind === 'TYPE') {
      const lang = (i18n.language || 'en').slice(0, 2).toLowerCase();
      if (lang === 'hi' && node.displayNameHi) return node.displayNameHi;
      if (lang === 'te' && node.displayNameTe) return node.displayNameTe;
      return node.displayName || node.name || node.code;
    }
    return node.displayName || node.name || node.code;
  }, [t, i18n.language]);

  const layout = useMemo(() => {
    if (!data?.available) return null;
    return computeSankeyLayout({
      nodes: data.nodes || [],
      links: data.links || [],
      width: 880,
      height: 460
    });
  }, [data]);

  const connected = useMemo(() => {
    if (!activeNodeId || !data?.links) return null;
    return collectConnectedGraph(activeNodeId, data.links);
  }, [activeNodeId, data]);

  const selectedNode = useMemo(() => {
    if (!activeNodeId || !data?.nodes) return null;
    return data.nodes.find((n) => n.id === activeNodeId) || null;
  }, [activeNodeId, data]);

  const rangeOptions = [
    { value: '7d', label: t('flow.preset7d') },
    { value: '30d', label: t('flow.preset30d') },
    { value: '90d', label: t('flow.preset90d') },
    { value: '365d', label: t('flow.preset365d') },
    { value: 'custom', label: t('flow.presetCustom') }
  ];

  const columnTitles = [
    t('flow.colTotal'),
    t('flow.colCategory'),
    t('flow.colGroup'),
    t('flow.colType')
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'space-between', alignItems: 'center' }}>
        <SegmentedControl
          options={rangeOptions}
          value={rangePreset}
          onChange={handlePresetChange}
          ariaLabel={t('flow.rangeLabel')}
        />

        <Button
          variant="secondary"
          type="button"
          onClick={() => setTableView((prev) => !prev)}
          aria-pressed={tableView}
        >
          {tableView ? t('flow.showDiagram') : t('flow.showTable')}
        </Button>
      </div>

      {rangePreset === 'custom' && (
        <form
          onSubmit={handleApplyCustom}
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '12px',
            alignItems: 'flex-end',
            padding: '12px 14px',
            border: '1px solid var(--color-border)',
            borderRadius: '4px',
            backgroundColor: 'var(--color-surface-subtle)'
          }}
        >
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" htmlFor="flow-from-date">{t('flow.fromDate')}</label>
            <input
              id="flow-from-date"
              type="date"
              className="form-input"
              value={customFrom}
              max={customTo || todayIso}
              onChange={(e) => setCustomFrom(e.target.value)}
            />
          </div>
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" htmlFor="flow-to-date">{t('flow.toDate')}</label>
            <input
              id="flow-to-date"
              type="date"
              className="form-input"
              value={customTo}
              min={customFrom}
              max={todayIso}
              onChange={(e) => setCustomTo(e.target.value)}
            />
          </div>
          <Button type="submit" variant="primary">{t('flow.applyRange')}</Button>
        </form>
      )}

      <div style={{ fontSize: '13px', color: 'var(--color-text-muted)', display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'space-between' }}>
        <span>
          {t('flow.windowSummary', {
            from: formatDate(appliedRange.from),
            to: formatDate(appliedRange.to)
          })}
        </span>
        {data?.available && (
          <strong>
            {t('flow.totalLabel')}: {formatCO2e(data.totalKg)}
          </strong>
        )}
      </div>

      {error && <Alert variant="danger">{error}</Alert>}

      {loading ? (
        <Spinner label={t('common.loading')} />
      ) : !data?.available ? (
        <div
          style={{
            padding: '28px 20px',
            border: '1px solid var(--color-border)',
            borderRadius: '4px',
            textAlign: 'center',
            color: 'var(--color-text-muted)'
          }}
        >
          <p style={{ margin: 0, fontSize: '14px' }}>
            {t(`reasons.${data?.reason || 'NO_ACTIVITY_IN_RANGE'}`, t('flow.noDataInRange'))}
          </p>
        </div>
      ) : (
        <>
          {!tableView && layout && (
            <div className="fun-surface">
              <div className="fun-flow-stage">
                <svg
                  viewBox={`0 0 ${layout.width} ${layout.height}`}
                  width="100%"
                  style={{ minWidth: '680px', height: 'auto', display: 'block' }}
                  role="img"
                  aria-label={t('flow.diagramAria')}
                >
                  <defs>
                    {layout.layoutLinks.map((link) => {
                      const srcNode = layout.layoutNodes.find((n) => n.id === link.source);
                      const tgtNode = layout.layoutNodes.find((n) => n.id === link.target);
                      const c1 = nodeColors(srcNode).fill;
                      const c2 = nodeColors(tgtNode).fill;
                      const gradId = `flow-grad-${link.key.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
                      return (
                        <linearGradient key={gradId} id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor={c1} stopOpacity="0.45" />
                          <stop offset="100%" stopColor={c2} stopOpacity="0.35" />
                        </linearGradient>
                      );
                    })}
                  </defs>

                  {layout.columns.map((col) => (
                    <text
                      key={col.level}
                      x={col.x}
                      y={18}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill="#14532D"
                    >
                      {columnTitles[col.level]}
                    </text>
                  ))}

                  {layout.layoutLinks.map((link) => {
                    const gradId = `flow-grad-${link.key.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
                    const isHighlighted = connected ? connected.linkKeys.has(link.key) : false;
                    const opacity = connected ? (isHighlighted ? 0.92 : 0.16) : 0.65;
                    return (
                      <path
                        key={link.key}
                        className="fun-flow-link"
                        d={link.d}
                        fill={`url(#${gradId})`}
                        opacity={opacity}
                      >
                        <title>{`${formatCO2e(link.kg)}`}</title>
                      </path>
                    );
                  })}

                  {layout.layoutNodes.map((node) => {
                    const colors = nodeColors(node);
                    const isHighlighted = connected ? connected.nodeIds.has(node.id) : true;
                    const label = getNodeLabel(node);
                    const labelOnLeft = node.level >= 2;
                    const textX = labelOnLeft ? node.x - 7 : node.x + node.width + 7;
                    const anchor = labelOnLeft ? 'end' : 'start';

                    return (
                      <g
                        key={node.id}
                        role="button"
                        tabIndex={0}
                        aria-pressed={activeNodeId === node.id}
                        aria-label={`${label}: ${formatCO2e(node.kg)} (${formatNumber(node.share, 1)}%)`}
                        style={{ cursor: 'pointer', opacity: isHighlighted ? 1 : 0.32 }}
                        onClick={() => setActiveNodeId((prev) => (prev === node.id ? null : node.id))}
                        onMouseEnter={() => setActiveNodeId(node.id)}
                        onMouseLeave={() => setActiveNodeId(null)}
                        onFocus={() => setActiveNodeId(node.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setActiveNodeId((prev) => (prev === node.id ? null : node.id));
                          }
                        }}
                      >
                        <rect
                          x={node.x}
                          y={node.y}
                          width={node.width}
                          height={node.height}
                          rx="4"
                          fill={colors.fill}
                          stroke={colors.stroke}
                          strokeWidth={activeNodeId === node.id ? 2 : 1}
                        />
                        {node.height >= 12 && (
                          <text
                            x={textX}
                            y={node.centerY + 4}
                            textAnchor={anchor}
                            fontSize="11.5"
                            fontWeight="600"
                            fill="#142924"
                          >
                            {`${label} (${formatNumber(node.share, 1)}%)`}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
          )}

          {selectedNode && !tableView && (
            <div
              aria-live="polite"
              style={{
                padding: '12px 14px',
                border: '1px solid var(--color-border)',
                borderRadius: '4px',
                backgroundColor: 'var(--color-surface-subtle)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                flexWrap: 'wrap'
              }}
            >
              <div>
                <strong>{getNodeLabel(selectedNode)}</strong>{' '}
                <span>{`(${columnTitles[selectedNode.level] || ''})`}</span>
                <div style={{ fontSize: '13px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                  {formatCO2e(selectedNode.kg)} | {formatNumber(selectedNode.share, 2)}% {t('flow.ofTotal')}
                </div>
              </div>
              <Button variant="secondary" type="button" onClick={() => setActiveNodeId(null)}>
                {t('flow.clearSelection')}
              </Button>
            </div>
          )}

          <div className={tableView ? '' : 'sr-only'}>
            <table className="data-table" style={{ width: '100%' }}>
              <thead>
                <tr>
                  <th>{t('flow.tableLevel')}</th>
                  <th>{t('flow.tableName')}</th>
                  <th style={{ textAlign: 'right' }}>{t('flow.tableKg')}</th>
                  <th style={{ textAlign: 'right' }}>{t('flow.tableShare')}</th>
                </tr>
              </thead>
              <tbody>
                {(data.nodes || []).map((node) => (
                  <tr key={node.id}>
                    <td>{columnTitles[node.level] || ''}</td>
                    <td>{getNodeLabel(node)}</td>
                    <td style={{ textAlign: 'right' }}>{formatCO2e(node.kg)}</td>
                    <td style={{ textAlign: 'right' }}>{formatNumber(node.share, 2)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
