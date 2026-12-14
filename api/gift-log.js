const redisUrl = () => process.env.UPSTASH_REDIS_REST_URL;
const redisToken = () => process.env.UPSTASH_REDIS_REST_TOKEN;

async function redis(command, args = []) {
  const url = redisUrl();
  const token = redisToken();
  if (!url || !token) throw new Error('Redis is not configured');

  const response = await fetch(`${url.replace(/\/$/, '')}/${encodeURIComponent(command)}/${args.map((value) => encodeURIComponent(value)).join('/')}`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const body = await response.json();
  if (!response.ok || body.error) throw new Error(body.error || 'Redis request failed');
  return body.result;
}

export const AGE_GROUPS = new Set(['0-3', '3-5', '6-9', '9-12', '12-17']);
export const VALUE_BRACKETS = new Set(['$5-15', '$15-25', '$25-35', '$35-50', '$50+']);

export function validateEntry(entry) {
  if (!entry || typeof entry !== 'object') return { valid: false, error: 'Entry is required' };
  const requiredStrings = [
    ['id', 'ID'],
    ['dateKey', 'Date'],
    ['timeStr', 'Time'],
    ['description', 'Description']
  ];
  for (const [field, label] of requiredStrings) {
    if (typeof entry[field] !== 'string' || !entry[field].trim()) {
      return { valid: false, error: `${label} is required` };
    }
  }
  if (!/^.{1,80}$/.test(entry.id) || !/^\d{4}-\d{2}-\d{2}$/.test(entry.dateKey)) {
    return { valid: false, error: 'Invalid ID or date' };
  }
  if (entry.description.trim().length > 50) return { valid: false, error: 'Description is too long' };
  if (!Number.isInteger(entry.quantity) || entry.quantity < 1 || entry.quantity > 999) {
    return { valid: false, error: 'Invalid quantity' };
  }
  if (!AGE_GROUPS.has(entry.ageGroup)) return { valid: false, error: 'Invalid age group' };
  if (!VALUE_BRACKETS.has(entry.valueBracket)) return { valid: false, error: 'Invalid value bracket' };
  if (typeof entry.estimatedPrice !== 'number' || !Number.isFinite(entry.estimatedPrice) || entry.estimatedPrice < 0) {
    return { valid: false, error: 'Invalid estimated price' };
  }
  if (entry.thumbnail !== undefined && entry.thumbnail !== null) {
    if (typeof entry.thumbnail !== 'string' || entry.thumbnail.length > 120000) {
      return { valid: false, error: 'Invalid thumbnail' };
    }
  }
  return {
    valid: true,
    data: {
      id: entry.id,
      dateKey: entry.dateKey,
      timeStr: entry.timeStr.slice(0, 40),
      description: entry.description.trim().slice(0, 50),
      quantity: entry.quantity,
      ageGroup: entry.ageGroup,
      valueBracket: entry.valueBracket,
      estimatedPrice: entry.estimatedPrice,
      thumbnail: typeof entry.thumbnail === 'string' ? entry.thumbnail : null
    }
  };
}

const ENTRY_PREFIX = 'gift-log:entry:';
const INDEX_KEY = 'gift-log:index';
const CLEAR_PREFIX = 'gift-log:clear:';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  try {
    if (req.method === 'GET') {
      const ids = await redis('ZRANGE', [INDEX_KEY, '0', '-1', 'REV']);
      const entries = [];
      if (ids?.length) {
        for (const id of ids) {
          const raw = await redis('GET', [`${ENTRY_PREFIX}${id}`]);
          if (raw) entries.push(JSON.parse(raw));
        }
      }
      return res.status(200).json({ entries });
    }

    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      return res.status(405).json({ error: 'Method not allowed' });
    }

    const { action } = req.body || {};
    if (action === 'create') {
      const validation = validateEntry(req.body.entry);
      if (!validation.valid) return res.status(400).json({ error: validation.error });
      const entryKey = `${ENTRY_PREFIX}${validation.data.id}`;
      const existing = await redis('GET', [entryKey]);
      if (existing) {
        return res.status(200).json({ ok: true, entry: JSON.parse(existing), idempotent: true });
      }
      await redis('SET', [entryKey, JSON.stringify(validation.data), 'NX']);
      await redis('ZADD', [INDEX_KEY, String(Date.now()), validation.data.id]);
      return res.status(200).json({ ok: true, entry: validation.data });
    }

    if (action === 'delete') {
      const id = req.body.id;
      if (typeof id !== 'string' || !id) return res.status(400).json({ error: 'Invalid entry ID' });
      await redis('DEL', [`${ENTRY_PREFIX}${id}`]);
      await redis('ZREM', [INDEX_KEY, id]);
      return res.status(200).json({ ok: true });
    }

    if (action === 'clear-day') {
      const dateKey = req.body.dateKey;
      const operationId = req.body.operationId;
      if (typeof dateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
        return res.status(400).json({ error: 'Invalid date' });
      }
      if (typeof operationId !== 'string' || !operationId) {
        return res.status(400).json({ error: 'Invalid operation ID' });
      }
      const operationKey = `${CLEAR_PREFIX}${operationId}`;
      const reserved = await redis('SET', [operationKey, '1', 'NX']);
      if (reserved === null) return res.status(200).json({ ok: true, operationId, alreadyApplied: true });

      const ids = await redis('ZRANGE', [INDEX_KEY, '0', '-1', 'REV']);
      const removed = [];
      for (const id of ids || []) {
        const raw = await redis('GET', [`${ENTRY_PREFIX}${id}`]);
        if (!raw) continue;
        const entry = JSON.parse(raw);
        if (entry.dateKey === dateKey) removed.push(id);
      }
      if (removed.length) {
        await redis('DEL', removed.map((id) => `${ENTRY_PREFIX}${id}`));
        await redis('ZREM', [INDEX_KEY, ...removed]);
      }
      await redis('SET', [operationKey, '1']);
      return res.status(200).json({ ok: true, operationId, removed: removed.length });
    }

    return res.status(400).json({ error: 'Invalid action' });
  } catch (error) {
    console.error('Gift log API failure:', error);
    return res.status(500).json({ error: 'Gift log storage is unavailable' });
  }
}
