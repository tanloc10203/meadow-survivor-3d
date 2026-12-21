import { $ } from './components/dom';

/**
 * Public website visit counter backed by Vercel Serverless `/api/visits`.
 * Deduplicates F5 refreshes within the same browser session via sessionStorage.
 */
export async function initVisitCounter(): Promise<void> {
  const visitsTag = $('visits-tag');
  const visitsCornerVal = $('visits-corner-val');
  const menuVisits = $('menu-visits');
  const menuVisitsVal = $('menu-visits-val');

  const showVisits = (n: unknown) => {
    const val = Math.max(0, Math.floor(Number(n) || 0));
    if (val <= 0) return;
    const formatted = val.toLocaleString('vi-VN');
    if (visitsCornerVal) visitsCornerVal.textContent = formatted;
    if (menuVisitsVal) menuVisitsVal.textContent = formatted;
    if (visitsTag) visitsTag.classList.remove('hidden');
    if (menuVisits) menuVisits.classList.remove('hidden');
  };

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

  const key = 'meadowfall_visit_counted_v1';
  const already = Boolean(sessionStorage.getItem(key));
  try {
    const r = await fetch('/api/visits', {
      method: already ? 'GET' : 'POST',
      cache: 'no-store',
    });
    if (r.ok) {
      const d = await r.json();
      if (!already) sessionStorage.setItem(key, '1');
      showVisits(d?.visits);
    }
  } catch {
    // Non-blocking: game works fine if counter endpoint is unreachable
  }
}
