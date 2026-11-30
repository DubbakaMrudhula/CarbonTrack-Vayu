import axiosInstance from '../api/axiosInstance';
import {
  listPendingActivities,
  removePendingActivity
} from './queue';

let syncInProgress = false;
let intervalHandle = null;

function readCurrentUserId() {
  try {
    const raw = localStorage.getItem('vayu_user');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.role === 'ADMIN') return null;
    return parsed.id ?? null;
  } catch {
    return null;
  }
}

export function isNetworkError(err) {
  if (!err) return false;
  if (err.isNetworkError === true || err.status === 0) return true;
  if (!err.response && !err.status) return true;
  return false;
}

export async function syncPendingActivities(explicitUserId = null) {
  if (syncInProgress) return { synced: 0, dropped: [], stoppedForAuth: false };
  const userId = explicitUserId !== null ? explicitUserId : readCurrentUserId();
  if (!userId) return { synced: 0, dropped: [], stoppedForAuth: false };

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { synced: 0, dropped: [], stoppedForAuth: false };
  }

  syncInProgress = true;
  let synced = 0;
  const dropped = [];
  let stoppedForAuth = false;

  try {
    const items = await listPendingActivities(userId);
    for (const item of items) {
      if (item.userId !== userId) {
        continue;
      }
      try {
        const res = await axiosInstance.post('/activities', {
          ...item.payload,
          clientRequestId: item.clientRequestId,
          source: 'OFFLINE_SYNC'
        });
        if (res.status === 200 || res.status === 201) {
          await removePendingActivity(item.clientRequestId);
          synced += 1;
        }
      } catch (err) {
        const status = err?.status ?? err?.response?.status ?? 0;
        if (status === 401) {
          stoppedForAuth = true;
          break;
        }
        if (status === 400 || status === 404 || status === 409) {
          await removePendingActivity(item.clientRequestId);
          dropped.push({
            displayName: item.displayName || item.payload?.activityType,
            message: err?.message || 'Entry could not be accepted by the server.'
          });
        } else {
          // Network or 5xx error: keep item and retry later
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('vayu:network-offline'));
          }
          break;
        }
      }
    }

    if ((synced > 0 || dropped.length > 0) && typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('vayu:sync-completed', {
          detail: { synced, dropped }
        })
      );
    }
  } finally {
    syncInProgress = false;
  }

  return { synced, dropped, stoppedForAuth };
}

export function startOfflineSyncService() {
  if (typeof window === 'undefined') return () => {};

  const handleOnline = () => {
    syncPendingActivities();
  };

  window.addEventListener('online', handleOnline);
  syncPendingActivities();

  intervalHandle = window.setInterval(async () => {
    const uid = readCurrentUserId();
    if (!uid) return;
    const pending = await listPendingActivities(uid);
    if (pending.length > 0) {
      syncPendingActivities(uid);
    }
  }, 60000);

  return () => {
    window.removeEventListener('online', handleOnline);
    if (intervalHandle) {
      window.clearInterval(intervalHandle);
      intervalHandle = null;
    }
  };
}
