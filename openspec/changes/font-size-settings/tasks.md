## 1. Font-Scale Helpers & Boot Persistence

- [x] 1.1 Create shared font-scale constants and pure helper functions (`FONT_SCALES`, `FONT_SCALE_STORAGE_KEY`, `resolveFontScale`, `stepFontScale`, `getFontScalePercent`) in `src/fontScale.js` (or exported module) for clean reuse and unit testing
- [x] 1.2 Extend the synchronous `<head>` boot script in `index.html` to read `share_toybank_font_scale_v1` from `localStorage` and apply `data-font-scale` and `document.documentElement.style.fontSize` before first paint
- [x] 1.3 Add `@media print { html { font-size: 100% !important; } }` in `src/index.css` so printed reports stay consistently sized

## 2. Settings Page & Responsive `rem` Scaling

- [x] 2.1 Add `fontScale` state and `previousScreen` navigation in `src/App.jsx`, persisting changes to `localStorage` and updating `<html>` `data-font-scale` and `fontSize`
- [x] 2.2 Add accessible **Settings** triggers (`aria-label="Open settings"`, `no-print`) to the Capture and Today's Log headers and build the **Settings** screen (`screen === 'settings'`) with Decrease (`A−`), Increase (`A+`), Reset to default, live `aria-live="polite"` readout, live preview card, and Color theme section
- [x] 2.3 Convert all 22 hardcoded `text-[10px]`, `text-[11px]`, and `text-[28px]` classes in `src/App.jsx` to `rem` equivalents (`text-[0.625rem]`, `text-[0.6875rem]`, `text-[1.75rem]`)
- [x] 2.4 Harden mobile layouts (header flex wrapping and responsive age/value pill grids) so all screens, modals, and Settings controls stay usable with zero horizontal overflow at `125%` on narrow mobile screens

## 3. Automated Tests & Verification

- [x] 3.1 Add unit tests (`tests/unit/font-scale.test.js`) covering valid/invalid preset resolution, stepping up/down with min/max clamping, and percentage lookup
- [x] 3.2 Add component tests (`tests/component/font-size-settings.test.jsx`) verifying Settings navigation/Back return, Increase/Decrease/Reset states and disabled bounds, `localStorage` persistence, and `<html>` `fontSize` updates
- [x] 3.3 Add Playwright E2E tests (`e2e/font-size-settings.spec.js`, Desktop + Mobile Chromium) verifying font-size increase/decrease/reset, computed typography scaling across Capture and Today's Log, persistence across reload, and zero horizontal overflow at `125%`
- [x] 3.4 Validate OpenSpec artifacts with `openspec validate font-size-settings`
- [x] 3.5 Run `npm run build` and `npm run test:report` with zero errors
