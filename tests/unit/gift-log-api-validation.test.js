import { describe, expect, it } from 'vitest';
import { validateEntry } from '../../api/gift-log.js';

describe('gift log API entry validation', () => {
  const validEntry = {
    id: 'gift-1',
    dateKey: '2026-12-14',
    timeStr: '10:30 AM',
    description: 'Toy truck',
    quantity: 1,
    ageGroup: '6-9',
    valueBracket: '$15-25',
    estimatedPrice: 20
  };

  it('accepts a valid entry and strips the original photo', () => {
    const result = validateEntry({ ...validEntry, photo: 'data:image/jpeg;base64,long' });
    expect(result.valid).toBe(true);
    expect(result.data.photo).toBeUndefined();
  });

  it('rejects invalid required and enum fields', () => {
    expect(validateEntry({ ...validEntry, quantity: 0 }).valid).toBe(false);
    expect(validateEntry({ ...validEntry, ageGroup: 'unknown' }).valid).toBe(false);
    expect(validateEntry({ ...validEntry, description: '' }).valid).toBe(false);
  });
});
