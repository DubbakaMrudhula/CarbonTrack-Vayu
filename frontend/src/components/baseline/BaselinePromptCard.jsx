import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import baselineService from '../../api/baselineService';
import userService from '../../api/userService';
import Button from '../common/Button';

export default function BaselinePromptCard() {
  const { t } = useTranslation();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      baselineService.getBaseline().catch(() => null),
      userService.getPreferences().catch(() => null)
    ]).then(([baseline, prefs]) => {
      if (!active) return;
      if (!baseline && !prefs?.baselinePromptDismissed) {
        setShow(true);
      }
    });
    return () => { active = false; };
  }, []);

  if (!show) return null;

  async function handleDismiss() {
    setBusy(true);
    try {
      await baselineService.dismissPrompt();
      setShow(false);
    } catch {
      setShow(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="studio-panel" style={{ marginTop: '20px', padding: '16px 20px' }} aria-label={t('baseline.promptTitle')}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 className="section-title" style={{ marginBottom: '4px' }}>{t('baseline.promptTitle')}</h2>
          <p style={{ fontSize: '13.5px', color: 'var(--color-text-muted)', margin: 0 }}>
            {t('baseline.promptBody')}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <Link to="/baseline" className="btn btn-primary">
            {t('baseline.startQuiz')}
          </Link>
          <Button type="button" variant="secondary" disabled={busy} onClick={handleDismiss}>
            {t('baseline.dismiss')}
          </Button>
        </div>
      </div>
    </section>
  );
}
