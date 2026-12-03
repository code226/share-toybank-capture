import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('@vercel/analytics/react', () => ({
  Analytics: () => null
}));

import App from '../../src/App.jsx';
import { FONT_SCALE_STORAGE_KEY } from '../../src/fontScale.js';

describe('Component: Accessible font-size settings (Issue #11)', () => {
  it('opens Settings from Capture, adjusts font size with bounds and reset, and persists to localStorage', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(document.documentElement.dataset.fontScale).toBe('md');
    expect(document.documentElement.style.fontSize).toBe('100%');

    await user.click(screen.getByRole('button', { name: 'Open settings' }));
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();

    const decreaseBtn = screen.getByRole('button', { name: 'Decrease text size' });
    const increaseBtn = screen.getByRole('button', { name: 'Increase text size' });
    const resetBtn = screen.getByRole('button', { name: /Reset to default/i });

    expect(decreaseBtn).toBeEnabled();
    expect(increaseBtn).toBeEnabled();
    expect(resetBtn).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('100% · Default');

    // Increase twice to reach max (125% Extra large)
    await user.click(increaseBtn);
    expect(document.documentElement.style.fontSize).toBe('112.5%');
    expect(window.localStorage.getItem(FONT_SCALE_STORAGE_KEY)).toBe('lg');
    expect(resetBtn).toBeEnabled();

    await user.click(increaseBtn);
    expect(document.documentElement.style.fontSize).toBe('125%');
    expect(window.localStorage.getItem(FONT_SCALE_STORAGE_KEY)).toBe('xl');
    expect(increaseBtn).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('125% · Extra large');

    // Reset back to default (100%)
    await user.click(resetBtn);
    expect(document.documentElement.style.fontSize).toBe('100%');
    expect(window.localStorage.getItem(FONT_SCALE_STORAGE_KEY)).toBe('md');
    expect(resetBtn).toBeDisabled();

    // Decrease to min (87.5% Small)
    await user.click(decreaseBtn);
    expect(document.documentElement.style.fontSize).toBe('87.5%');
    expect(window.localStorage.getItem(FONT_SCALE_STORAGE_KEY)).toBe('sm');
    expect(decreaseBtn).toBeDisabled();

    // Back button returns to Capture
    await user.click(screen.getByRole('button', { name: 'Capture' }));
    expect(screen.getByRole('heading', { name: 'Snap a gift' })).toBeInTheDocument();
  });

  it("opens Settings from Today's Log and returns to Today's Log via Back", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Today.?s log/i }));
    await user.click(screen.getByRole('button', { name: 'Open settings' }));

    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Today.?s log/i }));
    expect(screen.getByRole('heading', { name: /Today.?s log/i })).toBeInTheDocument();
  });

  it('restores persisted font scale on mount and falls back cleanly on invalid stored value', () => {
    window.localStorage.setItem(FONT_SCALE_STORAGE_KEY, 'xl');
    const { unmount } = render(<App />);
    expect(document.documentElement.dataset.fontScale).toBe('xl');
    expect(document.documentElement.style.fontSize).toBe('125%');
    unmount();

    window.localStorage.setItem(FONT_SCALE_STORAGE_KEY, 'not-a-valid-scale');
    render(<App />);
    expect(document.documentElement.dataset.fontScale).toBe('md');
    expect(document.documentElement.style.fontSize).toBe('100%');
  });
});
