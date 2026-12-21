const ABACUS_BASE = 'https://abacus.jasoncameron.dev';
const NAMESPACE = 'meadowfall-tanloc-online';
const KEY = 'visits';

async function fetchWithTimeout(url, options = {}, timeoutMs = 4500) {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } finally {
    clearTimeout(id);
  }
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
        res.status(200).json({ visits, source: 'redis' });
        return;
      }
    } catch {
      // Fall through to Abacus counter
    }
  }

  // Zero-setup persistent counter via Abacus
  try {
    const endpoint = isHit ? `${ABACUS_BASE}/hit/${NAMESPACE}/${KEY}` : `${ABACUS_BASE}/get/${NAMESPACE}/${KEY}`;
    let r = await fetchWithTimeout(endpoint);
    if (!isHit && r.status === 404) {
      res.status(200).json({ visits: 0, source: 'abacus' });
      return;
    }
    if (!r.ok) {
      res.status(502).json({ error: 'Counter upstream error' });
      return;
    }
    const data = await r.json();
    const visits = Math.max(0, Number(data?.value) || 0);
    res.status(200).json({ visits, source: 'abacus' });
  } catch {
    res.status(504).json({ error: 'Counter timeout' });
  }
}
