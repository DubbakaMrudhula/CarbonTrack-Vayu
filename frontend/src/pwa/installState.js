let deferredPrompt = null;
const subscribers = new Set();

export function isInstalledStandalone() {
  if (typeof window === 'undefined') return false;
  const standaloneQuery =
    typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches;
  return Boolean(standaloneQuery || window.navigator?.standalone === true);
}

export function getInstallSnapshot() {
  return {
    canPrompt: Boolean(deferredPrompt),
    isStandalone: isInstalledStandalone()
  };
}

function notifySubscribers() {
  const snapshot = getInstallSnapshot();
  subscribers.forEach((cb) => cb(snapshot));
}

if (typeof window !== 'undefined' && !window.__vayuInstallListenersAttached) {
  window.__vayuInstallListenersAttached = true;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    notifySubscribers();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    notifySubscribers();
  });
}

export function subscribeInstallState(cb) {
  subscribers.add(cb);
  cb(getInstallSnapshot());
  return () => {
    subscribers.delete(cb);
  };
}

export async function promptAppInstall() {
  if (!deferredPrompt) return false;
  try {
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    return true;
  } finally {
    deferredPrompt = null;
    notifySubscribers();
  }
}
