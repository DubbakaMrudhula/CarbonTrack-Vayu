import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import publicFactorService from '../api/publicFactorService';
import { buildGameRounds, filterEligibleGameFactors } from '../components/game/gameLogic';
import Button from '../components/common/Button';
import Spinner from '../components/common/Spinner';
import Alert from '../components/common/Alert';
import { formatFactor, formatNumber, getLocalizedDisplayName } from '../utils/formatters';
import '../styles/fun.css';

const BEST_SCORE_KEY = 'vayu.game.bestScore';

export default function GamePage() {
  const { t, i18n } = useTranslation();
  const [factors, setFactors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [roundIdx, setRoundIdx] = useState(0);
  const [choice, setChoice] = useState(null);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => {
    try {
      const saved = localStorage.getItem(BEST_SCORE_KEY);
      return saved ? parseInt(saved, 10) || 0 : 0;
    } catch {
      return 0;
    }
  });
  const [gameKey, setGameKey] = useState(0);

  useEffect(() => {
    document.title = `${t('game.pageTitle')} | Vayu`;
    publicFactorService.getPublicFactors()
      .then((list) => setFactors(Array.isArray(list) ? list : []))
      .catch(() => setError(t('game.loadError')))
      .finally(() => setLoading(false));
  }, [t]);

  const eligibleCount = useMemo(() => filterEligibleGameFactors(factors).length, [factors]);
  const rounds = useMemo(() => buildGameRounds(factors, 5), [factors, gameKey]);

  const finished = rounds.length > 0 && roundIdx >= rounds.length;
  const currentRound = !finished && rounds.length > 0 ? rounds[roundIdx] : null;

  function handlePick(side) {
    if (!currentRound || choice !== null) return;
    const picked = currentRound[side];
    const other = side === 'left' ? currentRound.right : currentRound.left;
    const isCorrect = picked.kg >= other.kg;
    const nextScore = isCorrect ? score + 1 : score;
    setChoice(side);
    setScore(nextScore);
    if (nextScore > bestScore) {
      setBestScore(nextScore);
      try {
        localStorage.setItem(BEST_SCORE_KEY, String(nextScore));
      } catch {
        // Ignore storage restrictions
      }
    }
  }

  function handleNext() {
    setChoice(null);
    setRoundIdx((r) => r + 1);
  }

  function handlePlayAgain() {
    setChoice(null);
    setScore(0);
    setRoundIdx(0);
    setGameKey((k) => k + 1);
  }

  if (loading) {
    return (
      <div className="page-container">
        <Spinner label={t('common.loading')} />
      </div>
    );
  }

  if (!error && (eligibleCount < 4 || rounds.length === 0)) {
    return (
      <div className="page-container">
        <Link to="/" className="btn-link">{t('game.backHome')}</Link>
        <div className="empty-state" style={{ marginTop: '16px' }}>
          <p className="empty-state-text">{t('game.unavailable')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="page-header-row">
        <div>
          <span className="hero-eyebrow">{t('game.eyebrow')}</span>
          <h1 className="page-title">{t('game.pageTitle')}</h1>
          <p className="page-sub">{t('game.subtitle')}</p>
        </div>
        <Link to="/" className="btn btn-secondary">
          {t('game.backHome')}
        </Link>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}

      {!error && rounds.length > 0 && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '12px', fontSize: '14px' }}>
            <span>
              {t('game.scoreSummary', { score, total: rounds.length, best: bestScore })}
            </span>
            {!finished && (
              <span>{t('game.roundIndicator', { current: roundIdx + 1, total: rounds.length })}</span>
            )}
          </div>

          {!finished && currentRound ? (
            <div className="fun-surface">
              <p style={{ fontWeight: 700, marginBottom: '14px' }}>{t('game.questionPrompt')}</p>
              <div className="fun-game-grid">
                {['left', 'right'].map((side) => {
                  const opt = currentRound[side];
                  const f = opt.factor;
                  const correctSide = currentRound.left.kg >= currentRound.right.kg ? 'left' : 'right';
                  const resultClass = choice === null
                    ? ''
                    : side === correctSide
                      ? ' is-correct'
                      : side === choice
                        ? ' is-incorrect'
                        : '';
                  const label = t('game.optionLabel', {
                    quantity: opt.quantity,
                    unit: f.unit,
                    name: getLocalizedDisplayName(f, i18n.language)
                  });
                  return (
                    <button
                      key={side}
                      type="button"
                      className={`fun-game-card${resultClass}`}
                      disabled={choice !== null}
                      onClick={() => handlePick(side)}
                      aria-pressed={choice === side}
                    >
                      <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--color-text)', marginBottom: '6px' }}>
                        {label}
                      </div>
                      <div style={{ fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
                        {t('game.fixedQtyHint', { quantity: opt.quantity, unit: f.unit })}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div aria-live="polite" style={{ marginTop: '16px' }}>
                {choice && (
                  <div
                    className={`studio-panel game-result-panel ${
                      choice === (currentRound.left.kg >= currentRound.right.kg ? 'left' : 'right')
                        ? 'is-correct'
                        : 'is-incorrect'
                    }`}
                    style={{ padding: '14px 16px' }}
                  >
                    <div className="game-result-title">
                      {choice === (currentRound.left.kg >= currentRound.right.kg ? 'left' : 'right')
                        ? t('game.answerCorrect')
                        : t('game.answerIncorrect')}
                    </div>
                    <div className="game-result-detail">
                      {currentRound[choice].kg >= currentRound[choice === 'left' ? 'right' : 'left'].kg
                        ? t('game.matchedHigher')
                        : t('game.matchedLower')}
                    </div>
                    {[currentRound.left, currentRound.right].map((opt) => (
                      <div key={opt.factor.activityType} style={{ fontSize: '13.5px', marginBottom: '6px' }}>
                        <strong>
                          {t('game.optionLabel', {
                            quantity: opt.quantity,
                            unit: opt.factor.unit,
                            name: getLocalizedDisplayName(opt.factor, i18n.language)
                          })}
                        </strong>
                        {': '}
                        {formatNumber(opt.kg, 4)} kg CO2e ({opt.quantity} x {formatFactor(opt.factor.factorKgCo2e)} kg CO2e/{opt.factor.unit})
                        {opt.factor.sourceName && (
                          <>
                            {' '}|{' '}
                            {opt.factor.sourceUrl ? (
                              <a href={opt.factor.sourceUrl} target="_blank" rel="noopener noreferrer" className="factor-source-link">
                                {opt.factor.sourceName}
                              </a>
                            ) : (
                              <span>{opt.factor.sourceName}</span>
                            )}
                          </>
                        )}
                      </div>
                    ))}
                    <div style={{ marginTop: '10px' }}>
                      <Button type="button" variant="primary" onClick={handleNext}>
                        {roundIdx + 1 >= rounds.length ? t('game.seeFinalScore') : t('game.nextRound')}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="studio-panel" style={{ padding: '24px' }}>
              <h2 className="section-title" style={{ marginBottom: '8px' }}>
                {t('game.finalHeading', { score, total: rounds.length })}
              </h2>
              <p className="section-note" style={{ marginBottom: '16px' }}>
                {t('game.bestLine', { best: bestScore })}
              </p>
              <Button type="button" variant="primary" onClick={handlePlayAgain}>
                {t('game.playAgain')}
              </Button>
            </div>
          )}

          <p className="form-hint" style={{ marginTop: '14px' }}>
            {t('game.comparisonNote')}
          </p>
        </>
      )}
    </div>
  );
}
