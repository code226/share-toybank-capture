import { describe, it, expect } from 'vitest';
import {
  MAX_COMMENT_LENGTH,
  validateFeedbackPayload,
  buildFeedbackPathname,
  createFeedbackRecord
} from '../../api/feedback.js';

describe('Unit: feedback payload validation and record builders', () => {
  it('accepts valid Happy, Meh, and Sad sentiments with trimmed optional comments', () => {
    for (const sentiment of ['happy', 'meh', 'sad']) {
      const result = validateFeedbackPayload({
        sentiment,
        comment: '  Great holiday shift!  ',
        screen: 'capture'
      });

      expect(result).toEqual({
        valid: true,
        data: {
          sentiment,
          comment: 'Great holiday shift!',
          screen: 'capture'
        }
      });
    }
  });

  it('defaults omitted or null comments to an empty string', () => {
    expect(validateFeedbackPayload({ sentiment: 'meh' })).toEqual({
      valid: true,
      data: { sentiment: 'meh', comment: '', screen: 'unknown' }
    });

    expect(validateFeedbackPayload({ sentiment: 'sad', comment: null, screen: 'log' })).toEqual({
      valid: true,
      data: { sentiment: 'sad', comment: '', screen: 'log' }
    });
  });

  it('caps trimmed comments at MAX_COMMENT_LENGTH (500 characters)', () => {
    const oversized = `   ${'a'.repeat(550)}   `;
    const result = validateFeedbackPayload({ sentiment: 'happy', comment: oversized });

    expect(result.valid).toBe(true);
    expect(result.data.comment).toHaveLength(MAX_COMMENT_LENGTH);
  });

  it('rejects missing, empty, uppercase, or unknown sentiments', () => {
    for (const badBody of [
      null,
      undefined,
      {},
      { sentiment: '' },
      { sentiment: 'Happy' },
      { sentiment: 'angry' },
      { sentiment: 123 }
    ]) {
      const result = validateFeedbackPayload(badBody);
      expect(result).toEqual({ valid: false, error: 'Invalid or missing sentiment' });
    }
  });

  it('rejects non-string comments', () => {
    for (const badComment of [123, true, {}, ['text']]) {
      const result = validateFeedbackPayload({ sentiment: 'happy', comment: badComment });
      expect(result).toEqual({ valid: false, error: 'Comment must be a string' });
    }
  });

  it('normalizes unrecognized screen values to "unknown"', () => {
    const result = validateFeedbackPayload({ sentiment: 'happy', screen: 'admin' });
    expect(result.valid).toBe(true);
    expect(result.data.screen).toBe('unknown');
  });

  it('builds date-partitioned private blob pathnames', () => {
    const pathname = buildFeedbackPathname('2026-12-02T21:15:30.123Z', 'a1b2c3d4e5f6');
    expect(pathname).toBe('feedback/2026-12-02/2026-12-02T21-15-30-123Z-a1b2c3d4e5f6.json');
  });

  it('creates a complete structured feedback record', () => {
    const fixedDate = new Date('2026-12-02T21:15:30.123Z');
    const built = createFeedbackRecord(
      { sentiment: 'happy', comment: 'Easy to use', screen: 'log' },
      fixedDate,
      'deadbeef1234'
    );

    expect(built).toEqual({
      pathname: 'feedback/2026-12-02/2026-12-02T21-15-30-123Z-deadbeef1234.json',
      record: {
        id: 'deadbeef1234',
        sentiment: 'happy',
        comment: 'Easy to use',
        screen: 'log',
        submittedAt: '2026-12-02T21:15:30.123Z'
      }
    });
  });
});
