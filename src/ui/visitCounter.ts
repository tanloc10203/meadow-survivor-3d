import { $ } from './components/dom';

const CACHE_KEY = 'meadowfall_last_visits_v1';
const CLIENT_ID_KEY = 'meadowfall_online_cid_v1';

function getClientId(): string {
  try {
    let cid = sessionStorage.getItem(CLIENT_ID_KEY);
    if (!cid) {
      cid = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem(CLIENT_ID_KEY, cid);
    }
    return cid;
  } catch {
    return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

/**
 * Public website visit counter backed by Vercel Serverless `/api/visits`.
 * Deduplicates F5 refreshes per session and caches last known value in localStorage.
 */
export async function initVisitCounter(): Promise<void> {
  const visitsTag = $('visits-tag');
  const visitsCornerVal = $('visits-corner-val');
  const menuVisits = $('menu-visits');
  const menuVisitsVal = $('menu-visits-val');

  const showVisits = (n: unknown, persist = true) => {
    const val = Math.max(0, Math.floor(Number(n) || 0));
    if (val <= 0) return;
    if (persist) {
      try {
        localStorage.setItem(CACHE_KEY, String(val));
      } catch {
        // Ignore storage errors
      }
    }
    const formatted = val.toLocaleString('vi-VN');
    if (visitsCornerVal) visitsCornerVal.textContent = formatted;
    if (menuVisitsVal) menuVisitsVal.textContent = formatted;
    if (visitsTag) visitsTag.classList.remove('hidden');
    if (menuVisits) menuVisits.classList.remove('hidden');
  };

  try {
    const cached = Number(localStorage.getItem(CACHE_KEY) || 0);
    if (cached > 0) showVisits(cached, false);
  } catch {
    // Ignore
  }

  const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (isLocal) {
    try {
      const r = await fetch('https://abacus.jasoncameron.dev/get/meadowfall-tanloc-online/visits', { cache: 'no-store' });
      if (r.ok) {
        const d = await r.json();
        showVisits(d?.value);
      }
    } catch {
      // Ignore offline/local failures
    }
    return;
  }

  const sessionKey = 'meadowfall_visit_counted_v1';
  const already = Boolean(sessionStorage.getItem(sessionKey));
  try {
    const r = await fetch('/api/visits', {
      method: already ? 'GET' : 'POST',
      cache: 'no-store',
    });
    if (r.ok) {
      const d = await r.json();
      if (typeof d?.visits === 'number' && d.visits > 0) {
        if (!already && d.source !== 'fallback') sessionStorage.setItem(sessionKey, '1');
        showVisits(d.visits);
      }
    }
  } catch {
    // Non-blocking
  }
}

/**
 * Realtime online player presence backed by `/api/online`.
 * Sends a lightweight heartbeat every 20s while visible and sends a beacon on exit.
 */
export function initOnlineCounter(): void {
  const onlineTag = $('online-tag');
  const onlineCornerVal = $('online-corner-val');
  const menuOnline = $('menu-online');
  const menuOnlineVal = $('menu-online-val');

  const showOnline = (n: unknown) => {
    const val = Math.max(1, Math.floor(Number(n) || 1));
    const formatted = val.toLocaleString('vi-VN');
    if (onlineCornerVal) onlineCornerVal.textContent = formatted;
    if (menuOnlineVal) menuOnlineVal.textContent = formatted;
    if (onlineTag) onlineTag.classList.remove('hidden');
    if (menuOnline) menuOnline.classList.remove('hidden');
  };

  const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (isLocal) {
    showOnline(1);
    return;
  }

  const cid = getClientId();
  let left = false;

  const ping = async () => {
    if (document.hidden || left) return;
    try {
      const r = await fetch('/api/online', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: cid }),
        cache: 'no-store',
      });
      if (r.ok) {
        const d = await r.json();
        if (typeof d?.online === 'number') showOnline(d.online);
      }
    } catch {
      // Non-blocking
    }
  };

  const leave = () => {
    if (left) return;
    left = true;
    const payload = JSON.stringify({ id: cid, leave: true });
    try {
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/online', new Blob([payload], { type: 'application/json' }));
      }
    } catch {
      // Ignore
    }
  };

  ping();
  window.setInterval(ping, 20000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      left = false;
      ping();
    }
  });
  window.addEventListener('pagehide', leave);
  window.addEventListener('beforeunload', leave);
}
