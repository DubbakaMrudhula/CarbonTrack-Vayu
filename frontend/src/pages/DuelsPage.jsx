import React, { useEffect, useState, useCallback } from 'react';
import duelService from '../api/duelService';
import PageHeader from '../components/common/PageHeader';
import InputField from '../components/common/InputField';
import Button from '../components/common/Button';
import Alert from '../components/common/Alert';
import Spinner from '../components/common/Spinner';
import { formatCO2e, formatDate } from '../utils/formatters';

export default function DuelsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [opponentEmail, setOpponentEmail] = useState('');
  const [duelTitle, setDuelTitle] = useState('7-Day Low-Carbon Duel');
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [shieldBusy, setShieldBusy] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await duelService.getOverview();
      setData(res);
    } catch (err) {
      setError(err?.message || 'Failed to load duels.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Carbon Duels & Streak Shields | Vayu';
    loadOverview();
  }, [loadOverview]);

  async function handleCreateDuel(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!opponentEmail.trim()) {
      setError('Please enter your friend or teammate email.');
      return;
    }
    setCreating(true);
    try {
      await duelService.createDuel({
        opponentEmail: opponentEmail.trim(),
        title: duelTitle.trim() || '7-Day Low-Carbon Duel'
      });
      setOpponentEmail('');
      setNotice('7-day duel invitation sent.');
      await loadOverview();
    } catch (err) {
      setError(err?.message || 'Failed to send duel challenge.');
    } finally {
      setCreating(false);
    }
  }

  async function handleRespond(id, accept) {
    setBusyId(id);
    setError('');
    setNotice('');
    try {
      if (accept) {
        await duelService.acceptDuel(id);
        setNotice('Duel accepted! Your 7-day low-carbon challenge is now active.');
      } else {
        await duelService.declineDuel(id);
        setNotice('Duel declined.');
      }
      await loadOverview();
    } catch (err) {
      setError(err?.message || 'Failed to update duel.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleUseShield() {
    setShieldBusy(true);
    setError('');
    setNotice('');
    try {
      await duelService.useShield();
      setNotice('Streak Shield activated to protect your daily streak.');
      await loadOverview();
    } catch (err) {
      setError(err?.message || 'Could not activate Streak Shield.');
    } finally {
      setShieldBusy(false);
    }
  }

  const shield = data?.streakShield || { shieldsAvailable: 0, shieldsUsed: 0 };
  const duels = Array.isArray(data?.duels) ? data.duels : [];

  return (
    <div className="page-container">
      <PageHeader
        title="7-Day Carbon Duels & Streak Shields"
        description="Challenge a friend or teammate to emit less CO2e over 7 days, and protect your streak with shields earned from offset actions."
      />

      {error && <Alert variant="danger">{error}</Alert>}
      {notice && <Alert variant="success">{notice}</Alert>}

      <div className="two-col-sections" style={{ marginBottom: '20px' }}>
        <section className="studio-panel" style={{ padding: '20px' }}>
          <h2 className="section-title" style={{ marginBottom: '10px' }}>Start a 7-Day Duel</h2>
          <form onSubmit={handleCreateDuel} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <InputField
              id="duel-opponent-email"
              label="Friend or Teammate Email"
              type="email"
              value={opponentEmail}
              onChange={(e) => setOpponentEmail(e.target.value)}
              placeholder="teammate@example.com"
              required
            />
            <InputField
              id="duel-title"
              label="Duel Title"
              type="text"
              value={duelTitle}
              onChange={(e) => setDuelTitle(e.target.value)}
              maxLength={120}
            />
            <div>
              <Button type="submit" variant="primary" loading={creating}>
                Send 7-Day Duel Challenge
              </Button>
            </div>
          </form>
        </section>

        <section className="studio-panel" style={{ padding: '20px' }}>
          <h2 className="section-title" style={{ marginBottom: '8px' }}>Streak Protection Shields</h2>
          <p style={{ fontSize: '13px', color: 'var(--color-text-muted)', marginTop: 0 }}>
            Earn Streak Shields automatically whenever you claim a verified tree-planting or offset milestone.
          </p>
          <div style={{ display: 'flex', gap: '18px', margin: '14px 0' }}>
            <div>
              <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>Available Shields</div>
              <strong style={{ fontSize: '26px', color: 'var(--color-green-700)' }}>{shield.shieldsAvailable}</strong>
            </div>
            <div>
              <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>Used</div>
              <strong style={{ fontSize: '26px' }}>{shield.shieldsUsed}</strong>
            </div>
          </div>
          <Button
            type="button"
            variant="secondary"
            loading={shieldBusy}
            disabled={shield.shieldsAvailable <= 0}
            onClick={handleUseShield}
          >
            Activate Streak Shield
          </Button>
        </section>
      </div>

      {loading ? (
        <Spinner label="Loading duels..." />
      ) : duels.length === 0 ? (
        <div className="empty-state">
          <p className="empty-state-text">No duels yet. Challenge a friend or teammate above!</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {duels.map((duel) => {
            const lowerIsChallenger = duel.challengerKg <= duel.opponentKg;
            return (
              <div key={duel.id} className="studio-panel" style={{ padding: '16px 20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                  <div>
                    <strong style={{ fontSize: '16px' }}>{duel.title}</strong>
                    <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                      {formatDate(duel.startDate)} to {formatDate(duel.endDate)}
                      {duel.status === 'ACTIVE' ? ` | ${duel.daysRemaining} day(s) left` : ''}
                    </div>
                  </div>
                  <span style={{ fontSize: '12px', fontWeight: 700, padding: '3px 10px', border: '1px solid var(--color-border-strong)', borderRadius: '999px' }}>
                    {duel.status}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div style={{ padding: '10px 12px', borderRadius: '8px', border: lowerIsChallenger ? '2px solid var(--color-green-700)' : '1px solid var(--color-border)' }}>
                    <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>Challenger</div>
                    <strong>{duel.challengerName}</strong>
                    <div style={{ fontSize: '18px', fontWeight: 800 }}>{formatCO2e(duel.challengerKg)} kg</div>
                  </div>
                  <div style={{ padding: '10px 12px', borderRadius: '8px', border: !lowerIsChallenger ? '2px solid var(--color-green-700)' : '1px solid var(--color-border)' }}>
                    <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>Opponent</div>
                    <strong>{duel.opponentName}</strong>
                    <div style={{ fontSize: '18px', fontWeight: 800 }}>{formatCO2e(duel.opponentKg)} kg</div>
                  </div>
                </div>

                {duel.winnerName && (
                  <div style={{ marginTop: '8px', fontSize: '13px', fontWeight: 700, color: 'var(--color-green-700)' }}>
                    Winner: {duel.winnerName}
                  </div>
                )}

                {duel.incomingForMe && (
                  <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                    <Button type="button" variant="primary" className="btn-sm" loading={busyId === duel.id} onClick={() => handleRespond(duel.id, true)}>
                      Accept Duel
                    </Button>
                    <Button type="button" variant="secondary" className="btn-sm" disabled={busyId === duel.id} onClick={() => handleRespond(duel.id, false)}>
                      Decline
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
