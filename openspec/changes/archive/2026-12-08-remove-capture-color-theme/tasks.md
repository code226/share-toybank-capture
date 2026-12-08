## 1. Consolidate Color Theme to Settings Page Only

- [x] 1.1 Remove `<ThemeSwitcher />` from the Capture screen `<header>` and Today's Log `<header>` in `src/App.jsx`, keeping **Color theme** exclusively in the Settings screen

## 2. Update & Add Automated Tests

- [x] 2.1 Update `e2e/user-feedback.spec.js` to switch Light/Dark themes via the Settings page instead of the Capture screen header
- [x] 2.2 Add component tests (`tests/component/color-theme-settings.test.jsx`) verifying Capture and Today's Log (Live log & End-of-day report) omit the Color Theme control, Settings allows switching themes, and the chosen theme persists across app unmount and remount
- [x] 2.3 Add Playwright E2E test (`e2e/color-theme-settings.spec.js`, Desktop + Mobile Chromium) verifying Capture and Today's Log omit Color Theme, Settings switches themes, and the selected theme persists after closing the page and launching a new page in the same browser context
- [x] 2.4 Validate OpenSpec artifacts with `openspec validate remove-capture-color-theme`
- [x] 2.5 Run `npm run build` and `npm run test:report` with zero errors
