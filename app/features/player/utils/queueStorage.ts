import type { StoredQueue } from '../types/player.types';

const DB_NAME = 'ranzaKord-player';
const DB_VERSION = 1;
const STORE_NAME = 'queue';
const QUEUE_KEY = 'current';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => {
      request.result.onclose = () => {
        dbPromise = null;
      };
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
  });
}

function getDb(): Promise<IDBDatabase> {
  dbPromise ??= openDb().catch((error: unknown) => {
    dbPromise = null;
    throw error;
  });
  return dbPromise;
}

export async function loadStoredQueue(): Promise<StoredQueue | null> {
  const db = await getDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(QUEUE_KEY);
    request.onsuccess = () =>
      resolve(typeof request.result === 'string' ? JSON.parse(request.result) : null);
    request.onerror = () => reject(request.error);
  });
}

export async function saveStoredQueue(stored: StoredQueue): Promise<void> {
  const serialized = JSON.stringify(stored);
  const db = await getDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).put(serialized, QUEUE_KEY);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}
