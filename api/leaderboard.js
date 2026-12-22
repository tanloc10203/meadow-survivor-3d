// Online Top-10 Leaderboard backed by Upstash Redis (with in-memory warm fallback)
const memoryBoard = [];

async function fetchWithTimeout(url, options = {}, timeoutMs = 4500) {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } finally {
    clearTimeout(id);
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

function sanitizeEntry(raw) {
  const name = String(raw.name || '')
    .trim()
    .replace(/[<>&"'`]/g, '')
    .slice(0, 16);
  if (name.length < 2) return null;
  const time = Math.max(0, Math.min(7200, Math.floor(Number(raw.time) || 0)));
  const kills = Math.max(0, Math.min(200000, Math.floor(Number(raw.kills) || 0)));
  const level = Math.max(1, Math.min(999, Math.floor(Number(raw.level) || 1)));
  const agent = ['assault', 'assassin', 'engineer'].includes(raw.agent) ? raw.agent : 'assault';
  const diff = ['normal', 'hard', 'nightmare'].includes(raw.diff) ? raw.diff : 'hard';
  const score = time * 10000 + Math.min(9999, kills);
  return { name, time, kills, level, agent, diff, score, ts: Date.now() };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  const key = 'meadowfall:leaderboard:v1';

  if (req.method === 'POST') {
    const entry = sanitizeEntry(parseBody(req));
    if (!entry) {
      res.status(400).json({ error: 'Tên cần tối thiểu 2 ký tự.' });
      return;
    }

    if (redisUrl && redisToken) {
      try {
        const base = redisUrl.replace(/\/$/, '');
        const member = JSON.stringify(entry);
        const cmds = [
          ['ZADD', key, String(entry.score), member],
          ['ZREMRANGEBYRANK', key, '0', '-51'],
          ['ZREVRANGE', key, '0', '9'],
        ];
        const r = await fetchWithTimeout(`${base}/pipeline`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${redisToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(cmds),
        });
        if (r.ok) {
          const data = await r.json();
          const rawList = Array.isArray(data?.[2]?.result) ? data[2].result : [];
          const entries = rawList
            .map((s) => {
              try {
                return JSON.parse(s);
              } catch {
                return null;
              }
            })
            .filter(Boolean);
          res.status(200).json({ ok: true, entries, source: 'redis' });
          return;
        }
      } catch {
        // Fallback below
      }
    }

    memoryBoard.push(entry);
    memoryBoard.sort((a, b) => b.score - a.score);
    if (memoryBoard.length > 20) memoryBoard.length = 20;
    res.status(200).json({ ok: true, entries: memoryBoard.slice(0, 10), source: 'memory' });
    return;
  }

  // GET Top 10
  if (redisUrl && redisToken) {
    try {
      const base = redisUrl.replace(/\/$/, '');
      const r = await fetchWithTimeout(`${base}/zrevrange/${encodeURIComponent(key)}/0/9`, {
        headers: { Authorization: `Bearer ${redisToken}` },
      });
      if (r.ok) {
        const data = await r.json();
        const rawList = Array.isArray(data?.result) ? data.result : [];
        const entries = rawList
          .map((s) => {
            try {
              return JSON.parse(s);
            } catch {
              return null;
            }
          })
          .filter(Boolean);
        res.status(200).json({ entries, source: 'redis' });
        return;
      }
    } catch {
      // Fallback below
    }
  }

  res.status(200).json({ entries: memoryBoard.slice(0, 10), source: 'memory' });
}
