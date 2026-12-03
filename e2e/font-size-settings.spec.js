import { test, expect } from '@playwright/test';

async function assertNoHorizontalOverflow(page) {
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  expect(hasOverflow).toBe(false);
}

test.describe('Accessible font-size settings (Issue #11)', () => {
  test('scales text across screens, persists across reload, resets cleanly, and avoids overflow at max size', async ({
    page
  }) => {
    await page.goto('/');

    const captureHeading = page.getByRole('heading', { name: 'Snap a gift' });
    const defaultHeadingPx = await captureHeading.evaluate((el) =>
      parseFloat(window.getComputedStyle(el).fontSize)
    );

    // Open Settings and increase font size to Extra large (125%)
    await page.getByRole('button', { name: 'Open settings' }).click();
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();

    const increaseBtn = page.getByRole('button', { name: 'Increase text size' });
    await increaseBtn.click();
    await increaseBtn.click();

    await expect(page.locator('html')).toHaveAttribute('data-font-scale', 'xl');
    await expect(increaseBtn).toBeDisabled();
    await assertNoHorizontalOverflow(page);

    // Return to Capture and verify heading scaled up proportionally with no overflow
    await page.getByRole('button', { name: 'Capture' }).click();
    const largerHeadingPx = await captureHeading.evaluate((el) =>
      parseFloat(window.getComputedStyle(el).fontSize)
    );
    expect(largerHeadingPx).toBeGreaterThan(defaultHeadingPx * 1.2);
    await assertNoHorizontalOverflow(page);

    // Open Manual entry modal at 125% and verify zero overflow
    await page.getByRole('button', { name: 'Manual entry' }).click();
    const confirmDialog = page.getByRole('dialog', { name: 'Confirm gift' });
    await expect(confirmDialog).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await confirmDialog.getByRole('button', { name: 'Close confirm gift dialog' }).click();

    // Navigate to Today's Log at 125% and verify zero overflow
    await page.getByRole('button', { name: /Today.?s log/i }).click();
    await expect(page.getByRole('heading', { name: /Today.?s log/i })).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // Reload page and confirm 125% preference persisted across sessions
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-font-scale', 'xl');
    const persistedHeadingPx = await page
      .getByRole('heading', { name: 'Snap a gift' })
      .evaluate((el) => parseFloat(window.getComputedStyle(el).fontSize));
    expect(persistedHeadingPx).toBeGreaterThan(defaultHeadingPx * 1.2);

    // Open Settings, reset to default, and verify restoration
    await page.getByRole('button', { name: 'Open settings' }).click();
    const resetBtn = page.getByRole('button', { name: /Reset to default/i });
    await expect(resetBtn).toBeEnabled();
    await resetBtn.click();

    await expect(page.locator('html')).toHaveAttribute('data-font-scale', 'md');
    await expect(resetBtn).toBeDisabled();

    // Decrease to Small (87.5%) and confirm smaller text applies
    const decreaseBtn = page.getByRole('button', { name: 'Decrease text size' });
    await decreaseBtn.click();
    await expect(page.locator('html')).toHaveAttribute('data-font-scale', 'sm');
    await expect(decreaseBtn).toBeDisabled();
    await page.getByRole('button', { name: 'Capture' }).click();

    const smallerHeadingPx = await page
      .getByRole('heading', { name: 'Snap a gift' })
      .evaluate((el) => parseFloat(window.getComputedStyle(el).fontSize));
    expect(smallerHeadingPx).toBeLessThan(defaultHeadingPx * 0.92);
  });
});
