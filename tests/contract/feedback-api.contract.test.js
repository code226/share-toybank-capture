import { describe, it, expect, vi, beforeEach } from 'vitest';

const { putMock } = vi.hoisted(() => ({
  putMock: vi.fn()
}));

vi.mock('@vercel/blob', () => ({
  put: putMock
}));

import handler from '../../api/feedback.js';

function createMockRes() {
  const result = { statusCode: 200, headers: {}, body: null };
  return {
    result,
    setHeader(name, value) {
      result.headers[name] = value;
    },
    status(code) {
      result.statusCode = code;
      return this;
    },
    json(payload) {
      result.body = payload;
      return this;
    }
  };
}

describe('Contract: POST /api/feedback (Vercel Private Blob)', () => {
  beforeEach(() => {
    putMock.mockReset();
  });

  it('enforces write-only method contract (405 + Allow: POST + no-store for non-POST)', async () => {
    for (const method of ['GET', 'PUT', 'PATCH', 'DELETE']) {
      const res = createMockRes();
      await handler({ method }, res);

      expect(res.result.statusCode).toBe(405);
      expect(res.result.headers.Allow).toBe('POST');
      expect(res.result.headers['Cache-Control']).toBe('no-store');
      expect(res.result.body).toEqual({ error: 'Method not allowed' });
      expect(putMock).not.toHaveBeenCalled();
    }
  });

  it('rejects invalid payloads with HTTP 400 and never writes to Blob storage', async () => {
    const res1 = createMockRes();
    await handler({ method: 'POST', body: { sentiment: 'invalid' } }, res1);
    expect(res1.result.statusCode).toBe(400);
    expect(res1.result.body).toEqual({ error: 'Invalid or missing sentiment' });

    const res2 = createMockRes();
    await handler({ method: 'POST', body: { sentiment: 'happy', comment: 42 } }, res2);
    expect(res2.result.statusCode).toBe(400);
    expect(res2.result.body).toEqual({ error: 'Comment must be a string' });

    expect(putMock).not.toHaveBeenCalled();
  });

  it('writes private JSON blob and returns minimal { ok: true } without leaking blob metadata', async () => {
    putMock.mockResolvedValueOnce({
      url: 'https://secret-store.private.blob.vercel-storage.com/feedback/2026-12-02/file.json',
      pathname: 'feedback/2026-12-02/file.json'
    });

    const res = createMockRes();
    await handler(
      {
        method: 'POST',
        body: {
          sentiment: 'happy',
          comment: '  Loved the light theme!  ',
          screen: 'capture'
        }
      },
      res
    );

    expect(res.result.statusCode).toBe(200);
    expect(res.result.headers['Cache-Control']).toBe('no-store');
    // Minimal response contract: must NOT expose blob URL or pathname to client
    expect(res.result.body).toEqual({ ok: true });
    expect(Object.keys(res.result.body)).toEqual(['ok']);

    // Storage contract with @vercel/blob
    expect(putMock).toHaveBeenCalledTimes(1);
    const [pathname, serializedBody, options] = putMock.mock.calls[0];
    expect(pathname).toMatch(/^feedback\/\d{4}-\d{2}-\d{2}\/.+-[a-f0-9]{12}\.json$/);
    expect(options).toEqual({
      access: 'private',
      contentType: 'application/json',
      addRandomSuffix: false
    });

    const parsed = JSON.parse(serializedBody);
    expect(parsed).toMatchObject({
      sentiment: 'happy',
      comment: 'Loved the light theme!',
      screen: 'capture'
    });
    expect(parsed.id).toMatch(/^[a-f0-9]{12}$/);
    expect(Number.isNaN(Date.parse(parsed.submittedAt))).toBe(false);
  });

  it('returns HTTP 500 with sanitized error when Vercel Blob write fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    putMock.mockRejectedValueOnce(new Error('BLOB_READ_WRITE_TOKEN missing: secret_token_123'));

    const res = createMockRes();
    await handler({ method: 'POST', body: { sentiment: 'sad', comment: 'Failed' } }, res);

    expect(res.result.statusCode).toBe(500);
    expect(res.result.body).toEqual({ error: 'Unable to save feedback right now' });
    expect(JSON.stringify(res.result.body)).not.toContain('secret_token_123');
    expect(errorSpy).toHaveBeenCalledTimes(1);
  });
});
