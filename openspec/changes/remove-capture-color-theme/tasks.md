## 1. Remove Color Theme from Front Capture Screen

- [x] 1.1 Remove `<ThemeSwitcher preference={themePreference} onChange={setThemePreference} />` from the Capture screen `<header>` in `src/App.jsx` while keeping the **Color theme** control in the Settings screen

## 2. Update & Add Automated Tests

- [x] 2.1 Update `e2e/user-feedback.spec.js` to switch Light/Dark themes via the Settings page instead of the Capture screen header
- [x] 2.2 Add component test (`tests/component/color-theme-settings.test.jsx`) verifying the Capture screen omits the Color Theme control, Settings allows switching themes, and the chosen theme persists across app unmount and remount
- [x] 2.3 Add Playwright E2E test (`e2e/color-theme-settings.spec.js`, Desktop + Mobile Chromium) verifying the Capture screen omits Color Theme, Settings switches themes, and the selected theme persists after closing the page and launching a new page in the same browser context
- [x] 2.4 Validate OpenSpec artifacts with `openspec validate remove-capture-color-theme`
- [x] 2.5 Run `npm run build` and `npm run test:report` with zero errors
