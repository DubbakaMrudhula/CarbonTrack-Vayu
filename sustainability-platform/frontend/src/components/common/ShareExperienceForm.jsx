import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import experienceService from '../../api/experienceService';
import Button from './Button';
import Alert from './Alert';

export default function ShareExperienceForm({ onSubmitted }) {
  const { t } = useTranslation();
  const [headline, setHeadline] = useState('');
  const [story, setStory] = useState('');
  const [rating, setRating] = useState(5);
  const [authorRole, setAuthorRole] = useState('');
  const [impactHighlight, setImpactHighlight] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [myExperiences, setMyExperiences] = useState([]);

  useEffect(() => {
    let active = true;
    experienceService.getMyExperiences()
      .then((list) => {
        if (active && Array.isArray(list)) {
          setMyExperiences(list);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!headline.trim() || !story.trim()) {
      setError(t('Please add both a short headline and your experience story.'));
      return;
    }
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const created = await experienceService.submitExperience({
        headline: headline.trim(),
        story: story.trim(),
        rating,
        authorRole: authorRole.trim() || undefined,
        impactHighlight: impactHighlight.trim() || undefined
      });
      setMyExperiences((prev) => [created, ...prev]);
      setHeadline('');
      setStory('');
      setAuthorRole('');
      setImpactHighlight('');
      setRating(5);
      setSuccess(t('Thank you! Your experience was submitted. The best stories are featured on our landing page.'));
      if (typeof onSubmitted === 'function') {
        onSubmitted(created);
      }
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || t('Could not submit your experience.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="experience-submit-wrap">
      {error && <Alert type="error" message={error} onClose={() => setError('')} />}
      {success && <Alert type="success" message={success} onClose={() => setSuccess('')} />}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div>
          <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
            {t('Your Rating')}
          </label>
          <div style={{ display: 'flex', gap: '6px' }}>
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                aria-label={`${star} stars`}
                style={{
                  border: '1px solid var(--color-border, #d8d2c9)',
                  background: star <= rating ? '#141414' : '#ffffff',
                  color: star <= rating ? '#ffffff' : '#6b645c',
                  borderRadius: '10px',
                  padding: '6px 12px',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                {star} ★
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="exp-headline" style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
            {t('Headline')} *
          </label>
          <input
            id="exp-headline"
            type="text"
            maxLength={140}
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder={t('e.g. Cut my daily commute emissions by 40% in 30 days')}
            style={{
              width: '100%',
              padding: '10px 12px',
              borderRadius: '10px',
              border: '1px solid var(--color-border, #d8d2c9)',
              fontSize: '14px'
            }}
            required
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
          <div>
            <label htmlFor="exp-role" style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
              {t('How you use Vayu (optional)')}
            </label>
            <input
              id="exp-role"
              type="text"
              maxLength={80}
              value={authorRole}
              onChange={(e) => setAuthorRole(e.target.value)}
              placeholder={t('e.g. Daily Commuter, Student, Org Lead')}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid var(--color-border, #d8d2c9)',
                fontSize: '14px'
              }}
            />
          </div>
          <div>
            <label htmlFor="exp-impact" style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
              {t('Impact highlight (optional)')}
            </label>
            <input
              id="exp-impact"
              type="text"
              maxLength={140}
              value={impactHighlight}
              onChange={(e) => setImpactHighlight(e.target.value)}
              placeholder={t('e.g. Saved 48 kg CO2e this month')}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid var(--color-border, #d8d2c9)',
                fontSize: '14px'
              }}
            />
          </div>
        </div>

        <div>
          <label htmlFor="exp-story" style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
            {t('Your Experience')} *
          </label>
          <textarea
            id="exp-story"
            rows={4}
            maxLength={1200}
            value={story}
            onChange={(e) => setStory(e.target.value)}
            placeholder={t('Tell others how Vayu helped you track, understand, or lower your footprint...')}
            style={{
              width: '100%',
              padding: '10px 12px',
              borderRadius: '10px',
              border: '1px solid var(--color-border, #d8d2c9)',
              fontSize: '14px',
              resize: 'vertical'
            }}
            required
          />
        </div>

        <div>
          <Button type="submit" loading={submitting}>
            {t('Submit Experience')}
          </Button>
        </div>
      </form>

      {myExperiences.length > 0 && (
        <div style={{ marginTop: '20px', borderTop: '1px solid var(--color-border, #e5e0d8)', paddingTop: '14px' }}>
          <div style={{ fontSize: '13px', fontWeight: 600, marginBottom: '10px' }}>
            {t('Your Submitted Experiences')}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {myExperiences.map((exp) => (
              <div
                key={exp.id}
                style={{
                  padding: '10px 12px',
                  borderRadius: '10px',
                  border: '1px solid var(--color-border, #e5e0d8)',
                  backgroundColor: 'var(--color-surface, #faf8f5)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px'
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: '13.5px' }}>{exp.headline}</div>
                  <div style={{ fontSize: '12px', color: 'var(--color-text-muted, #6b645c)' }}>
                    {exp.rating} ★ {exp.impactHighlight ? `| ${exp.impactHighlight}` : ''}
                  </div>
                </div>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    padding: '4px 10px',
                    borderRadius: '999px',
                    background: exp.status === 'FEATURED' ? '#141414' : '#efe6da',
                    color: exp.status === 'FEATURED' ? '#ffffff' : '#141414'
                  }}
                >
                  {exp.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
