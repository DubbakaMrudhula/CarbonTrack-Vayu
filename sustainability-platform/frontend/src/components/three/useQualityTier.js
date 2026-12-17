import { useState, useEffect, useCallback } from 'react';

const FX_STORAGE_KEY = 'vayu.fx';
const FX_EVENT_NAME = 'vayu:fx-changed';

export function readStoredFxPreference() {
  try {
    const val = window.localStorage.getItem(FX_STORAGE_KEY);
    return val || 'auto';
  } catch {
    return 'auto';
  }
}

export function detectWebGLAvailable() {
  try {
    if (typeof document === 'undefined') return false;
    const canvas = document.createElement('canvas');
    if (!canvas || typeof canvas.getContext !== 'function') return false;
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

export function computeQualityTier({
  fxPreference = 'auto',
  prefersReducedMotion = false,
  webglAvailable = false
} = {}) {
  if (!webglAvailable || prefersReducedMotion || fxPreference === 'off') {
    return 'off';
  }
  if (fxPreference === 'low' || fxPreference === 'medium' || fxPreference === 'high') {
    return fxPreference;
  }
  const mem = typeof navigator !== 'undefined' && navigator.deviceMemory ? navigator.deviceMemory : 8;
  const cores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 8;
  const width = typeof window !== 'undefined' ? window.innerWidth : 1280;

  if (mem <= 2 || cores <= 2) {
    return 'low';
  }
  if (mem <= 4 || cores <= 4 || width < 768) {
    return 'medium';
  }
  return 'high';
}

export default function useQualityTier() {
  const [fxPref, setFxPref] = useState(readStoredFxPreference);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() => {
    try {
      return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch {
      return false;
    }
  });
  const [webglAvailable] = useState(detectWebGLAvailable);

  useEffect(() => {
    const onFxEvent = () => setFxPref(readStoredFxPreference());
    const onStorage = (e) => {
      if (e.key === FX_STORAGE_KEY) {
        setFxPref(readStoredFxPreference());
      }
    };
    window.addEventListener(FX_EVENT_NAME, onFxEvent);
    window.addEventListener('storage', onStorage);

    let mq = null;
    const onMotionChange = (e) => setPrefersReducedMotion(Boolean(e.matches));
    try {
      if (window.matchMedia) {
        mq = window.matchMedia('(prefers-reduced-motion: reduce)');
        if (mq.addEventListener) {
          mq.addEventListener('change', onMotionChange);
        }
      }
    } catch {
      // Ignore in test environments without matchMedia listener support
    }

    return () => {
      window.removeEventListener(FX_EVENT_NAME, onFxEvent);
      window.removeEventListener('storage', onStorage);
      if (mq && mq.removeEventListener) {
        mq.removeEventListener('change', onMotionChange);
      }
    };
  }, []);

  const setFxSetting = useCallback((nextVal) => {
    const safeVal = nextVal === 'off' ? 'off' : 'auto';
    try {
      window.localStorage.setItem(FX_STORAGE_KEY, safeVal);
    } catch {
      // Ignore storage quota errors
    }
    setFxPref(safeVal);
    window.dispatchEvent(new CustomEvent(FX_EVENT_NAME));
  }, []);

  const reducedEffects = fxPref === 'off';
  const tier = computeQualityTier({ fxPreference: fxPref, prefersReducedMotion, webglAvailable });

  return {
    tier,
    reducedEffects,
    prefersReducedMotion,
    webglAvailable,
    setFxSetting
  };
}
