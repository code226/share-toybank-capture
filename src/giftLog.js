export const LEGACY_LOG_KEY = 'share_toybank_local_log_v2';
export const SHARED_CACHE_KEY = 'share_toybank_shared_log_v1';
export const OUTBOX_KEY = 'share_toybank_shared_outbox_v1';
export const IMPORT_COMPLETE_KEY = 'share_toybank_import_complete_v1';

export function readJson(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export function createOperationId(prefix = 'op') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function mergePendingEntries(canonicalEntries, outbox) {
  const entries = [...canonicalEntries];
  for (const operation of outbox) {
    if (operation.action === 'create') {
      if (!entries.some((entry) => entry.id === operation.entry.id)) {
        entries.push({ ...operation.entry, pending: true });
      }
    } else if (operation.action === 'delete') {
      for (let index = entries.length - 1; index >= 0; index--) {
        if (entries[index].id === operation.id) entries.splice(index, 1);
      }
    } else if (operation.action === 'clear-day') {
      for (let index = entries.length - 1; index >= 0; index--) {
        if (entries[index].dateKey === operation.dateKey) entries.splice(index, 1);
      }
    }
  }
  return entries.sort((a, b) => {
    const aKey = `${a.dateKey || ''} ${a.timeStr || ''}`;
    const bKey = `${b.dateKey || ''} ${b.timeStr || ''}`;
    return bKey.localeCompare(aKey);
  });
}

export async function fetchSharedEntries(fetchImpl = fetch) {
  const response = await fetchImpl('/api/gift-log', {
    headers: { Accept: 'application/json' },
    cache: 'no-store'
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || 'Unable to load shared gift log');
  if (!Array.isArray(body.entries)) throw new Error('Invalid shared gift log response');
  return body.entries;
}

export async function sendGiftLogAction(action, fetchImpl = fetch) {
  const response = await fetchImpl('/api/gift-log', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(action),
    cache: 'no-store'
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || 'Gift log operation failed');
  return body;
}
