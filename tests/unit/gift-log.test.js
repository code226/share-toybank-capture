import { describe, expect, it } from 'vitest';
import { mergePendingEntries } from '../../src/giftLog.js';

describe('shared gift log reconciliation', () => {
  it('merges a pending create and applies deletes before the canonical snapshot refresh', () => {
    const canonical = [{ id: 'existing', dateKey: '2026-12-14', timeStr: '10:00 AM' }];
    const outbox = [
      { action: 'create', entry: { id: 'pending', dateKey: '2026-12-14', timeStr: '11:00 AM' } },
      { action: 'delete', id: 'existing' }
    ];

    expect(mergePendingEntries(canonical, outbox)).toEqual([
      expect.objectContaining({ id: 'pending', pending: true })
    ]);
  });

  it('does not duplicate an entry already accepted into the canonical snapshot', () => {
    const canonical = [{ id: 'same', dateKey: '2026-12-14', timeStr: '10:00 AM' }];
    const outbox = [{ action: 'create', entry: { id: 'same', dateKey: '2026-12-14' } }];

    expect(mergePendingEntries(canonical, outbox)).toEqual(canonical);
  });

  it('applies a pending clear-day operation to the visible entries', () => {
    const canonical = [
      { id: 'today', dateKey: '2026-12-14' },
      { id: 'old', dateKey: '2026-12-13' }
    ];
    const outbox = [{ action: 'clear-day', dateKey: '2026-12-14', operationId: 'clear-1' }];

    expect(mergePendingEntries(canonical, outbox)).toEqual([{ id: 'old', dateKey: '2026-12-13' }]);
  });
});
