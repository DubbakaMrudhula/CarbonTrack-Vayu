import React, { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import adminCommunityService from '../../api/adminCommunityService';
import InputField from '../../components/common/InputField';
import SelectField from '../../components/common/SelectField';
import Button from '../../components/common/Button';
import Alert from '../../components/common/Alert';
import Modal from '../../components/common/Modal';
import Spinner from '../../components/common/Spinner';
import StatusLabel from '../../components/common/StatusLabel';
import { formatDate } from '../../utils/formatters';

export default function AdminCommunityPage() {
  const { t } = useTranslation();
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [search, setSearch] = useState('');
  const [optedInFilter, setOptedInFilter] = useState('');
  const [hiddenFilter, setHiddenFilter] = useState('');

  const [hideModalProfile, setHideModalProfile] = useState(null);
  const [hideTargetState, setHideTargetState] = useState(true);
  const [hideReason, setHideReason] = useState('');
  const [hideReasonError, setHideReasonError] = useState('');
  const [hideSubmitting, setHideSubmitting] = useState(false);

  const [resetModalProfile, setResetModalProfile] = useState(null);
  const [resetSubmitting, setResetSubmitting] = useState(false);

  useEffect(() => {
    document.title = `${t('adminCommunity.profilesTitle')} | Vayu Admin`;
  }, [t]);

  const loadProfiles = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page: 0, size: 50 };
      if (search.trim()) params.search = search.trim();
      if (optedInFilter !== '') params.optedIn = optedInFilter === 'true';
      if (hiddenFilter !== '') params.hidden = hiddenFilter === 'true';
      const res = await adminCommunityService.listProfiles(params);
      setProfiles(res?.content || []);
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setLoading(false);
    }
  }, [search, optedInFilter, hiddenFilter, t]);

  useEffect(() => {
    loadProfiles();
  }, [loadProfiles]);

  function openHideModal(profile, shouldHide) {
    setHideModalProfile(profile);
    setHideTargetState(shouldHide);
    setHideReason('');
    setHideReasonError('');
  }

  async function confirmHideChange() {
    if (!hideModalProfile) return;
    if (hideTargetState && !hideReason.trim()) {
      setHideReasonError(t('adminCommunity.reasonRequired'));
      return;
    }
    setHideSubmitting(true);
    setNotice('');
    try {
      await adminCommunityService.setHidden(hideModalProfile.userId, hideTargetState, hideReason.trim());
      setHideModalProfile(null);
      setNotice(t('adminCommunity.actionCompleted'));
      await loadProfiles();
    } catch (err) {
      setHideReasonError(err?.message || t('errors.generic'));
    } finally {
      setHideSubmitting(false);
    }
  }

  async function confirmResetUsername() {
    if (!resetModalProfile) return;
    setResetSubmitting(true);
    setNotice('');
    try {
      const res = await adminCommunityService.resetUsername(resetModalProfile.userId);
      setResetModalProfile(null);
      setNotice(t('adminCommunity.usernameResetDone', { username: res.username }));
      await loadProfiles();
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setResetSubmitting(false);
    }
  }

  return (
    <div className="page-container">
      <div className="page-header-row">
        <div>
          <span className="hero-eyebrow">{t('adminCommunity.eyebrow')}</span>
          <h1 className="page-title">{t('adminCommunity.profilesTitle')}</h1>
          <p className="page-sub">{t('adminCommunity.profilesSubtitle')}</p>
        </div>
      </div>

      <div className="filters-card" style={{ marginBottom: '20px' }}>
        <div className="filters-row">
          <InputField
            id="admin-community-search"
            label={t('adminCommunity.searchUsername')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <SelectField
            id="admin-community-opted-in"
            label={t('adminCommunity.colOptedIn')}
            value={optedInFilter}
            onChange={(e) => setOptedInFilter(e.target.value)}
            options={[
              { value: '', label: t('adminCommunity.allFilter') },
              { value: 'true', label: t('adminCommunity.yes') },
              { value: 'false', label: t('adminCommunity.no') }
            ]}
          />
          <SelectField
            id="admin-community-hidden"
            label={t('adminCommunity.colHidden')}
            value={hiddenFilter}
            onChange={(e) => setHiddenFilter(e.target.value)}
            options={[
              { value: '', label: t('adminCommunity.allFilter') },
              { value: 'true', label: t('adminCommunity.yes') },
              { value: 'false', label: t('adminCommunity.no') }
            ]}
          />
        </div>
      </div>

      {notice && <Alert variant="success">{notice}</Alert>}
      {error && <Alert variant="danger" role="alert">{error}</Alert>}

      {loading ? (
        <Spinner label={t('common.loading')} />
      ) : profiles.length === 0 ? (
        <div className="empty-state">
          <p className="empty-state-text">{t('adminCommunity.noProfiles')}</p>
        </div>
      ) : (
        <div className="data-table-container">
          <table className="data-table" aria-label={t('adminCommunity.profilesTitle')}>
            <thead>
              <tr>
                <th>{t('adminCommunity.colUserId')}</th>
                <th>{t('leaderboard.colUsername')}</th>
                <th>{t('adminCommunity.colOptedIn')}</th>
                <th>{t('adminCommunity.colHidden')}</th>
                <th>{t('adminCommunity.colReason')}</th>
                <th>{t('adminCommunity.colCreated')}</th>
                <th className="col-right">{t('adminCommunity.colActions')}</th>
              </tr>
            </thead>
            <tbody>
              {profiles.map((p) => (
                <tr key={p.userId}>
                  <td>{p.userId}</td>
                  <td><strong>{p.username || t('adminCommunity.notSet')}</strong></td>
                  <td>
                    <StatusLabel
                      status={p.leaderboardOptIn ? t('adminCommunity.yes') : t('adminCommunity.no')}
                      variant={p.leaderboardOptIn ? 'success' : 'neutral'}
                    />
                  </td>
                  <td>
                    <StatusLabel
                      status={p.hiddenByAdmin ? t('adminCommunity.hiddenStatus') : t('adminCommunity.visibleStatus')}
                      variant={p.hiddenByAdmin ? 'danger' : 'info'}
                    />
                  </td>
                  <td>{p.hiddenReason || '-'}</td>
                  <td>{formatDate(p.createdAt)}</td>
                  <td className="col-right">
                    <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      <Button
                        type="button"
                        variant="secondary"
                        className="btn-sm"
                        onClick={() => openHideModal(p, !p.hiddenByAdmin)}
                      >
                        {p.hiddenByAdmin ? t('adminCommunity.unhideBtn') : t('adminCommunity.hideBtn')}
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        className="btn-sm"
                        onClick={() => setResetModalProfile(p)}
                      >
                        {t('adminCommunity.resetUsernameBtn')}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        isOpen={Boolean(hideModalProfile)}
        onClose={() => setHideModalProfile(null)}
        title={hideTargetState ? t('adminCommunity.hideModalTitle') : t('adminCommunity.unhideModalTitle')}
        actions={(
          <>
            <Button type="button" variant={hideTargetState ? 'danger' : 'primary'} loading={hideSubmitting} onClick={confirmHideChange}>
              {hideTargetState ? t('adminCommunity.hideBtn') : t('adminCommunity.unhideBtn')}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setHideModalProfile(null)} disabled={hideSubmitting}>
              {t('common.cancel')}
            </Button>
          </>
        )}
      >
        {hideTargetState ? (
          <InputField
            id="admin-hide-reason"
            label={t('adminCommunity.reasonLabel')}
            value={hideReason}
            onChange={(e) => {
              setHideReason(e.target.value);
              setHideReasonError('');
            }}
            error={hideReasonError}
            maxLength={200}
            required
          />
        ) : (
          <p style={{ margin: 0 }}>{t('adminCommunity.unhideConfirm')}</p>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(resetModalProfile)}
        onClose={() => setResetModalProfile(null)}
        title={t('adminCommunity.resetModalTitle')}
        actions={(
          <>
            <Button type="button" variant="danger" loading={resetSubmitting} onClick={confirmResetUsername}>
              {t('adminCommunity.resetUsernameBtn')}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setResetModalProfile(null)} disabled={resetSubmitting}>
              {t('common.cancel')}
            </Button>
          </>
        )}
      >
        <p style={{ margin: 0 }}>
          {t('adminCommunity.resetConfirm', { username: resetModalProfile?.username || resetModalProfile?.userId })}
        </p>
      </Modal>
    </div>
  );
}
