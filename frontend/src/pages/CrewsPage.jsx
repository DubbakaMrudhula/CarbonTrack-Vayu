import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import crewService from '../api/crewService';
import challengeService from '../api/challengeService';
import PageHeader from '../components/common/PageHeader';
import InputField from '../components/common/InputField';
import SelectField from '../components/common/SelectField';
import Button from '../components/common/Button';
import Alert from '../components/common/Alert';
import Modal from '../components/common/Modal';
import Spinner from '../components/common/Spinner';
import { formatNumber, todayISO } from '../utils/formatters';

export default function CrewsPage() {
  const { t } = useTranslation();
  const [crews, setCrews] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [weekAgg, setWeekAgg] = useState(null);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [createForm, setCreateForm] = useState({ name: '', nickname: '' });
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [joinForm, setJoinForm] = useState({ inviteCode: '', nickname: '', consent: false });
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [challengeTemplateId, setChallengeTemplateId] = useState('');
  const [busy, setBusy] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState('');

  async function loadCrews(preferredId = selectedId) {
    setLoading(true);
    setError('');
    try {
      const [crewList, tplList] = await Promise.all([
        crewService.listMyCrews(),
        challengeService.getAvailable(todayISO()).catch(() => [])
      ]);
      const list = Array.isArray(crewList) ? crewList : [];
      setCrews(list);
      setTemplates(Array.isArray(tplList) ? tplList : []);

      const nextId = preferredId && list.some((c) => c.id === preferredId)
        ? preferredId
        : list[0]?.id || null;
      setSelectedId(nextId);
      if (nextId) {
        await loadCrewDetail(nextId);
      } else {
        setDetail(null);
        setWeekAgg(null);
      }
    } catch (err) {
      setError(err?.message || t('crews.loadError'));
    } finally {
      setLoading(false);
    }
  }

  async function loadCrewDetail(crewId) {
    const [d, w] = await Promise.all([
      crewService.getCrewDetail(crewId),
      crewService.getWeekAggregate(crewId, todayISO())
    ]);
    setDetail(d);
    setWeekAgg(w);
    setChallengeTemplateId(w?.challenge?.templateId ? String(w.challenge.templateId) : '');
  }

  useEffect(() => {
    document.title = `${t('crews.pageTitle')} | Vayu`;
    loadCrews(null);
  }, []);

  async function handleSelectCrew(id) {
    setSelectedId(id);
    setError('');
    setSuccessMsg('');
    try {
      await loadCrewDetail(id);
    } catch (err) {
      setError(err?.message || t('crews.loadError'));
    }
  }

  async function handleCreateCrew(e) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setBusy(true);
    try {
      const created = await crewService.createCrew({
        name: createForm.name.trim(),
        nickname: createForm.nickname.trim()
      });
      setCreateForm({ name: '', nickname: '' });
      setSuccessMsg(t('crews.createdMsg'));
      await loadCrews(created.id);
    } catch (err) {
      setError(err?.message || t('crews.createError'));
    } finally {
      setBusy(false);
    }
  }

  async function handleJoinCrew(e) {
    e.preventDefault();
    if (!joinForm.consent) return;
    setError('');
    setSuccessMsg('');
    setBusy(true);
    try {
      const joined = await crewService.joinCrew({
        inviteCode: joinForm.inviteCode.trim(),
        nickname: joinForm.nickname.trim()
      });
      setJoinModalOpen(false);
      setJoinForm({ inviteCode: '', nickname: '', consent: false });
      setSuccessMsg(t('crews.joinedMsg'));
      await loadCrews(joined.id);
    } catch (err) {
      setError(err?.message || t('crews.joinError'));
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleShare(checked) {
    if (!detail) return;
    setBusy(true);
    setError('');
    try {
      await crewService.updateMySettings(detail.id, { shareTotals: checked });
      await loadCrewDetail(detail.id);
    } catch (err) {
      setError(err?.message || t('crews.updateError'));
    } finally {
      setBusy(false);
    }
  }

  async function handleLeaveCrew() {
    if (!detail) return;
    setBusy(true);
    setError('');
    try {
      await crewService.leaveCrew(detail.id);
      setSuccessMsg(t('crews.leftMsg'));
      await loadCrews(null);
    } catch (err) {
      setError(err?.message || t('crews.leaveError'));
    } finally {
      setBusy(false);
    }
  }

  async function handleRegenerateCode() {
    if (!detail) return;
    setBusy(true);
    try {
      const res = await crewService.regenerateCode(detail.id);
      setDetail((prev) => ({ ...prev, inviteCode: res.inviteCode }));
      setSuccessMsg(t('crews.regeneratedMsg'));
    } catch (err) {
      setError(err?.message || t('crews.updateError'));
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveMember(memberId) {
    if (!detail) return;
    setBusy(true);
    try {
      await crewService.removeMember(detail.id, memberId);
      await loadCrewDetail(detail.id);
    } catch (err) {
      setError(err?.message || t('crews.updateError'));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteCrew() {
    if (!detail) return;
    setBusy(true);
    try {
      await crewService.deleteCrew(detail.id);
      setDeleteModalOpen(false);
      setSuccessMsg(t('crews.deletedMsg'));
      await loadCrews(null);
    } catch (err) {
      setError(err?.message || t('crews.deleteError'));
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveChallenge(e) {
    e.preventDefault();
    if (!detail || !challengeTemplateId) return;
    setBusy(true);
    try {
      const updated = await crewService.setCrewChallenge(detail.id, Number(challengeTemplateId));
      setWeekAgg(updated);
      setSuccessMsg(t('crews.challengeSaved'));
    } catch (err) {
      setError(err?.message || t('crews.updateError'));
    } finally {
      setBusy(false);
    }
  }

  async function copyCode() {
    if (!detail?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(detail.inviteCode);
      setCopiedMsg(t('crews.copied'));
      setTimeout(() => setCopiedMsg(''), 2500);
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <div className="page-container">
      <div className="page-header-row">
        <PageHeader
          eyebrow={t('crews.eyebrow')}
          title={t('crews.pageTitle')}
          subtitle={t('crews.subtitle')}
        />
        <Button type="button" variant="primary" onClick={() => setJoinModalOpen(true)}>
          {t('crews.joinButton')}
        </Button>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}
      {successMsg && <Alert variant="success">{successMsg}</Alert>}

      {loading ? (
        <Spinner label={t('common.loading')} />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(240px, 320px) 1fr', gap: '20px', alignItems: 'start' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <section className="studio-panel" style={{ padding: '16px' }}>
              <h2 className="section-title" style={{ marginBottom: '10px' }}>{t('crews.myCrewsHeading')}</h2>
              {crews.length === 0 ? (
                <p className="section-note">{t('crews.noCrews')}</p>
              ) : (
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {crews.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectCrew(c.id)}
                        className={`btn ${selectedId === c.id ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ width: '100%', justifyContent: 'space-between' }}
                      >
                        <span>{c.name}</span>
                        <span>{c.memberCount}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="studio-panel" style={{ padding: '16px' }}>
              <h2 className="section-title" style={{ marginBottom: '10px' }}>{t('crews.createHeading')}</h2>
              <form onSubmit={handleCreateCrew}>
                <InputField
                  id="create-crew-name"
                  label={t('crews.crewNameLabel')}
                  value={createForm.name}
                  onChange={(e) => setCreateForm((p) => ({ ...p, name: e.target.value }))}
                  minLength={3}
                  maxLength={40}
                  required
                />
                <InputField
                  id="create-crew-nick"
                  label={t('crews.nicknameLabel')}
                  value={createForm.nickname}
                  onChange={(e) => setCreateForm((p) => ({ ...p, nickname: e.target.value }))}
                  minLength={2}
                  maxLength={24}
                  required
                />
                <Button type="submit" variant="primary" loading={busy}>
                  {t('crews.createButton')}
                </Button>
              </form>
            </section>
          </div>

          {detail && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <section className="studio-panel" style={{ padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
                  <div>
                    <h2 className="section-title">{detail.name}</h2>
                    <p className="section-note">
                      {t('crews.membersCount', { count: detail.memberCount, max: 20 })}
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        role="switch"
                        checked={detail.myShareTotals}
                        onChange={(e) => handleToggleShare(e.target.checked)}
                        disabled={busy}
                      />
                      <span>{t('crews.shareTotalsSwitch')}</span>
                    </label>
                    <Button type="button" variant="secondary" size="sm" onClick={handleLeaveCrew} disabled={busy}>
                      {t('crews.leaveButton')}
                    </Button>
                  </div>
                </div>

                <h3 style={{ fontSize: '13.5px', fontWeight: 700, marginBottom: '6px' }}>{t('crews.membersHeading')}</h3>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {(detail.members || []).map((m) => (
                    <li key={m.id} style={{ border: '1px solid var(--color-border)', borderRadius: '4px', padding: '4px 10px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span>{m.nickname}{m.isOwner ? ` (${t('crews.ownerTag')})` : ''}</span>
                      {detail.isOwner && !m.isOwner && (
                        <button
                          type="button"
                          className="btn-link btn-link-danger"
                          onClick={() => handleRemoveMember(m.id)}
                          aria-label={`${t('crews.removeMember')} ${m.nickname}`}
                        >
                          {t('crews.removeMember')}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </section>

              {weekAgg && (
                <section className="studio-panel" style={{ padding: '20px' }}>
                  <h3 className="section-title" style={{ marginBottom: '8px' }}>{t('crews.weeklyAggHeading')}</h3>
                  {!weekAgg.available ? (
                    <p className="section-note" role="status">
                      {t('crews.needsMoreMembers', { count: weekAgg.sharingMemberCount })}
                    </p>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px' }}>
                      <div>
                        <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>{t('crews.crewTotalLabel')}</div>
                        <div style={{ fontSize: '20px', fontWeight: 700 }}>{formatNumber(weekAgg.crewTotalKg, 2)} kg CO2e</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>{t('crews.avgPerMemberDay')}</div>
                        <div style={{ fontSize: '20px', fontWeight: 700 }}>{formatNumber(weekAgg.averageKgPerMemberPerDay, 2)} kg/day</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>{t('crews.sharingMembersLabel')}</div>
                        <div style={{ fontSize: '20px', fontWeight: 700 }}>{weekAgg.sharingMemberCount}</div>
                      </div>
                    </div>
                  )}
                </section>
              )}

              <section className="studio-panel" style={{ padding: '20px' }}>
                <h3 className="section-title" style={{ marginBottom: '8px' }}>{t('crews.challengeHeading')}</h3>
                {weekAgg?.challenge ? (
                  <div style={{ marginBottom: '12px' }}>
                    <div style={{ fontWeight: 700, fontSize: '14.5px' }}>
                      {t(`challenges.templates.${weekAgg.challenge.code}.title`, weekAgg.challenge.code)}
                    </div>
                    {weekAgg.available ? (
                      <p style={{ fontSize: '13.5px', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                        {t('crews.challengeCompletedRatio', {
                          completed: weekAgg.challenge.completedCount,
                          total: weekAgg.challenge.sharingMemberCount
                        })}
                      </p>
                    ) : (
                      <p className="section-note" style={{ marginTop: '4px' }}>
                        {t('crews.challengeNeedsMembers')}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="section-note" style={{ marginBottom: '12px' }}>{t('crews.noChallengeSet')}</p>
                )}

                {detail.isOwner && templates.length > 0 && (
                  <form onSubmit={handleSaveChallenge} style={{ display: 'flex', gap: '8px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                    <SelectField
                      id="crew-challenge-select"
                      label={t('crews.pickChallengeLabel')}
                      value={challengeTemplateId}
                      onChange={(e) => setChallengeTemplateId(e.target.value)}
                      options={templates.map((tpl) => ({
                        value: String(tpl.templateId),
                        label: t(`challenges.templates.${tpl.code}.title`, tpl.code)
                      }))}
                      placeholder={t('crews.selectChallengePlaceholder')}
                    />
                    <Button type="submit" variant="secondary" loading={busy} disabled={!challengeTemplateId}>
                      {t('crews.saveChallengeButton')}
                    </Button>
                  </form>
                )}
              </section>

              {detail.isOwner && (
                <section className="studio-panel" style={{ padding: '20px' }}>
                  <h3 className="section-title" style={{ marginBottom: '8px' }}>{t('crews.ownerToolsHeading')}</h3>
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '14px' }}>
                    <span>{t('crews.inviteCodeLabel')}: <code>{detail.inviteCode}</code></span>
                    <Button type="button" variant="secondary" size="sm" onClick={copyCode}>
                      {copiedMsg || t('crews.copyCode')}
                    </Button>
                    <Button type="button" variant="secondary" size="sm" onClick={handleRegenerateCode} disabled={busy}>
                      {t('crews.regenerateCode')}
                    </Button>
                  </div>
                  <Button type="button" variant="danger" size="sm" onClick={() => setDeleteModalOpen(true)}>
                    {t('crews.deleteCrewButton')}
                  </Button>
                </section>
              )}
            </div>
          )}
        </div>
      )}

      <Modal isOpen={joinModalOpen} title={t('crews.joinModalTitle')} onClose={() => setJoinModalOpen(false)}>
        <form onSubmit={handleJoinCrew}>
          <p style={{ fontSize: '13.5px', lineHeight: 1.5, marginBottom: '12px' }}>
            {t('crews.joinConsentBody')}
          </p>
          <InputField
            id="join-crew-code"
            label={t('crews.inviteCodeLabel')}
            value={joinForm.inviteCode}
            onChange={(e) => setJoinForm((p) => ({ ...p, inviteCode: e.target.value.toUpperCase() }))}
            maxLength={8}
            required
          />
          <InputField
            id="join-crew-nick"
            label={t('crews.nicknameLabel')}
            value={joinForm.nickname}
            onChange={(e) => setJoinForm((p) => ({ ...p, nickname: e.target.value }))}
            minLength={2}
            maxLength={24}
            required
          />
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', marginBottom: '14px', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={joinForm.consent}
              onChange={(e) => setJoinForm((p) => ({ ...p, consent: e.target.checked }))}
            />
            <span>{t('crews.joinConsentCheck')}</span>
          </label>
          <div className="modal-actions">
            <Button type="submit" variant="primary" disabled={!joinForm.consent || busy}>
              {t('crews.joinConfirm')}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setJoinModalOpen(false)}>
              {t('voice.cancel')}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={deleteModalOpen} title={t('crews.deleteModalTitle')} onClose={() => setDeleteModalOpen(false)}>
        <p style={{ fontSize: '14px', marginBottom: '16px' }}>{t('crews.deleteModalBody')}</p>
        <div className="modal-actions">
          <Button type="button" variant="danger" loading={busy} onClick={handleDeleteCrew}>
            {t('crews.deleteConfirm')}
          </Button>
          <Button type="button" variant="secondary" onClick={() => setDeleteModalOpen(false)}>
            {t('voice.cancel')}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
