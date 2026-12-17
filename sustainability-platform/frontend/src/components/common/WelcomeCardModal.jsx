import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Modal from './Modal';
import Button from './Button';
import { VayuMark, CheckCircleIcon } from './VayuIcons';

const WELCOME_CARD_STORAGE_KEY = 'vayu.welcomeCard';

export default function WelcomeCardModal() {
  const navigate = useNavigate();
  const [welcomeData, setWelcomeData] = useState(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(WELCOME_CARD_STORAGE_KEY);
      if (raw) {
        setWelcomeData(JSON.parse(raw));
      }
    } catch {
      // Ignore storage errors.
    }
  }, []);

  if (!welcomeData) {
    return null;
  }

  const isOrg = welcomeData.role === 'ORGANIZATION';
  const displayName = welcomeData.name || 'there';

  function dismiss(targetPath) {
    try {
      localStorage.removeItem(WELCOME_CARD_STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }
    setWelcomeData(null);
    if (targetPath) {
      navigate(targetPath);
    }
  }

  const steps = isOrg
    ? [
        'Share your Member Invite Code from Members & Invites',
        'Monitor consenting team carbon trends on your Organization Dashboard',
        'Resolve member support tickets or escalate to Admin anytime'
      ]
    : [
        'Log your first commute, meal, or utility entry (text, voice, or photo)',
        'Set a personal carbon target under Goals to unlock milestone badges',
        'Explore 7-day email digests, monthly CSV exports, and 100 languages'
      ];

  return (
    <Modal
      isOpen={Boolean(welcomeData)}
      onClose={() => dismiss(null)}
      title="Welcome to Vayu"
    >
      <div
        className="fun-surface"
        style={{
          background: 'linear-gradient(135deg, #0D3B2E 0%, #15803D 60%, #0D9488 100%)',
          color: '#FFFFFF',
          borderRadius: '12px',
          padding: '20px',
          marginBottom: '16px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
          <span
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '10px',
              backgroundColor: 'rgba(255,255,255,0.16)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <VayuMark size={20} />
          </span>
          <div>
            <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.9 }}>
              {isOrg ? 'Organization Account Ready' : 'Personal Account Ready'}
            </div>
            <div style={{ fontSize: '19px', fontWeight: 700, lineHeight: 1.2 }}>
              Welcome, {isOrg && welcomeData.organizationName ? welcomeData.organizationName : displayName}!
            </div>
          </div>
        </div>
        <p style={{ margin: 0, fontSize: '13.5px', lineHeight: 1.5, opacity: 0.94 }}>
          {isOrg
            ? 'Your Organization Carbon Hub is live. Invite your team and track collective sustainability progress together.'
            : 'Your personal sustainability workspace is ready. Every small low-carbon choice builds your streak and eco-impact.'}
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '18px' }}>
        {steps.map((step) => (
          <div
            key={step}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
              padding: '8px 10px',
              borderRadius: '8px',
              backgroundColor: 'var(--color-surface-subtle)',
              border: '1px solid var(--color-border)',
              fontSize: '13px'
            }}
          >
            <CheckCircleIcon size={16} />
            <span>{step}</span>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
        <Button
          type="button"
          variant="secondary"
          onClick={() => dismiss(isOrg ? '/org/members' : '/log')}
        >
          {isOrg ? 'Invite Members' : 'Log First Activity'}
        </Button>
        <Button type="button" variant="primary" onClick={() => dismiss(null)}>
          Get Started
        </Button>
      </div>
    </Modal>
  );
}
