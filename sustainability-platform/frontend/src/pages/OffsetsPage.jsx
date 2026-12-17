import React, { useEffect, useState, useCallback } from 'react';
import offsetService from '../api/offsetService';
import PageHeader from '../components/common/PageHeader';
import Button from '../components/common/Button';
import Alert from '../components/common/Alert';
import Spinner from '../components/common/Spinner';
import { formatDate, formatNumber } from '../utils/formatters';

function downloadImpactCertificate(pledge) {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 840;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const grad = ctx.createLinearGradient(0, 0, 1200, 840);
  grad.addColorStop(0, '#04231a');
  grad.addColorStop(1, '#14532d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1200, 840);

  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = 8;
  ctx.strokeRect(36, 36, 1128, 768);

  ctx.fillStyle = '#4ade80';
  ctx.font = '700 28px system-ui, sans-serif';
  ctx.fillText('VAYU VERIFIED IMPACT CERTIFICATE', 90, 120);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 54px system-ui, sans-serif';
  ctx.fillText(pledge.title || 'Tree-Planting Milestone', 90, 220);

  ctx.fillStyle = '#bbf7d0';
  ctx.font = '600 28px system-ui, sans-serif';
  ctx.fillText(`Awarded to: ${pledge.recipientName || 'Vayu Member'}`, 90, 320);
  ctx.fillText(`Trees Planted: ${pledge.treesPlanted} verified sapling(s)`, 90, 385);
  ctx.fillText(`Carbon Milestone: ${Math.round(pledge.co2eSavedKg)} kg CO2e saved`, 90, 450);

  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.fillRect(90, 530, 1020, 120);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 32px monospace';
  ctx.fillText(`Certificate ID: ${pledge.certificateCode}`, 124, 602);

  ctx.fillStyle = '#dcfce7';
  ctx.font = '500 22px system-ui, sans-serif';
  ctx.fillText(`Issued on ${new Date(pledge.claimedAt || Date.now()).toLocaleDateString()}`, 90, 740);

  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `${pledge.certificateCode || 'vayu-impact-certificate'}.png`;
  a.click();
}

export default function OffsetsPage() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [claimingCode, setClaimingCode] = useState(null);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await offsetService.getSummary();
      setSummary(res);
    } catch (err) {
      setError(err?.message || 'Failed to load offset milestones.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Verified Offset & Tree-Planting | Vayu';
    loadSummary();
  }, [loadSummary]);

  async function handleClaim(code) {
    setClaimingCode(code);
    setError('');
    setNotice('');
    try {
      const pledge = await offsetService.claimMilestone(code);
      setNotice(`Claimed "${pledge.title}" (${pledge.treesPlanted} tree(s)) and earned +1 Streak Shield!`);
      await loadSummary();
    } catch (err) {
      setError(err?.message || 'Could not claim milestone.');
    } finally {
      setClaimingCode(null);
    }
  }

  return (
    <div className="page-container">
      <PageHeader
        title="Verified Tree-Planting & Offset Milestones"
        description="Convert your earned sustainability badges and logged tracking days into real-world tree-planting pledges with downloadable certificates."
      />

      {error && <Alert variant="danger">{error}</Alert>}
      {notice && <Alert variant="success">{notice}</Alert>}

      {loading ? (
        <Spinner label="Loading impact milestones..." />
      ) : summary && (
        <>
          <div className="kpi-grid" style={{ marginBottom: '20px' }}>
            <div className="kpi-card">
              <div className="kpi-label">Impact Credit Earned</div>
              <div className="kpi-value">{formatNumber(summary.earnedCreditKg, 0)} kg</div>
              <div className="kpi-meta">{summary.earnedBadgesCount} badges + {summary.activityCount} activities</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Verified Trees Planted</div>
              <div className="kpi-value">{summary.totalTreesPlanted}</div>
              <div className="kpi-meta">Grows your 3D Eco-World forest</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Total Offset Milestones</div>
              <div className="kpi-value">{formatNumber(summary.totalCo2eOffsetKg, 0)} kg</div>
              <div className="kpi-meta">{summary.claimedPledges?.length || 0} certificates issued</div>
            </div>
          </div>

          <section className="studio-panel" style={{ padding: '20px', marginBottom: '20px' }}>
            <h2 className="section-title" style={{ marginBottom: '12px' }}>Tree-Planting Milestones</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
              {(summary.milestones || []).map((m) => (
                <div key={m.code} style={{ border: '1px solid var(--color-border)', borderRadius: '10px', padding: '14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <strong>{m.title}</strong>
                    <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-green-700)' }}>
                      {m.treesPlanted} tree(s)
                    </span>
                  </div>
                  <p style={{ fontSize: '12.5px', color: 'var(--color-text-muted)', margin: '0 0 10px 0' }}>
                    {m.description}
                  </p>
                  <div style={{ fontSize: '12px', marginBottom: '10px' }}>
                    Requires: <strong>{formatNumber(m.requiredCreditKg, 0)} kg credit</strong>
                  </div>
                  {m.claimed ? (
                    <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-green-700)' }}>Claimed</span>
                  ) : (
                    <Button
                      type="button"
                      variant="primary"
                      className="btn-sm"
                      disabled={!m.unlocked || Boolean(claimingCode)}
                      loading={claimingCode === m.code}
                      onClick={() => handleClaim(m.code)}
                    >
                      {m.unlocked ? 'Claim & Plant Tree(s)' : 'Locked'}
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="studio-panel" style={{ padding: '20px' }}>
            <h2 className="section-title" style={{ marginBottom: '12px' }}>Your Impact Certificates</h2>
            {(!summary.claimedPledges || summary.claimedPledges.length === 0) ? (
              <p style={{ margin: 0, color: 'var(--color-text-muted)', fontSize: '13.5px' }}>
                Claim a milestone above to generate your first downloadable tree-planting certificate.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {summary.claimedPledges.map((pledge) => (
                  <div
                    key={pledge.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '10px',
                      padding: '12px 14px',
                      border: '1px solid var(--color-border)',
                      borderRadius: '8px'
                    }}
                  >
                    <div>
                      <strong>{pledge.title}</strong> ({pledge.treesPlanted} tree(s))
                      <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                        Certificate: {pledge.certificateCode} | Issued: {formatDate(pledge.claimedAt)}
                      </div>
                    </div>
                    <Button type="button" variant="secondary" className="btn-sm" onClick={() => downloadImpactCertificate(pledge)}>
                      Download Certificate (PNG)
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
