import React, { useEffect, useRef, useState } from 'react';
import authService from '../../api/authService';
import useAuth from '../../hooks/useAuth';

let gsiScriptPromise = null;

function loadGoogleIdentityScript() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Sign-In is only available in the browser.'));
  }
  if (window.google?.accounts?.oauth2?.initTokenClient) {
    return Promise.resolve();
  }
  if (gsiScriptPromise) {
    return gsiScriptPromise;
  }

  gsiScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) {
      if (window.google?.accounts?.oauth2?.initTokenClient) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => {
        gsiScriptPromise = null;
        reject(new Error('Failed to load Google Sign-In script.'));
      }, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gsiScriptPromise = null;
      reject(new Error('Failed to load Google Sign-In script. Check your internet connection.'));
    };
    document.head.appendChild(script);
  });

  return gsiScriptPromise;
}

function GoogleMarkIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export default function GoogleContinueButton({
  onSuccess,
  onError,
  disabled = false,
  label = 'Continue with Google',
  accountType = null,
  organizationName = ''
}) {
  const { loginWithGoogle } = useAuth();
  const envClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
  const [clientId, setClientId] = useState(envClientId);
  const [busy, setBusy] = useState(false);
  const callbackStartedRef = useRef(false);
  const cleanupFocusWatcherRef = useRef(null);

  useEffect(() => {
    return () => {
      cleanupFocusWatcherRef.current?.();
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (envClientId) {
      setClientId(envClientId);
      return () => {
        active = false;
      };
    }

    authService
      .getProviders()
      .then((providers) => {
        if (active && providers?.googleEnabled && providers?.googleClientId) {
          setClientId(providers.googleClientId.trim());
        }
      })
      .catch(() => {
        // Silent fallback: clicking the button handles missing configuration gracefully
      });

    return () => {
      active = false;
    };
  }, [envClientId]);

  async function resolveActiveClientId() {
    if (clientId) return clientId;
    try {
      const providers = await authService.getProviders();
      if (providers?.googleEnabled && providers?.googleClientId) {
        const nextId = providers.googleClientId.trim();
        setClientId(nextId);
        return nextId;
      }
    } catch {
      // Handled below
    }
    return '';
  }

  async function handleGoogleClick() {
    if (busy || disabled) return;
    onError?.('');
    setBusy(true);

    try {
      const resolvedClientId = await resolveActiveClientId();
      if (!resolvedClientId) {
        onError?.(
          'Google Sign-In is not configured yet. Add GOOGLE_CLIENT_ID to .env and VITE_GOOGLE_CLIENT_ID to frontend/.env.development.'
        );
        setBusy(false);
        return;
      }

      await loadGoogleIdentityScript();

      const oauth2 = window.google?.accounts?.oauth2;
      if (!oauth2?.initTokenClient) {
        onError?.('Google Sign-In is unavailable in this browser.');
        setBusy(false);
        return;
      }

      callbackStartedRef.current = false;
      cleanupFocusWatcherRef.current?.();

      const clearFocusWatcher = () => {
        window.removeEventListener('focus', handleWindowFocus);
        if (focusTimer) {
          clearTimeout(focusTimer);
          focusTimer = null;
        }
        cleanupFocusWatcherRef.current = null;
      };

      let focusTimer = null;
      function handleWindowFocus() {
        if (focusTimer) clearTimeout(focusTimer);
        focusTimer = setTimeout(() => {
          if (!callbackStartedRef.current) {
            setBusy(false);
          }
          clearFocusWatcher();
        }, 1500);
      }

      window.addEventListener('focus', handleWindowFocus);
      cleanupFocusWatcherRef.current = clearFocusWatcher;

      const tokenClient = oauth2.initTokenClient({
        client_id: resolvedClientId,
        scope: 'openid email profile',
        callback: async (tokenResponse) => {
          callbackStartedRef.current = true;
          clearFocusWatcher();
          if (!tokenResponse?.access_token) {
            setBusy(false);
            onError?.(tokenResponse?.error_description || 'Google Sign-In did not return a token.');
            return;
          }
          try {
            const payload = {
              accessToken: tokenResponse.access_token,
              acceptedTerms: true
            };
            if (accountType) payload.accountType = accountType;
            if (organizationName) payload.organizationName = organizationName;
            const data = await loginWithGoogle(payload);
            onSuccess?.(data);
          } catch (err) {
            onError?.(err?.message || 'Google Sign-In failed. Please try again.');
          } finally {
            setBusy(false);
          }
        },
        error_callback: (err) => {
          callbackStartedRef.current = true;
          clearFocusWatcher();
          setBusy(false);
          if (err?.type === 'popup_closed') {
            return;
          }
          onError?.('Could not open Google Sign-In popup. Please allow popups and try again.');
        }
      });

      tokenClient.requestAccessToken({ prompt: 'select_account' });
    } catch (err) {
      cleanupFocusWatcherRef.current?.();
      setBusy(false);
      onError?.(err?.message || 'Unable to start Google Sign-In.');
    }
  }

  return (
    <button
      type="button"
      className="google-auth-btn"
      onClick={handleGoogleClick}
      disabled={disabled || busy}
      aria-busy={busy}
    >
      <GoogleMarkIcon />
      <span>{busy ? 'Connecting to Google...' : label}</span>
    </button>
  );
}
