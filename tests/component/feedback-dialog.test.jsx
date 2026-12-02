import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('@vercel/analytics/react', () => ({
  Analytics: () => null
}));

import App from '../../src/App.jsx';

describe('Component: User Feedback modal dialog', () => {
  it('opens from Capture footer, disables submit until sentiment is chosen, and tracks character count', async () => {
    const user = userEvent.setup();
    render(<App />);

    const trigger = screen.getByRole('button', { name: 'Feedback' });
    await user.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Share feedback' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');

    const happyBtn = within(dialog).getByRole('button', { name: 'Happy' });
    const mehBtn = within(dialog).getByRole('button', { name: 'Meh' });
    const sadBtn = within(dialog).getByRole('button', { name: 'Sad' });
    const submitBtn = within(dialog).getByRole('button', { name: 'Send feedback' });

    // Initial focus moves to first sentiment button and submit is disabled
    expect(happyBtn).toHaveFocus();
    expect(submitBtn).toBeDisabled();

    // Selecting each sentiment updates aria-pressed exclusively
    await user.click(mehBtn);
    expect(mehBtn).toHaveAttribute('aria-pressed', 'true');
    expect(happyBtn).toHaveAttribute('aria-pressed', 'false');
    expect(sadBtn).toHaveAttribute('aria-pressed', 'false');
    expect(submitBtn).toBeEnabled();

    await user.click(sadBtn);
    expect(sadBtn).toHaveAttribute('aria-pressed', 'true');
    expect(mehBtn).toHaveAttribute('aria-pressed', 'false');

    // Textbox has clear label, placeholder, maxLength, and live counter
    const textarea = within(dialog).getByLabelText('Comments (optional)');
    expect(textarea).toHaveAttribute(
      'placeholder',
      'What worked well or could be improved? (optional)'
    );
    expect(textarea).toHaveAttribute('maxlength', '500');
    expect(within(dialog).getByText('0/500')).toBeInTheDocument();

    await user.type(textarea, 'Fast intake!');
    expect(within(dialog).getByText('12/500')).toBeInTheDocument();
  });

  it("opens from Today's Log footer as well", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Today.?s log/i }));
    const logFeedbackBtn = screen.getByRole('button', { name: 'Share feedback' });
    await user.click(logFeedbackBtn);

    expect(screen.getByRole('dialog', { name: 'Share feedback' })).toBeInTheDocument();
  });

  it('closes on Escape, resets in-memory state on reopen, and restores focus to trigger', async () => {
    const user = userEvent.setup();
    render(<App />);

    const trigger = screen.getByRole('button', { name: 'Feedback' });
    await user.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Share feedback' });
    await user.click(within(dialog).getByRole('button', { name: 'Happy' }));
    await user.type(within(dialog).getByLabelText('Comments (optional)'), 'Draft note');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await waitFor(() => {
      expect(trigger).toHaveFocus();
    });

    // Reopening starts with clean in-memory state
    await user.click(trigger);
    const reopened = screen.getByRole('dialog', { name: 'Share feedback' });
    expect(within(reopened).getByRole('button', { name: 'Happy' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    expect(within(reopened).getByLabelText('Comments (optional)')).toHaveValue('');
    expect(within(reopened).getByRole('button', { name: 'Send feedback' })).toBeDisabled();
  });

  it('traps Tab and Shift+Tab keyboard focus inside the open dialog', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Feedback' }));
    const dialog = screen.getByRole('dialog', { name: 'Share feedback' });

    const closeBtn = within(dialog).getByRole('button', { name: 'Close feedback dialog' });
    const cancelBtn = within(dialog).getByRole('button', { name: 'Cancel' });

    // Wrap backwards from first focusable element (Close button) to last enabled element (Cancel)
    closeBtn.focus();
    await user.tab({ shift: true });
    expect(cancelBtn).toHaveFocus();

    // Wrap forwards from last enabled element (Cancel) back to Close button
    await user.tab();
    expect(closeBtn).toHaveFocus();
  });
});
