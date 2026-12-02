import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { putMock } = vi.hoisted(() => ({
  putMock: vi.fn()
}));

vi.mock('@vercel/blob', () => ({
  put: putMock
}));

vi.mock('@vercel/analytics/react', () => ({
  Analytics: () => null
}));

import feedbackHandler from '../../api/feedback.js';
import App from '../../src/App.jsx';

/**
 * Wires browser fetch('/api/feedback') directly into the real Vercel serverless handler
 * so frontend + API validation + private blob storage options are tested together.
 */
function wireFetchToFeedbackHandler() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url;
    if (url.endsWith('/api/feedback')) {
      const resState = { statusCode: 200, headers: {}, body: null };
      const mockRes = {
        setHeader(k, v) {
          resState.headers[k] = v;
        },
        status(code) {
          resState.statusCode = code;
          return this;
        },
        json(payload) {
          resState.body = payload;
          return this;
        }
      };

      const parsedBody = init.body ? JSON.parse(init.body) : undefined;
      await feedbackHandler({ method: init.method || 'GET', body: parsedBody }, mockRes);

      return {
        ok: resState.statusCode >= 200 && resState.statusCode < 300,
        status: resState.statusCode,
        json: async () => resState.body,
        text: async () => JSON.stringify(resState.body)
      };
    }
    throw new Error(`Unexpected fetch URL in integration test: ${url}`);
  });
}

function expectNoFeedbackInDeviceStorage() {
  for (const key of [
    ...Object.keys(window.localStorage),
    ...Object.keys(window.sessionStorage)
  ]) {
    expect(key.toLowerCase()).not.toContain('feedback');
  }
}

describe('Integration: App UI <-> POST /api/feedback <-> Vercel Private Blob', () => {
  beforeEach(() => {
    putMock.mockReset();
    wireFetchToFeedbackHandler();
  });

  it('submits Happy feedback with comment through the real handler into private Vercel Blob', async () => {
    putMock.mockResolvedValueOnce({ url: 'https://private.blob/feedback.json' });
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Feedback' }));
    const dialog = screen.getByRole('dialog', { name: 'Share feedback' });

    await user.click(within(dialog).getByRole('button', { name: 'Happy' }));
    await user.type(
      within(dialog).getByLabelText('Comments (optional)'),
      '  Super intuitive on mobile  '
    );
    await user.click(within(dialog).getByRole('button', { name: 'Send feedback' }));

    const confirmDialog = await screen.findByRole('dialog', { name: 'Thank you!' });
    expect(within(confirmDialog).getByText('Your feedback was received.')).toBeInTheDocument();

    expect(putMock).toHaveBeenCalledTimes(1);
    const [pathname, rawJson, options] = putMock.mock.calls[0];
    expect(pathname).toMatch(/^feedback\/\d{4}-\d{2}-\d{2}\/.+\.json$/);
    expect(options).toEqual({
      access: 'private',
      contentType: 'application/json',
      addRandomSuffix: false
    });
    expect(JSON.parse(rawJson)).toMatchObject({
      sentiment: 'happy',
      comment: 'Super intuitive on mobile',
      screen: 'capture'
    });

    expectNoFeedbackInDeviceStorage();

    await user.click(within(confirmDialog).getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('submits Meh (no comment) and Sad (from Today’s Log) through the real handler', async () => {
    putMock.mockResolvedValue({ url: 'https://private.blob/feedback.json' });
    const user = userEvent.setup();
    render(<App />);

    // 1. Meh without comment from Capture
    await user.click(screen.getByRole('button', { name: 'Feedback' }));
    let dialog = screen.getByRole('dialog', { name: 'Share feedback' });
    await user.click(within(dialog).getByRole('button', { name: 'Meh' }));
    await user.click(within(dialog).getByRole('button', { name: 'Send feedback' }));
    const confirm1 = await screen.findByRole('dialog', { name: 'Thank you!' });
    await user.click(within(confirm1).getByRole('button', { name: 'Done' }));

    // 2. Sad with comment from Today's Log
    await user.click(screen.getByRole('button', { name: /Today.?s log/i }));
    await user.click(screen.getByRole('button', { name: 'Share feedback' }));
    dialog = screen.getByRole('dialog', { name: 'Share feedback' });
    await user.click(within(dialog).getByRole('button', { name: 'Sad' }));
    await user.type(within(dialog).getByLabelText('Comments (optional)'), 'Camera was slow');
    await user.click(within(dialog).getByRole('button', { name: 'Send feedback' }));
    await screen.findByRole('dialog', { name: 'Thank you!' });

    expect(putMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(putMock.mock.calls[0][1])).toMatchObject({
      sentiment: 'meh',
      comment: '',
      screen: 'capture'
    });
    expect(JSON.parse(putMock.mock.calls[1][1])).toMatchObject({
      sentiment: 'sad',
      comment: 'Camera was slow',
      screen: 'log'
    });
    expectNoFeedbackInDeviceStorage();
  });

  it('handles Blob write failure with retryable inline error and succeeds on retry without local storage', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    putMock
      .mockRejectedValueOnce(new Error('Blob unavailable'))
      .mockResolvedValueOnce({ url: 'https://private.blob/feedback.json' });

    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Feedback' }));
    const dialog = screen.getByRole('dialog', { name: 'Share feedback' });

    await user.click(within(dialog).getByRole('button', { name: 'Sad' }));
    const textarea = within(dialog).getByLabelText('Comments (optional)');
    await user.type(textarea, 'Temporary Wi-Fi hiccup');
    await user.click(within(dialog).getByRole('button', { name: 'Send feedback' }));

    // First attempt fails -> alert shown, state preserved, no device storage
    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent("Couldn't send feedback right now. Please try again.");
    expect(within(dialog).getByRole('button', { name: 'Sad' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(textarea).toHaveValue('Temporary Wi-Fi hiccup');
    expectNoFeedbackInDeviceStorage();

    // Retry succeeds through the real handler
    await user.click(within(dialog).getByRole('button', { name: 'Send feedback' }));
    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: 'Thank you!' })).toBeInTheDocument();
    });
    expect(putMock).toHaveBeenCalledTimes(2);
    expectNoFeedbackInDeviceStorage();
  });
});
