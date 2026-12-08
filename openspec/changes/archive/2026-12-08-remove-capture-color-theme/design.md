## Context

Issue #11 introduced a dedicated **Settings** page (`screen === 'settings'`) that includes the full labeled **Color theme** switcher (`Auto` / `Light` / `Dark`) alongside font-size controls. Previously, both the Capture header and the Today's Log header also rendered `<ThemeSwitcher />`.

Issue #14 and its follow-up consolidate Color Theme exclusively onto the **Settings** page, removing it from all other pages (Capture and Today's Log), and verify that the selected color theme persists after the app is closed and launched again.

## Goals / Non-Goals

**Goals:**
- Remove the `Color theme` control (`<ThemeSwitcher />`) from all non-Settings screens (Capture and Today's Log) so headers stay clean across all font sizes and mobile widths.
- Keep full labeled color theme selection (`Auto`, `Light`, `Dark`) on the Settings page with existing `localStorage` persistence (`share_toybank_theme_v1`) and synchronous `index.html` boot restoration.
- Verify via automated component and Playwright E2E tests that Color Theme is absent on Capture and Today's Log (Live log + End-of-day report), present in Settings, and persists across app close and relaunch.

**Non-Goals:**
- Changing theme color palettes, CSS variables, or the `share_toybank_theme_v1` persistence key.

## Decisions

### 1. Settings as the Single Home for Color Theme
- **Decision:** Remove `<ThemeSwitcher />` from both the Capture header and Today's Log header in `src/App.jsx`, rendering it exclusively inside the Settings screen and simplifying `ThemeSwitcher` to always display its text labels.
- **Rationale:** Gives Capture and Today's Log headers generous breathing room (especially at `125%` text size on narrow phones), eliminates duplicate UI controls, and keeps both accessibility settings (Text size + Color theme) in one predictable place.

### 2. True Close-and-Relaunch Persistence Testing
- **Decision:** Test omission across Capture + Today's Log and persistence across close/relaunch in both `tests/component/color-theme-settings.test.jsx` (unmount/remount) and `e2e/color-theme-settings.spec.js` (`page.close()` → `context.newPage()` on Desktop & Mobile Chromium).
- **Rationale:** Exercises the full PWA boot lifecycle—including the synchronous `index.html` `<head>` script and React hydration from `localStorage`.

## Risks / Trade-offs

- **[Volunteers toggling theme from Capture or Today's Log now tap Settings first]** → Settings is one tap away via the header gear icon on both Capture and Today's Log.
