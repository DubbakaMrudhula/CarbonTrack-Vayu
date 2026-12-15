import React, { useEffect, useState, useRef } from 'react';
import activityService from '../../api/activityService';
import Button from '../common/Button';
import Alert from '../common/Alert';
import { formatCO2e, todayISO } from '../../utils/formatters';

export default function ImageLogScanner({ onPrefill, onLogged }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [autoLog, setAutoLog] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    return () => {
      if (previewUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  function safeRevoke(url) {
    if (url && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(url);
    }
  }

  function handleFileChange(e) {
    const file = e.target.files?.[0] || null;
    setError('');
    setResult(null);
    if (previewUrl) {
      safeRevoke(previewUrl);
      setPreviewUrl('');
    }
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Image file must be 5 MB or smaller.');
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      setPreviewUrl(URL.createObjectURL(file));
    }
  }

  async function handleAnalyze(overrideAutoLog = autoLog) {
    if (!selectedFile) {
      setError('Select an image file first.');
      return;
    }
    setAnalyzing(true);
    setError('');
    try {
      const data = await activityService.analyzeImage(selectedFile, {
        autoLog: overrideAutoLog,
        logDate: todayISO()
      });
      setResult(data);
      if (data?.matched && onPrefill) {
        onPrefill({
          category: data.category,
          activityType: data.activityType,
          quantity: data.quantity,
          logDate: todayISO(),
          unit: data.unit
        });
      }
      if (data?.logged && onLogged) {
        await onLogged(data);
      }
    } catch (err) {
      setError(err?.message || 'Unable to analyze image with Gemini right now.');
    } finally {
      setAnalyzing(false);
    }
  }

  function handleClear() {
    safeRevoke(previewUrl);
    setPreviewUrl('');
    setSelectedFile(null);
    setResult(null);
    setError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  return (
    <section
      className="studio-panel"
      style={{ padding: '14px 16px', marginBottom: '16px' }}
      aria-label="Gemini image emission scanner"
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
        <div>
          <strong style={{ fontSize: '14px', color: 'var(--color-text)' }}>
            Scan photo with Gemini AI
          </strong>
          <p style={{ margin: '2px 0 0 0', fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
            Upload a picture of a meal, receipt, electricity bill, or trip to match its emission factor and log it.
          </p>
        </div>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}

      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginTop: '8px' }}>
        <label htmlFor="gemini-photo-input" className="sr-only">
          Upload activity photo
        </label>
        <input
          ref={fileInputRef}
          id="gemini-photo-input"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/heic,image/heif"
          onChange={handleFileChange}
          style={{ fontSize: '12.5px', maxWidth: '250px' }}
        />

        <label className="form-checkbox-label" htmlFor="gemini-autolog-toggle" style={{ fontSize: '12.5px', margin: 0 }}>
          <input
            id="gemini-autolog-toggle"
            type="checkbox"
            className="form-checkbox"
            checked={autoLog}
            onChange={(e) => setAutoLog(e.target.checked)}
          />
          <span>Auto-log after analysis</span>
        </label>

        <Button
          type="button"
          variant="primary"
          className="btn-sm"
          loading={analyzing}
          disabled={!selectedFile}
          onClick={() => handleAnalyze(autoLog)}
        >
          {autoLog ? 'Analyze & log photo' : 'Calculate emission factor'}
        </Button>

        {(selectedFile || result) && (
          <Button type="button" variant="secondary" className="btn-sm" onClick={handleClear}>
            Clear
          </Button>
        )}
      </div>

      {previewUrl && (
        <div style={{ marginTop: '10px' }}>
          <img
            src={previewUrl}
            alt="Uploaded activity preview"
            style={{ maxHeight: '110px', maxWidth: '180px', borderRadius: '4px', border: '1px solid var(--color-border)', objectFit: 'cover' }}
          />
        </div>
      )}

      {result && (
        <div
          style={{
            marginTop: '12px',
            padding: '12px 14px',
            backgroundColor: 'var(--color-surface-subtle)',
            border: '1px solid var(--color-border)',
            borderLeft: `3px solid ${result.logged ? 'var(--color-accent)' : 'var(--color-border-strong)'}`,
            borderRadius: '4px',
            fontSize: '13px'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', fontWeight: 700 }}>
            <span>{result.detectedItem}</span>
            <span>Confidence: {result.confidence}</span>
          </div>

          {result.reasoning && (
            <p style={{ margin: '4px 0 8px 0', color: 'var(--color-text-muted)', fontSize: '12.5px' }}>
              {result.reasoning}
            </p>
          )}

          {result.matched ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px' }}>
              <div>
                <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted)' }}>Matched activity</div>
                <strong>{result.displayName} ({result.category})</strong>
              </div>
              <div>
                <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted)' }}>Emission factor</div>
                <strong>{Number(result.factorKgCo2e).toFixed(4)} kg CO2e / {result.unit}</strong>
              </div>
              <div>
                <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted)' }}>Calculated footprint</div>
                <strong>{formatCO2e(result.estimatedEmissionKgCo2e)} kg CO2e ({result.quantity} {result.unit})</strong>
              </div>
              <div>
                <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted)' }}>Factor source</div>
                <strong>{result.sourceName} {result.sourceYear}</strong>
              </div>
            </div>
          ) : (
            <Alert variant="warning">{result.warningMessage || 'No matching emission factor found.'}</Alert>
          )}

          {result.logged && (
            <div style={{ marginTop: '8px', fontWeight: 700, color: 'var(--color-accent)' }}>
              Activity logged automatically to your carbon ledger.
            </div>
          )}
        </div>
      )}
    </section>
  );
}
