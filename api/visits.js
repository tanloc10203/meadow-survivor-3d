const ABACUS_BASE = 'https://abacus.jasoncameron.dev';
const NAMESPACE = 'meadowfall-tanloc-online';
const KEY = 'visits';

let lastKnownVisits = 0;

async function fetchWithTimeout(url, options = {}, timeoutMs = 6500) {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } finally {
    clearTimeout(id);
  }
}

async function queryAbacus(isHit) {
  const endpoint = isHit ? `${ABACUS_BASE}/hit/${NAMESPACE}/${KEY}` : `${ABACUS_BASE}/get/${NAMESPACE}/${KEY}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetchWithTimeout(endpoint, {}, attempt === 0 ? 5500 : 6500);
      if (!isHit && r.status === 404) return 0;
      if (r.ok) {
        const data = await r.json();
        const val = Math.max(0, Number(data?.value) || 0);
        if (val > lastKnownVisits) lastKnownVisits = val;
        return val;
      }
    } catch {
      // Retry once on transient timeout
    }
  }
  return null;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method !== 'GET' && req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const isHit = req.method === 'POST';

  // Optional Upstash Redis support if configured in Vercel env vars
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (redisUrl && redisToken) {
    try {
      const cmd = isHit ? 'incr' : 'get';
      const r = await fetchWithTimeout(`${redisUrl.replace(/\/$/, '')}/${cmd}/meadowfall:visits`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${redisToken}` },
      });
      if (r.ok) {
        const data = await r.json();
        const visits = Math.max(0, Number(data?.result) || 0);
        if (visits > lastKnownVisits) lastKnownVisits = visits;
        res.status(200).json({ visits, source: 'redis' });
        return;
      }
    } catch {
      // Fall through to Abacus counter
    }
  }

  const visits = await queryAbacus(isHit);
  if (visits !== null) {
    res.status(200).json({ visits, source: 'abacus' });
    return;
  }

  // Graceful fallback: return HTTP 200 with warm cache so the browser never logs a red 504 console error
  if (isHit && lastKnownVisits > 0) lastKnownVisits += 1;
  res.status(200).json({ visits: lastKnownVisits || null, source: 'fallback' });
}
