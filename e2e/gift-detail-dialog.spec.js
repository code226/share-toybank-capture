import { test, expect } from '@playwright/test';

test.describe("Gift Detail dialog from Today's Log (Issue #10)", () => {
  test('opens without auto-focusing any input and allows editing when user clicks into input', async ({
    page
  }) => {
    await page.goto('/');

    // Create a logged gift via Manual entry
    await page.getByRole('button', { name: 'Manual entry' }).click();
    const confirmDialog = page.getByRole('dialog', { name: 'Confirm gift' });
    await confirmDialog.getByLabel('Gift description').fill('Wooden Train Set');
    await confirmDialog.getByRole('button', { name: 'Save to Log' }).click();
    await expect(confirmDialog).toBeHidden();

    // Navigate to Today's Log and open the logged gift
    await page.getByRole('button', { name: /Today.?s log/i }).click();
    const scrollBefore = await page.evaluate(() => window.scrollY);

    await page.getByRole('button', { name: /View and edit Wooden Train Set/i }).click();
    const detailDialog = page.getByRole('dialog', { name: 'Gift details' });
    await expect(detailDialog).toBeVisible();

    const descInput = detailDialog.getByLabel('Gift description');
    const qtyInput = detailDialog.getByLabel('Qty');

    // No input is auto-focused on open and page scroll did not jump
    await expect(descInput).not.toBeFocused();
    await expect(qtyInput).not.toBeFocused();
    const activeTag = await page.evaluate(() => document.activeElement?.tagName || '');
    expect(activeTag).not.toBe('INPUT');
    expect(activeTag).not.toBe('TEXTAREA');
    const scrollAfter = await page.evaluate(() => window.scrollY);
    expect(scrollAfter).toBe(scrollBefore);

    // Clicking the input focuses it normally and saves edits back to Today's Log
    await descInput.click();
    await expect(descInput).toBeFocused();
    await descInput.fill('Deluxe Wooden Train Set');
    await detailDialog.getByRole('button', { name: 'Save changes' }).click();

    await expect(detailDialog).toBeHidden();
    await expect(
      page.getByRole('button', { name: /View and edit Deluxe Wooden Train Set/i })
    ).toBeVisible();
  });
});
