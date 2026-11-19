import { verifyWebCryptoTotpOrSecret } from './qr';

export interface OfflineManifestTicket {
  ticket_code: string;
  category_name: string;
  owner_name: string;
  status: 'active' | 'used' | 'cancelled' | 'refunded';
  qr_secret: string;
}

export interface OfflineManifestPayload {
  event_id: number;
  nama_event: string;
  generated_at: string;
  ticket_count: number;
  tickets: OfflineManifestTicket[];
}

export interface QueuedOfflineScan {
  event_id: number;
  ticket_code: string;
  totp_token?: string;
  qr_secret?: string;
  gate: string;
  device_info: string;
  scanned_at_client: string;
}

const DB_NAME = 'afterglow_scanner_db';
const DB_VERSION = 1;
const STORE_MANIFESTS = 'manifests';
const STORE_QUEUES = 'queues';

function openScannerDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_MANIFESTS)) {
          db.createObjectStore(STORE_MANIFESTS, { keyPath: 'event_id' });
        }
        if (!db.objectStoreNames.contains(STORE_QUEUES)) {
          db.createObjectStore(STORE_QUEUES, { keyPath: 'event_id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(storeName: string, key: number): Promise<T | null> {
  const db = await openScannerDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve((req.result as T) || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut(storeName: string, value: any): Promise<boolean> {
  const db = await openScannerDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(value);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function saveOfflineManifest(manifest: OfflineManifestPayload): Promise<void> {
  const ok = await idbPut(STORE_MANIFESTS, manifest);
  if (!ok) {
    try {
      localStorage.setItem(`afterglow_manifest_${manifest.event_id}`, JSON.stringify(manifest));
    } catch {}
  }
}

export async function getOfflineManifest(eventId: number): Promise<OfflineManifestPayload | null> {
  const fromIdb = await idbGet<OfflineManifestPayload>(STORE_MANIFESTS, eventId);
  if (fromIdb) return fromIdb;
  try {
    const raw = localStorage.getItem(`afterglow_manifest_${eventId}`);
    return raw ? (JSON.parse(raw) as OfflineManifestPayload) : null;
  } catch {
    return null;
  }
}

export async function getOfflineQueue(eventId: number): Promise<QueuedOfflineScan[]> {
  const record = await idbGet<{ event_id: number; items: QueuedOfflineScan[] }>(STORE_QUEUES, eventId);
  if (record && Array.isArray(record.items)) return record.items;
  try {
    const raw = localStorage.getItem(`afterglow_offline_queue_${eventId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveOfflineQueue(eventId: number, items: QueuedOfflineScan[]): Promise<void> {
  const ok = await idbPut(STORE_QUEUES, { event_id: eventId, items });
  if (!ok) {
    try {
      localStorage.setItem(`afterglow_offline_queue_${eventId}`, JSON.stringify(items));
    } catch {}
  }
}

export async function enqueueOfflineScan(scan: QueuedOfflineScan): Promise<QueuedOfflineScan[]> {
  const current = await getOfflineQueue(scan.event_id);
  if (!current.some((q) => q.ticket_code === scan.ticket_code)) {
    current.push(scan);
    await saveOfflineQueue(scan.event_id, current);
  }
  const manifest = await getOfflineManifest(scan.event_id);
  if (manifest) {
    const t = manifest.tickets.find((x) => x.ticket_code === scan.ticket_code);
    if (t) {
      t.status = 'used';
      await saveOfflineManifest(manifest);
    }
  }
  return current;
}

export type OfflineVerifyOutcome =
  | { ok: true; ticket: OfflineManifestTicket }
  | { ok: false; reason: 'no_manifest' | 'not_found' | 'already_used' | 'cancelled' | 'invalid_token' };

export async function verifyTicketOffline(
  eventId: number,
  ticketCode: string,
  credential?: string
): Promise<OfflineVerifyOutcome> {
  const manifest = await getOfflineManifest(eventId);
  if (!manifest) return { ok: false, reason: 'no_manifest' };

  const ticket = manifest.tickets.find((t) => t.ticket_code === ticketCode);
  if (!ticket) return { ok: false, reason: 'not_found' };

  const queue = await getOfflineQueue(eventId);
  if (ticket.status === 'used' || queue.some((q) => q.ticket_code === ticketCode)) {
    return { ok: false, reason: 'already_used' };
  }
  if (ticket.status === 'cancelled' || ticket.status === 'refunded') {
    return { ok: false, reason: 'cancelled' };
  }

  if (credential) {
    const valid = await verifyWebCryptoTotpOrSecret(ticket.ticket_code, ticket.qr_secret, credential);
    if (!valid) return { ok: false, reason: 'invalid_token' };
  }

  return { ok: true, ticket };
}
