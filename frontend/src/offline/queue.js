import { openDB } from 'idb';

const DB_NAME = 'vayu-offline-db';
const DB_VERSION = 1;
const STORE_NAME = 'pending-activities';

const memoryFallback = new Map();

function hasIndexedDb() {
  return typeof indexedDB !== 'undefined';
}

async function getDb() {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'clientRequestId' });
      }
    }
  });
}

export function generateClientRequestId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function enqueuePendingActivity({ userId, payload, displayName }) {
  const clientRequestId = payload.clientRequestId || generateClientRequestId();
  const record = {
    clientRequestId,
    userId,
    displayName: displayName || payload.activityType,
    payload: {
      ...payload,
      clientRequestId,
      source: 'OFFLINE_SYNC'
    },
    createdAt: new Date().toISOString()
  };

  if (!hasIndexedDb()) {
    memoryFallback.set(clientRequestId, record);
    notifyQueueChanged();
    return record;
  }

  const db = await getDb();
  await db.put(STORE_NAME, record);
  notifyQueueChanged();
  return record;
}

export async function listPendingActivities(userId) {
  let all = [];
  if (!hasIndexedDb()) {
    all = Array.from(memoryFallback.values());
  } else {
    const db = await getDb();
    all = await db.getAll(STORE_NAME);
  }
  return all
    .filter((item) => item.userId === userId)
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
}

export async function countPendingActivities(userId) {
  const items = await listPendingActivities(userId);
  return items.length;
}

export async function removePendingActivity(clientRequestId) {
  if (!hasIndexedDb()) {
    memoryFallback.delete(clientRequestId);
    notifyQueueChanged();
    return;
  }
  const db = await getDb();
  await db.delete(STORE_NAME, clientRequestId);
  notifyQueueChanged();
}

export async function clearPendingActivitiesForUser(userId) {
  const items = await listPendingActivities(userId);
  for (const item of items) {
    await removePendingActivity(item.clientRequestId);
  }
}

export async function clearAllMemoryFallback() {
  memoryFallback.clear();
}

function notifyQueueChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('vayu:queue-changed'));
  }
}
