import { $ } from './components/dom';

const CACHE_KEY = 'meadowfall_last_visits_v1';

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

  // Show cached count immediately if available while refreshing in background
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
