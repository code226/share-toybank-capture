## Why

Volunteers using SHARE ToyBank Kiosk Log on different phones, tablets, and lighting conditions have no in-app way to adjust text size when the interface feels too small to read or too large on compact screens. Adding an accessible Settings page with persistent font-size controls (increase, decrease, and reset to default) makes the PWA easier to read and navigate for every volunteer—addressing Issue #11.

## What Changes

- Add an accessible **Settings** page (`screen === 'settings'`) reachable from both the Capture and Today's Log headers (`no-print`), with a Back control returning to the previous screen.
- Add accessible **Text size** controls in Settings:
  - Bounded, percentage-based scale steps (`87.5%` Small, `100%` Default, `112.5%` Large, `125%` Extra large) applied to `<html>` so scaling respects browser/OS base font sizes.
  - Explicit **Decrease (`A−`)** and **Increase (`A+`)** controls (disabled at min/max bounds), a live scale readout (`aria-live="polite"`), a **Reset to default** button, and a compact live text preview card.
  - Surface the existing **Color theme** (`Auto` / `Light` / `Dark`) switcher inside Settings as well so accessibility display preferences live in one predictable place.
- Convert the 22 hardcoded pixel font-size classes (`text-[10px]`, `text-[11px]`, `text-[28px]`) in `src/App.jsx` to `rem` equivalents (`text-[0.625rem]`, `text-[0.6875rem]`, `text-[1.75rem]`) so navigation, labels, pills, dialogs, stat cards, and tables scale uniformly across the entire app.
- Adjust tight mobile containers (such as header actions and modal pill rows) so all screens and Settings controls remain usable without horizontal overflow across all font sizes on mobile and desktop viewports.
- Persist the chosen font scale in `localStorage` (`share_toybank_font_scale_v1`) and apply it synchronously in `index.html` before first paint (alongside theme initialization) to prevent font-size flicker on reload, resetting cleanly to `100%` for `@media print`.
- Add automated unit, component, and Playwright E2E tests (Desktop + Mobile Chromium) verifying scaling, bounds, reset, persistence across reload, keyboard accessibility, and zero horizontal overflow at max font size.

## Capabilities

### New Capabilities
- `font-size-settings`: Accessible in-app Settings page providing persistent font-size increase, decrease, and reset controls that scale typography consistently across the PWA without breaking mobile or desktop usability.

### Modified Capabilities

## Impact

- **HTML Boot Script (`index.html`)**:
  - Read `share_toybank_font_scale_v1` from `localStorage` synchronously in `<head>` and apply `data-font-scale` / `html.style.fontSize` before React mounts.
- **Styling (`src/index.css`)**:
  - Define print-mode `font-size: 100%` override so printed kiosk log sheets keep consistent pagination.
- **UI & State (`src/App.jsx`)**:
  - Add font-scale state/helpers, Settings navigation trigger + Settings page (`screen === 'settings'`), live preview, and `rem` replacements for all hardcoded `text-[*px]` classes.
  - Ensure responsive wrapping/layout safety at `125%` on narrow mobile screens.
- **Tests (`tests/unit/`, `tests/component/`, `e2e/`)**:
  - Add unit tests for scale step helpers, component tests for Settings controls/ARIA/persistence, and Playwright E2E tests across Desktop and Mobile Chromium.
- **No backend, API, or new npm dependencies required.**
