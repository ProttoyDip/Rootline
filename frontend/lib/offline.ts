/**
 * Offline queue for emergency alerts (ARCHITECTURE.md: Reminders and offline behaviour).
 * Alerts are stored in IndexedDB and sent when the phone is back online. The server is idempotent on
 * client_id, so a retry never sends twice. Quick-hide clears the queue.
 */
export type QueuedAlert = { client_id: string; created_at: string; kind: "emergency" | "encounter"; location?: { lat: number; lng: number } };

const DB = "rootline";
const STORE = "alerts";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "client_id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const queueAlert = (a: QueuedAlert) => tx("readwrite", (s) => s.put(a));
export const queuedAlerts = () => tx<QueuedAlert[]>("readonly", (s) => s.getAll() as IDBRequest<QueuedAlert[]>);
export const removeAlert = (id: string) => tx("readwrite", (s) => s.delete(id));
export const clearAlerts = () => tx("readwrite", (s) => s.clear());

const sentEvents = new Map<string, unknown>();
let inflight: Promise<unknown[]> | null = null;

/** The server's record of an alert this page already sent, if any. */
export function sentEvent<T>(clientId: string): T | undefined {
  return sentEvents.get(clientId) as T | undefined;
}

/**
 * Try to send every queued alert. Calls are serialized (several parts of the page call this when the
 * connection returns), and every result is remembered so any caller can see a delivered alert.
 */
export function flushAlerts(): Promise<unknown[]> {
  inflight ??= (async () => {
    try {
      for (const a of await queuedAlerts()) {
        try {
          const res = await fetch(`/api/${a.kind === "encounter" ? "encounters" : "emergency"}`, {
            method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(a),
          });
          if (res.ok) {
            sentEvents.set(a.client_id, await res.json());
            await removeAlert(a.client_id);
          }
        } catch {
          break; // still offline
        }
      }
      return [...sentEvents.values()];
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

export function newAlert(kind: QueuedAlert["kind"]): QueuedAlert {
  return { client_id: crypto.randomUUID(), created_at: new Date().toISOString(), kind };
}

export function currentPosition(): Promise<{ lat: number; lng: number } | undefined> {
  return new Promise((resolve) => {
    if (!("geolocation" in navigator)) return resolve(undefined);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(undefined),
      { timeout: 4000, maximumAge: 60_000 },
    );
  });
}

const RIGHTS_KEY = (l: string) => `rootline-rights-${l}`;
export function cacheRights(locale: string, card: unknown) {
  try { localStorage.setItem(RIGHTS_KEY(locale), JSON.stringify(card)); } catch { /* storage blocked */ }
}
export function cachedRights<T>(locale: string): T | null {
  try { const v = localStorage.getItem(RIGHTS_KEY(locale)); return v ? (JSON.parse(v) as T) : null; } catch { return null; }
}
