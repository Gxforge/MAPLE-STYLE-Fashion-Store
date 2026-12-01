import { supabase } from './supabase';

type EventType = 'page_view' | 'product_view';
const SESSION_KEY = 'maple_analytics_session_v1';
const SESSION_TTL = 30 * 60 * 1000;
let fallbackSession: { id: string; time: number } | null = null;

function sessionId(): string {
  const now = Date.now();
  let value = fallbackSession;
  try {
    const saved = sessionStorage.getItem(SESSION_KEY);
    if (saved) value = JSON.parse(saved);
  } catch { /* private mode or disabled storage */ }
  if (!value || typeof value.id !== 'string' || !Number.isFinite(value.time) || now - value.time > SESSION_TTL) {
    value = { id: crypto.randomUUID(), time: now };
  } else value.time = now;
  fallbackSession = value;
  try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(value)); } catch { /* use in-memory session */ }
  return value.id;
}

// Best effort: browsing and checkout are never blocked by analytics failures.
export async function trackStoreEvent(kind: EventType, productId?: string): Promise<void> {
  try {
    const privacy = navigator as Navigator & { globalPrivacyControl?: boolean; doNotTrack?: string };
    if (!navigator.onLine || privacy.globalPrivacyControl || privacy.doNotTrack === '1') return;
    if (!globalThis.crypto?.randomUUID) return;
    const { data: { session } } = await supabase.auth.getSession();
    if (session) return; // Don't count authenticated admin browsing as customer traffic.
    await supabase.rpc('track_store_event', {
      p_event_id: crypto.randomUUID(), p_session_id: sessionId(), p_kind: kind, p_product_id: productId || null,
    });
  } catch { /* Do not interrupt the store if tracking is unavailable. */ }
}
