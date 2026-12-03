## Why

Now that the Settings page provides a dedicated **Color theme** (`Auto` / `Light` / `Dark`) section alongside text-size settings, keeping the Color Theme switcher in the front Capture screen header adds unnecessary clutter and tightens mobile header spacing. Removing it from the front Capture screen keeps the volunteer intake screen clean and focused—addressing Issue #14.

## What Changes

- Remove the `ThemeSwitcher` (`Color theme`) control from the front Capture screen header in `src/App.jsx`, leaving only the brand badge on the left and **Settings** + **Today's log** on the right.
- Keep the **Color theme** control fully available on the **Settings** page (`screen === 'settings'`).
- Update `e2e/user-feedback.spec.js` so its Light/Dark theme check switches themes through the Settings page instead of expecting `ThemeSwitcher` on the Capture screen.
- Add automated component and Playwright E2E tests verifying that:
  - The front Capture screen no longer renders the Color Theme control.
  - Users can change the color theme (`Light`, `Dark`, `Auto`) from Settings.
  - The selected color theme persists after the app is closed and launched again.

## Capabilities

### New Capabilities
- `color-theme-settings`: Managing the PWA's color theme from the Settings page (without showing the Color Theme control on the front Capture screen) and persisting the chosen theme across app close and relaunch.

### Modified Capabilities

## Impact

- **UI (`src/App.jsx`)**:
  - Remove `<ThemeSwitcher preference={themePreference} onChange={setThemePreference} />` from the Capture screen `<header>`.
- **Tests (`tests/component/`, `e2e/`)**:
  - Add `tests/component/color-theme-settings.test.jsx` verifying Capture header omission, Settings theme switching, and unmount/remount persistence via `localStorage`.
  - Add `e2e/color-theme-settings.spec.js` (Desktop + Mobile Chromium) verifying Capture header omission, Settings theme selection, and persistence after closing the page/tab and opening a fresh page in the same browser context.
  - Update `e2e/user-feedback.spec.js` to switch Light/Dark themes via Settings.
- **No backend, API, or dependency changes required.**
