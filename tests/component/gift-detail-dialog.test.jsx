import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('@vercel/analytics/react', () => ({
  Analytics: () => null
}));

import App from '../../src/App.jsx';

function seedTodayGift(overrides = {}) {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const todayKey = `${y}-${m}-${d}`;

  const item = {
    id: 'gift-1',
    dateKey: todayKey,
    timeStr: '2:15 PM',
    description: 'Lego Fire Truck',
    quantity: 1,
    ageGroup: '6-9',
    valueBracket: '$15-25',
    estimatedPrice: 20,
    photo: null,
    thumbnail: null,
    ...overrides
  };

  window.localStorage.setItem('share_toybank_local_log_v2', JSON.stringify([item]));
  return item;
}

describe("Component: Gift Detail dialog opened from Today's Log (Issue #10)", () => {
  it('opens without focusing any input element and keeps inputs editable on user interaction', async () => {
    seedTodayGift();
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Today.?s log/i }));
    const itemBtn = screen.getByRole('button', { name: /View and edit Lego Fire Truck/i });
    await user.click(itemBtn);

    const dialog = screen.getByRole('dialog', { name: 'Gift details' });
    const descInput = within(dialog).getByLabelText('Gift description');
    const qtyInput = within(dialog).getByLabelText('Qty');

    // Opening the dialog must NOT auto-focus any input element (prevents mobile keyboard popup)
    expect(descInput).not.toHaveFocus();
    expect(qtyInput).not.toHaveFocus();
    expect(document.activeElement?.tagName).not.toBe('INPUT');
    expect(document.activeElement?.tagName).not.toBe('TEXTAREA');
    expect(dialog.contains(document.activeElement)).toBe(true);

    // User can still focus and edit inputs normally
    await user.click(descInput);
    expect(descInput).toHaveFocus();
    await user.clear(descInput);
    await user.type(descInput, 'Lego City Fire Truck');

    const saveBtn = within(dialog).getByRole('button', { name: 'Save changes' });
    expect(saveBtn).toBeEnabled();
    await user.click(saveBtn);

    expect(screen.queryByRole('dialog', { name: 'Gift details' })).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /View and edit Lego City Fire Truck/i })
    ).toBeInTheDocument();
  });

  it('traps Shift+Tab and Tab focus inside the dialog and restores focus on Escape', async () => {
    seedTodayGift();
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Today.?s log/i }));
    const itemBtn = screen.getByRole('button', { name: /View and edit Lego Fire Truck/i });
    await user.click(itemBtn);

    const dialog = screen.getByRole('dialog', { name: 'Gift details' });
    const closeHeaderBtn = within(dialog).getByRole('button', {
      name: 'Close gift details dialog'
    });
    const closeFooterBtn = within(dialog).getByRole('button', { name: 'Close' });

    // Shift+Tab from focused non-input container wraps to last enabled button inside dialog
    await user.tab({ shift: true });
    expect(closeFooterBtn).toHaveFocus();

    // Forward Tab from last enabled button wraps to first focusable button inside dialog
    await user.tab();
    expect(closeHeaderBtn).toHaveFocus();

    // Escape closes and restores focus to triggering item button
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Gift details' })).not.toBeInTheDocument();
    await waitFor(() => {
      expect(itemBtn).toHaveFocus();
    });
  });
});
