const TTL_MS = 45000;
const presence = new Map();

async function fetchWithTimeout(url, options = {}, timeoutMs = 4000) {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } finally {
    clearTimeout(id);
  }
}

function prune(now) {
  for (const [id, ts] of presence) {
    if (now - ts > TTL_MS) presence.delete(id);
  }
}

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'object') return req.body;
  try {
    return JSON.parse(String(req.body));
  } catch {
    return {};
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  const now = Date.now();
  const body = parseBody(req);
  const rawId = String(body.id || req.query?.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  const isLeave = Boolean(body.leave) || req.query?.leave === '1';

  // Optional Upstash Redis Sorted Set for multi-region exact realtime presence
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (redisUrl && redisToken && rawId) {
    try {
      const base = redisUrl.replace(/\/$/, '');
      const key = 'meadowfall:online';
      const cmds = isLeave
        ? [
            ['ZREM', key, rawId],
            ['ZREMRANGEBYSCORE', key, '-inf', String(now - TTL_MS)],
            ['ZCARD', key],
          ]
        : [
            ['ZADD', key, String(now), rawId],
            ['ZREMRANGEBYSCORE', key, '-inf', String(now - TTL_MS)],
            ['ZCARD', key],
          ];
      const r = await fetchWithTimeout(`${base}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${redisToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(cmds),
      });
      if (r.ok) {
        const data = await r.json();
        const online = Math.max(isLeave ? 0 : 1, Number(data?.[2]?.result) || 0);
        res.status(200).json({ online, source: 'redis' });
        return;
      }
    } catch {
      // Fall through to in-memory warm presence
    }
  }

  prune(now);
  if (rawId) {
    if (isLeave) presence.delete(rawId);
    else presence.set(rawId, now);
  }

  const online = Math.max(isLeave ? 0 : 1, presence.size);
  res.status(200).json({ online, source: 'live' });
}
