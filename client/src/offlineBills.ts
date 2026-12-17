import { useEffect, useRef, useState } from "react";
import { api } from "./api";
import { safeLocalStorage } from "./safeStorage";

// Offline billing: when checkout cannot reach the server, the exact bill
// payload is kept on this device and retried through the same completeBill
// path once the internet returns. The payload carries the client-generated
// idempotency_key, and the server rejects a key it has already processed,
// so a retry after a lost response cannot create a duplicate bill.

export type OfflineBillPayload = {
  idempotency_key: string;
  outlet_id: string;
  customer_id: string | null;
  discount: number;
  tax_rate: number;
  payment_method: "cash" | "upi" | "card";
  status: "completed" | "held";
  items: Array<{ product_id: string; quantity: number }>;
};

type QueuedBill = { payload: OfflineBillPayload; queued_at: string };

const QUEUE_KEY = "retailiq-offline-bills-v1";
const CHANGED_EVENT = "retailiq-offline-bills-changed";

function readQueue(): QueuedBill[] {
  try {
    const raw = safeLocalStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is QueuedBill =>
        Boolean(entry) &&
        typeof entry === "object" &&
        typeof (entry as QueuedBill).payload?.idempotency_key === "string" &&
        Array.isArray((entry as QueuedBill).payload?.items),
    );
  } catch {
    return [];
  }
}

function writeQueue(queue: QueuedBill[]) {
  if (queue.length === 0) safeLocalStorage.removeItem(QUEUE_KEY);
  else safeLocalStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  window.dispatchEvent(new Event(CHANGED_EVENT));
}

export function offlineBillCount(): number {
  return readQueue().length;
}

export function enqueueOfflineBill(payload: OfflineBillPayload): number {
  const queue = readQueue();
  if (!queue.some((entry) => entry.payload.idempotency_key === payload.idempotency_key)) {
    queue.push({ payload, queued_at: new Date().toISOString() });
    writeQueue(queue);
  }
  return queue.length;
}

export function isOfflineError(error: unknown): boolean {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /failed to fetch|network|load failed|fetch failed|offline|timed? ?out/i.test(message);
}

let syncInFlight: Promise<{ synced: number; remaining: number }> | null = null;

export function syncOfflineBills(): Promise<{ synced: number; remaining: number }> {
  if (syncInFlight) return syncInFlight;
  syncInFlight = (async () => {
    let synced = 0;
    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        return { synced, remaining: offlineBillCount() };
      }
      // Retry oldest first; stop at the first failure so order is preserved
      // and a still-broken connection is not hammered.
      for (;;) {
        const queue = readQueue();
        const next = queue[0];
        if (!next) break;
        let done = false;
        try {
          const data = await api.completeBill(next.payload);
          // "already processed" means an earlier attempt reached the server
          // but its response was lost; the bill exists, so drop it here.
          done = Boolean(data.ok && data.bill) || /already processed/i.test(data.error ?? "");
        } catch {
          done = false;
        }
        if (!done) break;
        writeQueue(readQueue().filter(
          (entry) => entry.payload.idempotency_key !== next.payload.idempotency_key,
        ));
        synced += 1;
      }
      return { synced, remaining: offlineBillCount() };
    } finally {
      syncInFlight = null;
    }
  })();
  return syncInFlight;
}

export function useOfflineBillCount(): number {
  const [count, setCount] = useState(offlineBillCount);
  useEffect(() => {
    const update = () => setCount(offlineBillCount());
    update();
    window.addEventListener(CHANGED_EVENT, update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener(CHANGED_EVENT, update);
      window.removeEventListener("storage", update);
    };
  }, []);
  return count;
}

// Runs a sync on app load and whenever the browser comes back online.
export function useOfflineBillSync(onSynced: () => void) {
  const callback = useRef(onSynced);
  callback.current = onSynced;
  useEffect(() => {
    let cancelled = false;
    const run = () => {
      void syncOfflineBills().then((result) => {
        if (!cancelled && result.synced > 0) callback.current();
      });
    };
    run();
    window.addEventListener("online", run);
    return () => {
      cancelled = true;
      window.removeEventListener("online", run);
    };
  }, []);
}
