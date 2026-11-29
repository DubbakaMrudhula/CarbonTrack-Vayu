import React, { useEffect, useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import communityService from '../../api/communityService';
import InputField from '../common/InputField';
import Button from '../common/Button';
import Alert from '../common/Alert';
import Modal from '../common/Modal';
import Spinner from '../common/Spinner';
import { UsersIcon } from '../common/VayuIcons';
import { formatDate } from '../../utils/formatters';

export default function CommunitySettingsCard() {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [profile, setProfile] = useState(null);
  const [username, setUsername] = useState('');
  const [optIn, setOptIn] = useState(false);
  const [showBadges, setShowBadges] = useState(true);
  const [showHabits, setShowHabits] = useState(false);

  const [availStatus, setAvailStatus] = useState(null);
  const [checkingAvail, setCheckingAvail] = useState(false);
  const [consentModalOpen, setConsentModalOpen] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);

  const debounceRef = useRef(null);

  useEffect(() => {
    loadProfile();
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  async function loadProfile() {
    setLoading(true);
    setError('');
    try {
      const data = await communityService.getMe();
      setProfile(data);
      setUsername(data.username || '');
      setOptIn(Boolean(data.leaderboardOptIn));
      setShowBadges(data.showBadges !== false);
      setShowHabits(Boolean(data.showHabits));
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setLoading(false);
    }
  }

  function handleUsernameChange(e) {
    const val = e.target.value;
    setUsername(val);
    setAvailStatus(null);
    setSuccess('');

    if (debounceRef.current) clearTimeout(debounceRef.current);
    const trimmed = val.trim();
    if (!trimmed || trimmed === (profile?.username || '')) {
      setCheckingAvail(false);
      return;
    }

    setCheckingAvail(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await communityService.checkUsernameAvailable(trimmed);
        setAvailStatus(res);
      } catch (err) {
        setAvailStatus({ available: false, errorMessage: err?.message });
      } finally {
        setCheckingAvail(false);
      }
    }, 300);
  }

  function handleOptInToggle(nextVal) {
    setSuccess('');
    setError('');
    if (nextVal && !profile?.leaderboardOptIn) {
      setConsentChecked(false);
      setConsentModalOpen(true);
      return;
    }
    setOptIn(nextVal);
    if (!nextVal) {
      setShowHabits(false);
    }
  }

  function confirmConsent() {
    if (!consentChecked) return;
    setConsentModalOpen(false);
    setOptIn(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    const trimmedUsername = username.trim();
    if (optIn && !trimmedUsername) {
      setError(t('community.usernameRequiredForOptIn'));
      return;
    }
    if (trimmedUsername && trimmedUsername !== (profile?.username || '') && availStatus && !availStatus.available) {
      setError(
        availStatus.errorMessage
        || t(`community.usernameReason.${availStatus.reasonCode}`, t('community.usernameUnavailable'))
      );
      return;
    }

    setSaving(true);
    try {
      const updated = await communityService.updateMe({
        username: trimmedUsername || null,
        leaderboardOptIn: optIn,
        showBadges,
        showHabits: optIn ? showHabits : false,
        consentAccepted: optIn ? true : false
      });
      setProfile(updated);
      setUsername(updated.username || '');
      setOptIn(Boolean(updated.leaderboardOptIn));
      setShowBadges(updated.showBadges !== false);
      setShowHabits(Boolean(updated.showHabits));
      setAvailStatus(null);
      setSuccess(t('community.settingsSaved'));
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setSaving(false);
    }
  }

  async function handleStopConsent() {
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const updated = await communityService.updateMe({
        username: username.trim() || profile?.username || null,
        leaderboardOptIn: false,
        showBadges,
        showHabits: false,
        consentAccepted: false
      });
      setProfile(updated);
      setUsername(updated.username || '');
      setOptIn(false);
      setShowHabits(false);
      setAvailStatus(null);
      setSuccess(t('community.consentStopped'));
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="settings-section" aria-labelledby="community-settings-heading">
      <div className="section-heading-with-icon section-heading-compact">
        <span className="section-header-emblem" aria-hidden="true">
          <UsersIcon size={15} />
        </span>
        <h2 id="community-settings-heading" className="section-title">
          {t('community.settingsTitle')}
        </h2>
      </div>

      {loading ? (
        <Spinner label={t('common.loading')} />
      ) : (
        <form onSubmit={handleSave} noValidate>
          {profile?.hiddenByAdmin && (
            <Alert variant="warning" role="status">
              <strong>{t('community.hiddenNoticeTitle')}</strong>{' '}
              {profile.hiddenReason && <span>{profile.hiddenReason}</span>}
            </Alert>
          )}
          {error && <Alert variant="danger">{error}</Alert>}
          {success && <Alert variant="success">{success}</Alert>}

          <InputField
            id="community-username"
            label={t('community.usernameLabel')}
            value={username}
            onChange={handleUsernameChange}
            placeholder={t('community.usernamePlaceholder')}
            hint={t('community.usernameHint')}
            maxLength={20}
          />

          {checkingAvail && (
            <p className="form-hint" style={{ marginTop: '-8px', marginBottom: '10px' }}>
              {t('community.checkingUsername')}
            </p>
          )}
          {availStatus && (
            <p
              className={availStatus.available ? 'form-hint' : 'form-error'}
              style={{ marginTop: '-8px', marginBottom: '10px' }}
              role="status"
            >
              {availStatus.available
                ? t('community.usernameAvailable')
                : availStatus.errorMessage || t(`community.usernameReason.${availStatus.reasonCode}`, t('community.usernameUnavailable'))}
            </p>
          )}

          {profile?.nextUsernameChangeDate && (
            <p className="form-hint" style={{ marginBottom: '12px' }}>
              {t('community.cooldownNotice', { date: formatDate(profile.nextUsernameChangeDate) })}
            </p>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={optIn}
                onChange={(e) => handleOptInToggle(e.target.checked)}
              />
              <span>{t('community.optInLabel')}</span>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={showBadges}
                onChange={(e) => setShowBadges(e.target.checked)}
              />
              <span>{t('community.showBadgesLabel')}</span>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: optIn ? 'pointer' : 'not-allowed', opacity: optIn ? 1 : 0.65 }}>
              <input
                type="checkbox"
                checked={showHabits}
                disabled={!optIn}
                onChange={(e) => setShowHabits(e.target.checked)}
              />
              <span>{t('community.showHabitsLabel')}</span>
            </label>
          </div>

          {optIn && (
            <p className="form-hint" style={{ marginBottom: '12px' }}>
              {t('community.optInActiveNote')}
            </p>
          )}

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <Button type="submit" variant="primary" loading={saving}>
              {t('community.saveSettings')}
            </Button>
            {profile?.leaderboardOptIn && (
              <Button type="button" variant="secondary" loading={saving} onClick={handleStopConsent}>
                {t('community.stopConsentBtn')}
              </Button>
            )}
          </div>
        </form>
      )}

      <Modal
        isOpen={consentModalOpen}
        onClose={() => setConsentModalOpen(false)}
        title={t('community.consentTitle')}
        actions={(
          <>
            <Button
              type="button"
              variant="primary"
              disabled={!consentChecked}
              onClick={confirmConsent}
            >
              {t('community.consentConfirm')}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setConsentModalOpen(false)}>
              {t('common.cancel')}
            </Button>
          </>
        )}
      >
        <p style={{ marginTop: 0 }}>{t('community.consentIntro')}</p>
        <ul style={{ paddingLeft: '18px', marginBottom: '12px' }}>
          <li>{t('community.consentItem1')}</li>
          <li>{t('community.consentItem2')}</li>
          <li>{t('community.consentItem3')}</li>
        </ul>
        <p style={{ fontSize: '13px', color: 'var(--color-text-muted)' }}>
          {t('community.consentPrivacyNote')}
        </p>
        <label style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', marginTop: '12px', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={consentChecked}
            onChange={(e) => setConsentChecked(e.target.checked)}
          />
          <span>{t('community.consentCheckbox')}</span>
        </label>
      </Modal>
    </section>
  );
}
