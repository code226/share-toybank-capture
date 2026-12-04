import { test, expect } from '@playwright/test';

test.describe('Color theme settings & persistence (Issue #14)', () => {
  test('shows Color Theme only on Settings and persists selected theme after closing and relaunching', async ({
    context,
    page
  }) => {
    await page.goto('/');

    // Front capture screen must NOT display Color Theme control
    await expect(page.getByRole('heading', { name: 'Snap a gift' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Color theme' })).toHaveCount(0);

    // Today's Log (Live log and End-of-day report) must NOT display Color Theme control
    await page.getByRole('button', { name: /Today.?s log/i }).click();
    await expect(page.getByRole('heading', { name: /Today.?s log/i })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Color theme' })).toHaveCount(0);

    await page.getByRole('tab', { name: 'End-of-day report' }).click();
    await expect(page.getByRole('group', { name: 'Color theme' })).toHaveCount(0);

    // Users can change color theme from Settings
    await page.getByRole('button', { name: 'Open settings' }).click();
    await expect(page.getByRole('group', { name: 'Color theme' })).toBeVisible();

    await page.getByRole('button', { name: 'Use dark theme' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // Close the app tab completely and launch it again in a fresh page
    await page.close();

    const page2 = await context.newPage();
    await page2.goto('/');
    await expect(page2.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page2.getByRole('group', { name: 'Color theme' })).toHaveCount(0);

    await page2.getByRole('button', { name: 'Open settings' }).click();
    await expect(page2.getByRole('button', { name: 'Use dark theme' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    // Switch to Light theme, close again, and verify Light persists on relaunch
    await page2.getByRole('button', { name: 'Use light theme' }).click();
    await expect(page2.locator('html')).toHaveAttribute('data-theme', 'light');
    await page2.close();

    const page3 = await context.newPage();
    await page3.goto('/');
    await expect(page3.locator('html')).toHaveAttribute('data-theme', 'light');

    await page3.getByRole('button', { name: 'Open settings' }).click();
    await expect(page3.getByRole('button', { name: 'Use light theme' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });
});
