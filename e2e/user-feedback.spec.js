import { test, expect } from '@playwright/test';

async function assertNoDeviceFeedbackStorage(page) {
  const storageSnapshot = await page.evaluate(() => ({
    localKeys: Object.keys(window.localStorage),
    sessionKeys: Object.keys(window.sessionStorage),
    localValues: Object.values(window.localStorage),
    sessionValues: Object.values(window.sessionStorage)
  }));

  for (const key of [...storageSnapshot.localKeys, ...storageSnapshot.sessionKeys]) {
    expect(key.toLowerCase()).not.toContain('feedback');
  }
  for (const val of [...storageSnapshot.localValues, ...storageSnapshot.sessionValues]) {
    expect(val).not.toContain('Super smooth kiosk workflow');
    expect(val).not.toContain('Needs better lighting tips');
  }
}

test.describe('User feedback flow (Issue #5)', () => {
  test('submits Happy feedback with optional comment and shows confirmation', async ({ page }) => {
    const requests = [];
    await page.route('**/api/feedback', async (route) => {
      const req = route.request();
      requests.push({
        method: req.method(),
        body: req.postDataJSON()
      });
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true })
      });
    });

    await page.goto('/');

    const feedbackButton = page.getByRole('button', { name: 'Feedback' });
    await expect(feedbackButton).toBeVisible();
    await feedbackButton.click();

    const dialog = page.getByRole('dialog', { name: 'Share feedback' });
    await expect(dialog).toBeVisible();

    const submitButton = dialog.getByRole('button', { name: 'Send feedback' });
    await expect(submitButton).toBeDisabled();

    // Select Happy
    const happyBtn = dialog.getByRole('button', { name: 'Happy' });
    await happyBtn.click();
    await expect(happyBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(dialog.getByRole('button', { name: 'Meh' })).toHaveAttribute('aria-pressed', 'false');
    await expect(dialog.getByRole('button', { name: 'Sad' })).toHaveAttribute('aria-pressed', 'false');
    await expect(submitButton).toBeEnabled();

    // Verify textbox label, placeholder, and live character counter
    const commentBox = dialog.getByLabel('Comments (optional)');
    await expect(commentBox).toHaveAttribute(
      'placeholder',
      'What worked well or could be improved? (optional)'
    );
    await commentBox.fill('  Super smooth kiosk workflow!  ');
    await expect(dialog.getByText('32/500')).toBeVisible();

    await submitButton.click();

    // Verify confirmation state
    const confirmDialog = page.getByRole('dialog', { name: 'Thank you!' });
    await expect(confirmDialog.getByRole('status')).toContainText('Thank you!');
    await expect(confirmDialog.getByText('Your feedback was received.')).toBeVisible();

    expect(requests).toHaveLength(1);
    expect(requests[0]).toEqual({
      method: 'POST',
      body: {
        sentiment: 'happy',
        comment: 'Super smooth kiosk workflow!',
        screen: 'capture'
      }
    });

    // Verify nothing was persisted to device storage
    await assertNoDeviceFeedbackStorage(page);

    // Close via Done and verify focus returns to trigger
    await confirmDialog.getByRole('button', { name: 'Done' }).click();
    await expect(confirmDialog).toBeHidden();
    await expect(feedbackButton).toBeFocused();
  });

  test('submits Meh feedback without a comment and shows confirmation', async ({ page }) => {
    const requests = [];
    await page.route('**/api/feedback', async (route) => {
      requests.push(route.request().postDataJSON());
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true })
      });
    });

    await page.goto('/');
    await page.getByRole('button', { name: 'Feedback' }).click();

    const dialog = page.getByRole('dialog', { name: 'Share feedback' });
    const mehBtn = dialog.getByRole('button', { name: 'Meh' });
    await mehBtn.click();
    await expect(mehBtn).toHaveAttribute('aria-pressed', 'true');

    await dialog.getByRole('button', { name: 'Send feedback' }).click();
    const confirmDialog = page.getByRole('dialog', { name: 'Thank you!' });
    await expect(confirmDialog.getByText('Your feedback was received.')).toBeVisible();

    expect(requests).toEqual([
      {
        sentiment: 'meh',
        comment: '',
        screen: 'capture'
      }
    ]);
    await assertNoDeviceFeedbackStorage(page);
  });

  test("submits Sad feedback from Today's Log screen with comment", async ({ page }) => {
    const requests = [];
    await page.route('**/api/feedback', async (route) => {
      requests.push(route.request().postDataJSON());
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true })
      });
    });

    await page.goto('/');
    await page.getByRole('button', { name: /Today.?s log/i }).click();
    await expect(page.getByRole('heading', { name: /Today.?s log/i })).toBeVisible();

    const shareFeedbackBtn = page.getByRole('button', { name: 'Share feedback' });
    await shareFeedbackBtn.click();

    const dialog = page.getByRole('dialog', { name: 'Share feedback' });
    const sadBtn = dialog.getByRole('button', { name: 'Sad' });
    await sadBtn.click();
    await expect(sadBtn).toHaveAttribute('aria-pressed', 'true');

    await dialog.getByLabel('Comments (optional)').fill('Needs better lighting tips');
    await dialog.getByRole('button', { name: 'Send feedback' }).click();

    const confirmDialog = page.getByRole('dialog', { name: 'Thank you!' });
    await expect(confirmDialog.getByText('Your feedback was received.')).toBeVisible();
    expect(requests).toEqual([
      {
        sentiment: 'sad',
        comment: 'Needs better lighting tips',
        screen: 'log'
      }
    ]);
    await assertNoDeviceFeedbackStorage(page);
  });

  test('shows retryable inline error on server failure without saving locally', async ({ page }) => {
    let attempt = 0;
    await page.route('**/api/feedback', async (route) => {
      attempt += 1;
      if (attempt === 1) {
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Unable to save feedback right now' })
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true })
        });
      }
    });

    await page.goto('/');
    await page.getByRole('button', { name: 'Feedback' }).click();

    const dialog = page.getByRole('dialog', { name: 'Share feedback' });
    await dialog.getByRole('button', { name: 'Sad' }).click();
    const commentBox = dialog.getByLabel('Comments (optional)');
    await commentBox.fill('Needs better lighting tips');

    await dialog.getByRole('button', { name: 'Send feedback' }).click();

    // Error alert shown, input preserved in memory, nothing written to device storage
    await expect(dialog.getByRole('alert')).toContainText(
      "Couldn't send feedback right now. Please try again."
    );
    await expect(dialog.getByRole('button', { name: 'Sad' })).toHaveAttribute('aria-pressed', 'true');
    await expect(commentBox).toHaveValue('Needs better lighting tips');
    await assertNoDeviceFeedbackStorage(page);

    // Retry succeeds
    await dialog.getByRole('button', { name: 'Send feedback' }).click();
    const confirmDialog = page.getByRole('dialog', { name: 'Thank you!' });
    await expect(confirmDialog.getByText('Your feedback was received.')).toBeVisible();
    expect(attempt).toBe(2);
  });

  test('supports keyboard Escape close, Light/Dark themes, and mobile layout without overflow', async ({
    page
  }) => {
    await page.goto('/');

    // Switch to Light theme via Settings and verify dialog opens cleanly
    await page.getByRole('button', { name: 'Open settings' }).click();
    await page.getByRole('button', { name: 'Use light theme' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.getByRole('button', { name: 'Capture' }).click();

    const feedbackButton = page.getByRole('button', { name: 'Feedback' });
    await feedbackButton.click();

    const dialog = page.getByRole('dialog', { name: 'Share feedback' });
    await expect(dialog).toBeVisible();

    // First sentiment button receives focus on open
    await expect(dialog.getByRole('button', { name: 'Happy' })).toBeFocused();

    // Verify no horizontal overflow on desktop or mobile viewports
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasOverflow).toBe(false);

    // Escape closes dialog and restores focus to trigger
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(feedbackButton).toBeFocused();

    // Switch to Dark theme via Settings, return, reopen, and verify state was reset
    await page.getByRole('button', { name: 'Open settings' }).click();
    await page.getByRole('button', { name: 'Use dark theme' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: 'Capture' }).click();
    await page.getByRole('button', { name: 'Feedback' }).click();
    await expect(dialog.getByRole('button', { name: 'Happy' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    await expect(dialog.getByLabel('Comments (optional)')).toHaveValue('');
  });
});
