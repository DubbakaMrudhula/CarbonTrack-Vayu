import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '../common/Button';
import Alert from '../common/Alert';
import Modal from '../common/Modal';
import parseSpeech from '../../voice/parseSpeech';
import { getLocalizedDisplayName, todayISO } from '../../utils/formatters';

const CONSENT_KEY = 'vayu.voice';
const LANG_LOCALE_MAP = {
  en: 'en-IN',
  hi: 'hi-IN',
  te: 'te-IN'
};

export default function VoiceLogButton({ factors = [], onPrefill }) {
  const { t, i18n } = useTranslation();
  const [online, setOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine !== false : true));
  const [consentOpen, setConsentOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [unitWarning, setUnitWarning] = useState('');
  const [candidates, setCandidates] = useState([]);
  const [pendingParsed, setPendingParsed] = useState(null);

  const recognitionRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => {
    function handleOnline() {
      setOnline(true);
    }
    function handleOffline() {
      setOnline(false);
    }
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      stopRecognition();
    };
  }, []);

  const SpeechRecognitionCtor =
    typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

  if (!SpeechRecognitionCtor || !online) {
    return null;
  }

  function stopRecognition() {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already stopped
      }
      recognitionRef.current = null;
    }
    setListening(false);
  }

  function applySelection(factor, parsed) {
    setCandidates([]);
    setPendingParsed(null);
    if (parsed?.unitHint && factor.unit && parsed.unitHint !== factor.unit) {
      setUnitWarning(
        t('voice.unitConflict', {
          spokenUnit: parsed.unitHint,
          factorUnit: factor.unit
        })
      );
    } else {
      setUnitWarning('');
    }
    if (onPrefill) {
      onPrefill({
        category: factor.category,
        activityType: factor.activityType,
        quantity: parsed?.quantity || 1,
        logDate: parsed?.logDate || todayISO(),
        unit: factor.unit
      });
    }
  }

  function beginListening() {
    setErrorMessage('');
    setStatusMessage('');
    setUnitWarning('');
    setCandidates([]);
    setPendingParsed(null);

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.lang = LANG_LOCALE_MAP[i18n.language] || 'en-IN';
      recognitionRef.current = recognition;

      setListening(true);
      timerRef.current = setTimeout(() => {
        stopRecognition();
      }, 10000);

      recognition.onresult = (event) => {
        stopRecognition();
        const transcript = event?.results?.[0]?.[0]?.transcript || '';
        const parsed = parseSpeech(transcript, factors, i18n.language, todayISO());
        setStatusMessage(t('voice.heardPrompt', { transcript: parsed.transcript }));

        if (parsed.status === 'MATCHED' && parsed.selected) {
          applySelection(parsed.selected, parsed);
        } else if (parsed.status === 'AMBIGUOUS' && parsed.candidates.length > 0) {
          setCandidates(parsed.candidates);
          setPendingParsed(parsed);
        } else {
          setErrorMessage(t('voice.noMatch'));
        }
      };

      recognition.onerror = (event) => {
        stopRecognition();
        const code = event?.error || 'unknown';
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setErrorMessage(t('voice.errNotAllowed'));
        } else if (code === 'no-speech') {
          setErrorMessage(t('voice.errNoSpeech'));
        } else if (code === 'network') {
          setErrorMessage(t('voice.errNetwork'));
        } else {
          setErrorMessage(t('voice.errGeneric'));
        }
      };

      recognition.onend = () => {
        stopRecognition();
      };

      recognition.start();
    } catch {
      stopRecognition();
      setErrorMessage(t('voice.errGeneric'));
    }
  }

  function handleVoiceClick() {
    let consented = false;
    try {
      consented = localStorage.getItem(CONSENT_KEY) === 'accepted';
    } catch {
      consented = false;
    }
    if (!consented) {
      setConsentOpen(true);
      return;
    }
    beginListening();
  }

  function handleAcceptConsent() {
    try {
      localStorage.setItem(CONSENT_KEY, 'accepted');
    } catch {
      // Storage unavailable
    }
    setConsentOpen(false);
    beginListening();
  }

  return (
    <div style={{ marginBottom: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        {!listening ? (
          <Button type="button" variant="secondary" onClick={handleVoiceClick}>
            {t('voice.buttonLabel')}
          </Button>
        ) : (
          <>
            <span role="status" aria-live="polite" style={{ fontWeight: 600, fontSize: '13.5px', color: 'var(--color-accent)' }}>
              {t('voice.listening')}
            </span>
            <Button type="button" variant="danger" onClick={stopRecognition}>
              {t('voice.stop')}
            </Button>
          </>
        )}
        <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
          {t('voice.offlineHint')}
        </span>
      </div>

      {statusMessage && (
        <p role="status" aria-live="polite" style={{ marginTop: '8px', fontSize: '13.5px', color: 'var(--color-text)' }}>
          {statusMessage}
        </p>
      )}

      {unitWarning && (
        <div style={{ marginTop: '8px' }}>
          <Alert variant="warning">{unitWarning}</Alert>
        </div>
      )}

      {errorMessage && (
        <div style={{ marginTop: '8px' }}>
          <Alert variant="danger">{errorMessage}</Alert>
        </div>
      )}

      {candidates.length > 0 && (
        <div className="studio-panel" style={{ marginTop: '10px', padding: '12px' }}>
          <div style={{ fontSize: '13px', fontWeight: 600, marginBottom: '8px' }}>
            {t('voice.chooseMatch')}
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {candidates.map((cand) => (
              <Button
                key={`${cand.activityType}-${cand.unit}`}
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => applySelection(cand, pendingParsed)}
              >
                {getLocalizedDisplayName(cand, i18n.language)} ({cand.unit})
              </Button>
            ))}
          </div>
        </div>
      )}

      <Modal
        isOpen={consentOpen}
        title={t('voice.consentTitle')}
        onClose={() => setConsentOpen(false)}
      >
        <p style={{ fontSize: '14px', lineHeight: 1.5, marginBottom: '18px' }}>
          {t('voice.consentBody')}
        </p>
        <div className="modal-actions">
          <Button type="button" variant="primary" onClick={handleAcceptConsent}>
            {t('voice.accept')}
          </Button>
          <Button type="button" variant="secondary" onClick={() => setConsentOpen(false)}>
            {t('voice.cancel')}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
