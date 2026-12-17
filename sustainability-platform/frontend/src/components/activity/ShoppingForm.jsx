import React, { useState } from 'react';
import ModeSelectorForm from './ModeSelectorForm';
import Button from '../common/Button';
import Alert from '../common/Alert';

export const SHOPPING_HELPER_TEXT =
  'Log spend on goods and services here. Food bought at a restaurant belongs under Food. Fuel and electricity belong under Transportation and Electricity and energy. Do not log the same purchase twice.';

const UPI_APPS = ['Google Pay', 'PhonePe', 'Paytm', 'BHIM UPI', 'Amazon Pay', 'Other UPI'];

function inferShoppingActivityType(text, availableFactors = []) {
  const lower = String(text || '').toLowerCase();
  const candidates = [];
  if (/(zudio|myntra|ajio|bata|nike|adidas|zara|h&m|cloth|apparel|shoe|shirt|dress|fashion)/.test(lower)) {
    candidates.push('SHOPPING_CLOTHING');
  } else if (/(croma|reliance digital|apple|samsung|amazon|flipkart|laptop|phone|tv|appliance|electronic)/.test(lower)) {
    candidates.push('SHOPPING_ELECTRONICS');
  } else if (/(book|crossword|stationery|pen|notebook|paper)/.test(lower)) {
    candidates.push('SHOPPING_BOOKS_STATIONERY');
  } else if (/(clean|detergent|soap|lizol|surf|mop|household)/.test(lower)) {
    candidates.push('SHOPPING_CLEANING_SUPPLIES');
  } else if (/(bag|purse|wallet|belt|luggage|accessor)/.test(lower)) {
    candidates.push('SHOPPING_ACCESSORIES_BAGS');
  } else if (/(curtain|linen|bedsheet|towel|textile)/.test(lower)) {
    candidates.push('SHOPPING_HOME_TEXTILES');
  } else if (/(second|used|thrift|olx|quikr|refurb)/.test(lower)) {
    candidates.push('SHOPPING_SECOND_HAND');
  }

  for (const code of candidates) {
    const match = availableFactors.find((f) => f.activityType === code && (f.unit === 'INR' || !f.unit));
    if (match) return match.activityType;
  }
  const fallback = availableFactors.find((f) => f.activityType === 'SHOPPING_CLOTHING') || availableFactors[0];
  return fallback?.activityType || '';
}

export function parseUpiText(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return null;

  const amtMatch = text.match(/(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i)
    || text.match(/([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:rs\.?|inr|₹)/i);
  const amount = amtMatch ? Number(amtMatch[1].replace(/,/g, '')) : null;

  const lower = text.toLowerCase();
  let app = 'Google Pay';
  if (lower.includes('phonepe')) app = 'PhonePe';
  else if (lower.includes('paytm')) app = 'Paytm';
  else if (lower.includes('bhim')) app = 'BHIM UPI';
  else if (lower.includes('amazon')) app = 'Amazon Pay';
  else if (!lower.includes('gpay') && !lower.includes('google')) app = 'UPI';

  const refMatch = text.match(/(?:ref(?:\s*no\.?)?|utr|txn(?:\s*id)?)\s*[:#-]?\s*([A-Za-z0-9]{4,24})/i);
  const refId = refMatch ? refMatch[1] : '';

  const merchantMatch = text.match(/(?:to|at|paid)\s+([A-Za-z0-9 &.'-]{2,32}?)(?:\s+(?:via|using|on|ref|utr|upi|for)|$)/i);
  const merchant = merchantMatch ? merchantMatch[1].trim() : '';

  return { amount, app, refId, merchant };
}

export default function ShoppingForm(props) {
  const [upiSms, setUpiSms] = useState('');
  const [upiApp, setUpiApp] = useState('Google Pay');
  const [upiAmount, setUpiAmount] = useState('');
  const [upiRef, setUpiRef] = useState('');
  const [upiNotice, setUpiNotice] = useState('');
  const [upiError, setUpiError] = useState('');
  const [upiPrefill, setUpiPrefill] = useState(null);

  function handleParseAndApply(e) {
    e.preventDefault();
    setUpiError('');
    setUpiNotice('');

    let amount = Number(upiAmount);
    let app = upiApp;
    let ref = upiRef.trim();
    let contextText = `${upiSms} ${ref}`;

    if (upiSms.trim()) {
      const parsed = parseUpiText(upiSms);
      if (parsed?.amount && (!upiAmount || Number.isNaN(amount) || amount <= 0)) {
        amount = parsed.amount;
        setUpiAmount(String(parsed.amount));
      }
      if (parsed?.app) {
        app = parsed.app;
        if (UPI_APPS.includes(parsed.app)) setUpiApp(parsed.app);
      }
      if (parsed?.refId && !ref) {
        ref = parsed.refId;
        setUpiRef(parsed.refId);
      }
      if (parsed?.merchant) {
        contextText = `${parsed.merchant} ${contextText}`;
      }
    }

    if (!amount || Number.isNaN(amount) || amount <= 0) {
      setUpiError('Enter a valid UPI spend amount in INR or paste a UPI SMS containing Rs/INR/₹.');
      return;
    }

    const activityType = inferShoppingActivityType(contextText, props.factors || []);
    const matchedFactor = (props.factors || []).find((f) => f.activityType === activityType);
    const noteParts = [`Paid via UPI (${app})`];
    if (ref) noteParts.push(`Ref ${ref}`);

    setUpiPrefill({
      modeGroup: matchedFactor?.modeGroup || '',
      activityType,
      quantity: String(amount),
      unit: 'INR',
      notes: noteParts.join(' | ')
    });
    setUpiNotice(`Pre-filled ${amount} INR via ${app}. Review the emission estimate below and click Save.`);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <section className="studio-panel" style={{ padding: '16px 18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
          <div>
            <strong style={{ fontSize: '14.5px' }}>UPI Shopping Quick-Fill (INR)</strong>
            <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
              Paste a UPI payment SMS or enter your UPI app &amp; amount to auto-fill your shopping footprint.
            </div>
          </div>
          {upiAmount && Number(upiAmount) > 0 && (
            <a
              href={`upi://pay?am=${encodeURIComponent(upiAmount)}&cu=INR&tn=${encodeURIComponent('Vayu Shopping Log')}`}
              className="btn btn-secondary btn-sm"
            >
              Open UPI App
            </a>
          )}
        </div>

        {upiError && <Alert variant="danger">{upiError}</Alert>}
        {upiNotice && <Alert variant="success">{upiNotice}</Alert>}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px', marginBottom: '10px' }}>
          <div className="form-group" style={{ margin: 0, gridColumn: '1 / -1' }}>
            <label className="form-label" htmlFor="upi-sms-input">Paste UPI SMS / Note (optional)</label>
            <input
              id="upi-sms-input"
              type="text"
              className="form-input"
              value={upiSms}
              onChange={(e) => setUpiSms(e.target.value)}
              placeholder="e.g., Paid Rs 1,499 to Zudio via Google Pay UPI Ref 4123456"
            />
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" htmlFor="upi-app-select">UPI App</label>
            <select
              id="upi-app-select"
              className="form-input"
              value={upiApp}
              onChange={(e) => setUpiApp(e.target.value)}
            >
              {UPI_APPS.map((app) => (
                <option key={app} value={app}>{app}</option>
              ))}
            </select>
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" htmlFor="upi-amount-input">Amount (INR)</label>
            <input
              id="upi-amount-input"
              type="number"
              min="1"
              step="0.01"
              className="form-input"
              value={upiAmount}
              onChange={(e) => setUpiAmount(e.target.value)}
              placeholder="e.g., 1499"
            />
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" htmlFor="upi-ref-input">UPI Ref / Merchant (optional)</label>
            <input
              id="upi-ref-input"
              type="text"
              className="form-input"
              value={upiRef}
              onChange={(e) => setUpiRef(e.target.value)}
              placeholder="e.g., Ref 4123456"
            />
          </div>
        </div>

        <Button type="button" variant="secondary" className="btn-sm" onClick={handleParseAndApply}>
          Apply UPI to Shopping Log
        </Button>
      </section>

      <ModeSelectorForm
        category="SHOPPING"
        categoryHelperText={SHOPPING_HELPER_TEXT}
        {...props}
        initialValues={upiPrefill || props.initialValues}
      />
    </div>
  );
}
