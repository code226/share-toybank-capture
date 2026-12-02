import crypto from 'node:crypto';
import { put } from '@vercel/blob';

export const VALID_SENTIMENTS = new Set(['happy', 'meh', 'sad']);
export const VALID_SCREENS = new Set(['capture', 'log']);
export const MAX_COMMENT_LENGTH = 500;

export function validateFeedbackPayload(body) {
  const { sentiment, comment, screen } = body || {};

  if (typeof sentiment !== 'string' || !VALID_SENTIMENTS.has(sentiment)) {
    return { valid: false, error: 'Invalid or missing sentiment' };
  }

  if (comment !== undefined && comment !== null && typeof comment !== 'string') {
    return { valid: false, error: 'Comment must be a string' };
  }

  const cleanedComment =
    typeof comment === 'string' ? comment.trim().slice(0, MAX_COMMENT_LENGTH) : '';
  const normalizedScreen =
    typeof screen === 'string' && VALID_SCREENS.has(screen) ? screen : 'unknown';

  return {
    valid: true,
    data: {
      sentiment,
      comment: cleanedComment,
      screen: normalizedScreen
    }
  };
}

export function buildFeedbackPathname(isoTimestamp, randomId) {
  const dateFolder = isoTimestamp.slice(0, 10);
  const safeTimestamp = isoTimestamp.replace(/[:.]/g, '-');
  return `feedback/${dateFolder}/${safeTimestamp}-${randomId}.json`;
}

export function createFeedbackRecord({ sentiment, comment, screen }, now = new Date(), randomId = crypto.randomBytes(6).toString('hex')) {
  const isoTimestamp = now.toISOString();
  return {
    pathname: buildFeedbackPathname(isoTimestamp, randomId),
    record: {
      id: randomId,
      sentiment,
      comment,
      screen,
      submittedAt: isoTimestamp
    }
  };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const validation = validateFeedbackPayload(req.body);
  if (!validation.valid) {
    return res.status(400).json({ error: validation.error });
  }

  const { pathname, record } = createFeedbackRecord(validation.data);

  try {
    await put(pathname, JSON.stringify(record, null, 2), {
      access: 'private',
      contentType: 'application/json',
      addRandomSuffix: false
    });

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('Failed to store feedback in Vercel Private Blob:', err);
    return res.status(500).json({ error: 'Unable to save feedback right now' });
  }
}
