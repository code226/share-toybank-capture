## Why

Now that the Settings page provides a dedicated **Color theme** (`Auto` / `Light` / `Dark`) section alongside text-size settings, keeping Color Theme switchers on the front Capture screen and Today's Log headers adds unnecessary clutter and tightens mobile header spacing. Consolidating Color Theme exclusively onto the Settings page keeps every volunteer workflow screen clean and focused—addressing Issue #14 and its follow-up.

## What Changes

- Remove the `ThemeSwitcher` (`Color theme`) control from the Capture screen header AND the Today's Log header in `src/App.jsx`, so Color Theme lives exclusively on the **Settings** page (`screen === 'settings'`).
- Simplify `ThemeSwitcher` to always display full labels since it is rendered only on the Settings page.
- Update `e2e/user-feedback.spec.js` so its Light/Dark theme check switches themes through the Settings page.
- Add automated component and Playwright E2E tests verifying that:
  - Neither the Capture screen nor Today's Log (Live log or End-of-day report) displays the Color Theme control.
  - Users can change the color theme (`Light`, `Dark`, `Auto`) from Settings.
  - The selected color theme persists after the app is closed and launched again.

## Capabilities

### New Capabilities
- `color-theme-settings`: Managing the PWA's color theme exclusively from the Settings page (omitted from Capture and Today's Log) and persisting the chosen theme across app close and relaunch.

### Modified Capabilities

## Impact

- **UI (`src/App.jsx`)**:
  - Remove `<ThemeSwitcher />` from both the Capture screen `<header>` and Today's Log `<header>`, keeping it exclusively in the Settings screen.
- **Tests (`tests/component/`, `e2e/`)**:
  - `tests/component/color-theme-settings.test.jsx` verifies omission across Capture and Today's Log (Live log & End-of-day report), Settings theme switching, and unmount/remount persistence via `localStorage`.
  - `e2e/color-theme-settings.spec.js` (Desktop + Mobile Chromium) verifies omission across Capture and Today's Log, Settings theme selection, and persistence after closing the page and launching a fresh page in the same browser context.
  - `e2e/user-feedback.spec.js` switches Light/Dark themes via Settings.
- **No backend, API, or dependency changes required.**
