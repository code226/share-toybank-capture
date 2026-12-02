import { test, expect } from '@playwright/test';

// Minimal valid 1x1 PNG image buffer for realistic gallery photo upload testing
const SAMPLE_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a8b0AAAAASUVORK5CYII=',
  'base64'
);

test.describe('Upload photo gallery picker (Issue #8)', () => {
  test('Upload photo triggers file chooser without capture attribute and analyzes selected image', async ({
    page
  }) => {
    const analyzeRequests = [];
    await page.route('**/api/analyze', async (route) => {
      analyzeRequests.push(route.request().postDataJSON());
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          description: 'Plush Teddy Bear',
          quantity: 1,
          ageGroup: '3-5',
          valueBracket: '$15-25',
          estimatedPrice: 19.99
        })
      });
    });

    await page.goto('/');

    // Assert underlying file input accepts images without forcing the camera app
    const fileInput = page.locator('input[type="file"][aria-label="Upload gift photo"]');
    await expect(fileInput).toHaveAttribute('accept', 'image/*');
    expect(await fileInput.getAttribute('capture')).toBeNull();

    // Trigger file chooser via Upload photo button and pick an existing gallery photo
    const [fileChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.getByRole('button', { name: 'Upload photo' }).click()
    ]);

    await fileChooser.setFiles({
      name: 'teddy-bear.png',
      mimeType: 'image/png',
      buffer: SAMPLE_PNG_BUFFER
    });

    // Confirm Gift dialog opens with analyzed details and thumbnail preview
    const confirmDialog = page.getByRole('dialog', { name: 'Confirm gift' });
    await expect(confirmDialog).toBeVisible();
    await expect(confirmDialog.getByLabel('Gift description')).toHaveValue('Plush Teddy Bear');
    await expect(confirmDialog.getByAltText('Captured gift preview')).toBeVisible();

    expect(analyzeRequests).toHaveLength(1);
    expect(analyzeRequests[0].mimeType).toBe('image/jpeg');
    expect(typeof analyzeRequests[0].imageBase64).toBe('string');
    expect(analyzeRequests[0].imageBase64.length).toBeGreaterThan(10);
  });
});
