import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import baselineService from '../api/baselineService';
import publicFactorService from '../api/publicFactorService';
import PageHeader from '../components/common/PageHeader';
import InputField from '../components/common/InputField';
import SelectField from '../components/common/SelectField';
import Button from '../components/common/Button';
import Spinner from '../components/common/Spinner';
import Alert from '../components/common/Alert';
import { formatFactor, formatNumber, getLocalizedDisplayName } from '../utils/formatters';

export default function BaselinePage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [factors, setFactors] = useState([]);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [suggestedPct, setSuggestedPct] = useState(10);

  const [form, setForm] = useState({
    commuteActivityType: '',
    commuteDistanceKm: '',
    commuteDaysPerWeek: '',
    mealsPerDay: '',
    mealActivityType: '',
    electricityKwh30Days: '',
    flightsPerYear: '',
    flightDistanceKm: '',
    flightHaul: 'SHORT'
  });

  useEffect(() => {
    document.title = `${t('baseline.pageTitle')} | Vayu`;
    Promise.all([
      baselineService.getBaseline().catch(() => null),
      publicFactorService.getPublicFactors().catch(() => [])
    ])
      .then(([existing, factorList]) => {
        setFactors(Array.isArray(factorList) ? factorList : []);
        if (existing) {
          setResult(existing);
          const ans = existing.answers || {};
          setForm({
            commuteActivityType: ans.commuteActivityType || '',
            commuteDistanceKm: ans.commuteDistanceKm !== undefined && ans.commuteDistanceKm !== null ? String(ans.commuteDistanceKm) : '',
            commuteDaysPerWeek: ans.commuteDaysPerWeek !== undefined && ans.commuteDaysPerWeek !== null ? String(ans.commuteDaysPerWeek) : '',
            mealsPerDay: ans.mealsPerDay !== undefined && ans.mealsPerDay !== null ? String(ans.mealsPerDay) : '',
            mealActivityType: ans.mealActivityType || '',
            electricityKwh30Days: ans.electricityKwh30Days !== undefined && ans.electricityKwh30Days !== null ? String(ans.electricityKwh30Days) : '',
            flightsPerYear: ans.flightsPerYear !== undefined && ans.flightsPerYear !== null ? String(ans.flightsPerYear) : '',
            flightDistanceKm: ans.flightDistanceKm !== undefined && ans.flightDistanceKm !== null ? String(ans.flightDistanceKm) : '',
            flightHaul: ans.flightHaul || 'SHORT'
          });
        }
      })
      .finally(() => setLoading(false));
  }, [t]);

  const transportOptions = factors
    .filter((f) => f.category === 'TRANSPORTATION' && f.unit !== 'km' ? false : f.category === 'TRANSPORTATION')
    .filter((f) => f.unit === 'km')
    .map((f) => ({ value: f.activityType, label: `${getLocalizedDisplayName(f, i18n.language)} (${f.unit})` }));

  const mealOptions = factors
    .filter((f) => f.category === 'FOOD' && f.unit === 'serving')
    .map((f) => ({ value: f.activityType, label: getLocalizedDisplayName(f, i18n.language) }));

  function setField(name) {
    return (e) => setForm((prev) => ({ ...prev, [name]: e.target.value }));
  }

  function validateStep(currentStep) {
    if (currentStep === 1) {
      const any = form.commuteActivityType || form.commuteDistanceKm || form.commuteDaysPerWeek;
      if (!any) return true;
      const dist = Number(form.commuteDistanceKm);
      const days = Number(form.commuteDaysPerWeek);
      if (!form.commuteActivityType || form.commuteDistanceKm === '' || form.commuteDaysPerWeek === ''
        || isNaN(dist) || dist < 0 || dist > 500 || isNaN(days) || days < 0 || days > 7) {
        setError(t('baseline.commuteError'));
        return false;
      }
    } else if (currentStep === 2) {
      const any = form.mealsPerDay || form.mealActivityType;
      if (!any) return true;
      const meals = Number(form.mealsPerDay);
      if (!form.mealActivityType || form.mealsPerDay === '' || isNaN(meals) || meals < 0 || meals > 6) {
        setError(t('baseline.foodError'));
        return false;
      }
    } else if (currentStep === 3) {
      if (form.electricityKwh30Days === '') return true;
      const kwh = Number(form.electricityKwh30Days);
      if (isNaN(kwh) || kwh < 0 || kwh > 5000) {
        setError(t('baseline.electricityError'));
        return false;
      }
    } else if (currentStep === 4) {
      const any = form.flightsPerYear || form.flightDistanceKm;
      if (!any) return true;
      const cnt = Number(form.flightsPerYear);
      const km = Number(form.flightDistanceKm);
      if (form.flightsPerYear === '' || form.flightDistanceKm === '' || isNaN(cnt) || cnt < 0 || cnt > 100 || isNaN(km) || km < 0) {
        setError(t('baseline.flightsError'));
        return false;
      }
    }
    return true;
  }

  function handleNext() {
    setError('');
    if (!validateStep(step)) return;
    setStep((s) => Math.min(4, s + 1));
  }

  function handleSkipStep() {
    setError('');
    if (step === 1) {
      setForm((p) => ({ ...p, commuteActivityType: '', commuteDistanceKm: '', commuteDaysPerWeek: '' }));
    } else if (step === 2) {
      setForm((p) => ({ ...p, mealsPerDay: '', mealActivityType: '' }));
    } else if (step === 3) {
      setForm((p) => ({ ...p, electricityKwh30Days: '' }));
    } else if (step === 4) {
      setForm((p) => ({ ...p, flightsPerYear: '', flightDistanceKm: '' }));
    }
    if (step < 4) {
      setStep((s) => s + 1);
    } else {
      submitQuiz(true);
    }
  }

  async function submitQuiz(skipStep4 = false) {
    setError('');
    if (!skipStep4 && !validateStep(4)) return;

    const hasCommute = Boolean(form.commuteActivityType && form.commuteDistanceKm !== '' && form.commuteDaysPerWeek !== '');
    const hasFood = Boolean(form.mealActivityType && form.mealsPerDay !== '');
    const hasElectricity = form.electricityKwh30Days !== '';
    const hasFlights = !skipStep4 && Boolean(form.flightsPerYear !== '' && form.flightDistanceKm !== '');

    if (!hasCommute && !hasFood && !hasElectricity && !hasFlights) {
      setError(t('baseline.atLeastOneSection'));
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        commuteActivityType: hasCommute ? form.commuteActivityType : null,
        commuteDistanceKm: hasCommute ? Number(form.commuteDistanceKm) : null,
        commuteDaysPerWeek: hasCommute ? Number(form.commuteDaysPerWeek) : null,
        mealsPerDay: hasFood ? Number(form.mealsPerDay) : null,
        mealActivityType: hasFood ? form.mealActivityType : null,
        electricityKwh30Days: hasElectricity ? Number(form.electricityKwh30Days) : null,
        flightsPerYear: hasFlights ? Number(form.flightsPerYear) : null,
        flightDistanceKm: hasFlights ? Number(form.flightDistanceKm) : null,
        flightHaul: hasFlights ? form.flightHaul : null
      };
      const saved = await baselineService.saveBaseline(payload);
      setResult(saved);
    } catch (err) {
      setError(err?.message || t('baseline.saveError'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRemove() {
    setSubmitting(true);
    setError('');
    try {
      await baselineService.deleteBaseline();
      setResult(null);
      setStep(1);
    } catch (err) {
      setError(err?.message || t('baseline.deleteError'));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="page-container">
        <Spinner label={t('common.loading')} />
      </div>
    );
  }

  return (
    <div className="page-container">
      <PageHeader
        eyebrow={t('baseline.eyebrow')}
        title={t('baseline.pageTitle')}
        subtitle={t('baseline.subtitle')}
      />

      {error && <Alert variant="danger">{error}</Alert>}

      {result ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <section className="studio-panel" style={{ padding: '20px' }}>
            <h2 className="section-title" style={{ marginBottom: '6px' }}>
              {t('baseline.estimateHeading', { kg: formatNumber(result.dailyKgEstimate, 2) })}
            </h2>
            <p className="section-note" style={{ marginBottom: '14px' }}>
              {t('baseline.estimateSub')}
            </p>

            {(result.notIncluded || []).length > 0 && (
              <Alert variant="warning">
                {t('baseline.notIncludedNote', { sections: result.notIncluded.join(', ') })}
              </Alert>
            )}

            {(result.breakdown || []).length > 0 && (
              <div className="data-table-container" style={{ marginTop: '12px' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{t('baseline.colSection')}</th>
                      <th>{t('baseline.colActivity')}</th>
                      <th className="col-right">{t('baseline.colDailyKg')}</th>
                      <th>{t('baseline.colSource')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.breakdown.map((b) => (
                      <tr key={b.section}>
                        <td>{b.section}</td>
                        <td>{b.displayName} ({formatFactor(b.factorUsed)} kg CO2e/{b.unit})</td>
                        <td className="col-right td-strong">{formatNumber(b.dailyKg, 4)}</td>
                        <td>
                          {b.sourceUrl ? (
                            <a href={b.sourceUrl} target="_blank" rel="noopener noreferrer" className="factor-source-link">
                              {b.sourceName}{b.sourceYear ? `, ${b.sourceYear}` : ''}
                            </a>
                          ) : (
                            <span>{b.sourceName || t('baseline.sourcePending')}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <h3 style={{ fontSize: '14px', fontWeight: 700, marginTop: '16px', marginBottom: '6px' }}>
              {t('baseline.assumptionsHeading')}
            </h3>
            <ul style={{ paddingLeft: '20px', fontSize: '13.5px', color: 'var(--color-text-muted)' }}>
              {(result.assumptions || []).map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '16px' }}>
              <Button type="button" variant="secondary" onClick={() => { setResult(null); setStep(1); }}>
                {t('baseline.redo')}
              </Button>
              <Button type="button" variant="danger" loading={submitting} onClick={handleRemove}>
                {t('baseline.remove')}
              </Button>
            </div>
          </section>

          <section className="studio-panel" style={{ padding: '20px' }}>
            <h2 className="section-title" style={{ marginBottom: '8px' }}>
              {t('baseline.createGoalTitle')}
            </h2>
            <p className="section-note" style={{ marginBottom: '12px' }}>
              {t('baseline.createGoalSub')}
            </p>
            <div role="radiogroup" aria-label={t('baseline.reductionChoicesAria')} style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', marginBottom: '14px' }}>
              {[5, 10, 15].map((pct) => (
                <label key={pct} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '14px' }}>
                  <input
                    type="radio"
                    name="suggestedPct"
                    value={pct}
                    checked={suggestedPct === pct}
                    onChange={() => setSuggestedPct(pct)}
                  />
                  <span>{pct}%</span>
                </label>
              ))}
            </div>
            <Button
              type="button"
              variant="primary"
              onClick={() => navigate('/goals', { state: { suggestedPct } })}
            >
              {t('baseline.createGoalButton')}
            </Button>
          </section>
        </div>
      ) : (
        <section className="studio-panel" style={{ padding: '20px', maxWidth: '620px' }}>
          <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--color-text-muted)', marginBottom: '10px' }}>
            {t('baseline.stepLabel', { step, total: 4 })}
          </div>

          {step === 1 && (
            <div>
              <h2 className="section-title" style={{ marginBottom: '10px' }}>{t('baseline.step1Title')}</h2>
              <SelectField
                id="quiz-commute-mode"
                label={t('baseline.commuteMode')}
                value={form.commuteActivityType}
                onChange={setField('commuteActivityType')}
                options={transportOptions}
                placeholder={t('baseline.selectMode')}
              />
              <InputField
                id="quiz-commute-km"
                label={t('baseline.commuteDistance')}
                type="number"
                min="0"
                max="500"
                step="any"
                value={form.commuteDistanceKm}
                onChange={setField('commuteDistanceKm')}
              />
              <InputField
                id="quiz-commute-days"
                label={t('baseline.commuteDays')}
                type="number"
                min="0"
                max="7"
                step="1"
                value={form.commuteDaysPerWeek}
                onChange={setField('commuteDaysPerWeek')}
              />
            </div>
          )}

          {step === 2 && (
            <div>
              <h2 className="section-title" style={{ marginBottom: '10px' }}>{t('baseline.step2Title')}</h2>
              {mealOptions.length === 0 ? (
                <p className="section-note">{t('baseline.noVerifiedMeals')}</p>
              ) : (
                <>
                  <SelectField
                    id="quiz-meal-type"
                    label={t('baseline.mealType')}
                    value={form.mealActivityType}
                    onChange={setField('mealActivityType')}
                    options={mealOptions}
                    placeholder={t('baseline.selectMeal')}
                  />
                  <InputField
                    id="quiz-meals-day"
                    label={t('baseline.mealsPerDay')}
                    type="number"
                    min="0"
                    max="6"
                    step="1"
                    value={form.mealsPerDay}
                    onChange={setField('mealsPerDay')}
                  />
                </>
              )}
            </div>
          )}

          {step === 3 && (
            <div>
              <h2 className="section-title" style={{ marginBottom: '10px' }}>{t('baseline.step3Title')}</h2>
              <InputField
                id="quiz-electricity-kwh"
                label={t('baseline.electricityKwh')}
                type="number"
                min="0"
                max="5000"
                step="any"
                value={form.electricityKwh30Days}
                onChange={setField('electricityKwh30Days')}
              />
            </div>
          )}

          {step === 4 && (
            <div>
              <h2 className="section-title" style={{ marginBottom: '10px' }}>{t('baseline.step4Title')}</h2>
              <InputField
                id="quiz-flights-year"
                label={t('baseline.flightsPerYear')}
                type="number"
                min="0"
                max="100"
                step="1"
                value={form.flightsPerYear}
                onChange={setField('flightsPerYear')}
              />
              <InputField
                id="quiz-flight-km"
                label={t('baseline.flightDistance')}
                type="number"
                min="0"
                step="any"
                value={form.flightDistanceKm}
                onChange={setField('flightDistanceKm')}
              />
              <SelectField
                id="quiz-flight-haul"
                label={t('baseline.flightHaul')}
                value={form.flightHaul}
                onChange={setField('flightHaul')}
                options={[
                  { value: 'SHORT', label: t('baseline.shortHaul') },
                  { value: 'LONG', label: t('baseline.longHaul') }
                ]}
              />
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginTop: '18px' }}>
            <div style={{ display: 'flex', gap: '8px' }}>
              {step > 1 && (
                <Button type="button" variant="secondary" onClick={() => { setError(''); setStep((s) => s - 1); }}>
                  {t('baseline.back')}
                </Button>
              )}
              <Button type="button" variant="secondary" onClick={handleSkipStep}>
                {t('baseline.skip')}
              </Button>
            </div>
            {step < 4 ? (
              <Button type="button" variant="primary" onClick={handleNext}>
                {t('baseline.next')}
              </Button>
            ) : (
              <Button type="button" variant="primary" loading={submitting} onClick={() => submitQuiz(false)}>
                {t('baseline.calculate')}
              </Button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
