import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('@vercel/analytics/react', () => ({
  Analytics: () => null
}));

import App from '../../src/App.jsx';

describe('Component: Color theme lives only on Settings page (Issue #14)', () => {
  it('does not display the Color Theme control on Capture or Today’s Log (Live log or End-of-day report)', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Capture screen
    expect(screen.getByRole('heading', { name: 'Snap a gift' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Color theme' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Use light theme' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Use dark theme' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open settings' })).toBeInTheDocument();

    // Today's Log -> Live log tab
    await user.click(screen.getByRole('button', { name: /Today.?s log/i }));
    expect(screen.getByRole('heading', { name: /Today.?s log/i })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Color theme' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open settings' })).toBeInTheDocument();

    // Today's Log -> End-of-day report tab
    await user.click(screen.getByRole('tab', { name: 'End-of-day report' }));
    expect(screen.queryByRole('group', { name: 'Color theme' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open settings' })).toBeInTheDocument();
  });

  it('allows changing color theme in Settings and persists the selection across app close and relaunch', async () => {
    const user = userEvent.setup();
    const firstSession = render(<App />);

    // Open Settings and switch to Dark theme
    await user.click(screen.getByRole('button', { name: 'Open settings' }));
    expect(screen.getByRole('group', { name: 'Color theme' })).toBeInTheDocument();

    const darkBtn = screen.getByRole('button', { name: 'Use dark theme' });
    await user.click(darkBtn);
    expect(darkBtn).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem('share_toybank_theme_v1')).toBe('dark');

    // Simulate closing the app (unmount + clear DOM attribute) and launching it again
    firstSession.unmount();
    delete document.documentElement.dataset.theme;

    render(<App />);
    expect(document.documentElement.dataset.theme).toBe('dark');

    await user.click(screen.getByRole('button', { name: 'Open settings' }));
    expect(screen.getByRole('button', { name: 'Use dark theme' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });
});
