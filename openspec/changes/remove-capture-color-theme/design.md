## Context

Issue #11 introduced a dedicated **Settings** page (`screen === 'settings'`) that includes the full labeled **Color theme** switcher (`Auto` / `Light` / `Dark`) alongside font-size controls. Meanwhile, the front Capture screen header still renders the icon-only `<ThemeSwitcher />` right beside the **Settings** button and **Today's log** link.

Issue #14 requests removing the Color Theme control from the front Capture screen, keeping theme selection available in Settings, and adding a test that verifies the selected color theme persists after the app is closed and launched again.

## Goals / Non-Goals

**Goals:**
- Remove the `Color theme` control (`<ThemeSwitcher />`) from the front Capture screen header so the Capture screen stays clean and uncluttered across all font sizes and mobile widths.
- Preserve full color theme selection (`Auto`, `Light`, `Dark`) inside the Settings page and keep `localStorage` persistence (`share_toybank_theme_v1`) + synchronous `index.html` boot restoration working identically.
- Add explicit automated component and Playwright E2E tests verifying theme persistence across closing and relaunching the app.
- Update existing Playwright E2E tests (`e2e/user-feedback.spec.js`) that previously clicked the Capture header's theme buttons to switch themes via Settings instead.

**Non-Goals:**
- Changing theme color palettes, CSS variables, or the `share_toybank_theme_v1` persistence key.
- Removing the Today's Log header theme control unless requested separately (Issue #14 specifically scopes removal to the front Capture screen).

## Decisions

### 1. Remove `ThemeSwitcher` Only from the Capture Screen Header
- **Decision:** Delete `<ThemeSwitcher preference={themePreference} onChange={setThemePreference} />` from the Capture screen `<header>` in `src/App.jsx`, keeping the brand indicator on the left and the **Settings** button + **Today's log** button on the right.
- **Rationale:** Directly satisfies Issue #14, gives the Capture header generous room even at `125%` Extra large text size on narrow phones, and keeps Settings one tap away for changing theme or text size.

### 2. True Close-and-Relaunch Persistence Testing
- **Decision:** Test persistence across close and relaunch in two complementary ways:
  - **Component test (`tests/component/color-theme-settings.test.jsx`):** Select Light or Dark in Settings, unmount `<App />`, clear/inspect DOM as appropriate, and mount a fresh `<App />` instance to confirm `share_toybank_theme_v1` restores the selected theme.
  - **Playwright E2E test (`e2e/color-theme-settings.spec.js`):** Open `/`, assert the Capture screen has no `Color theme` control, navigate to Settings, select Light (and also test Dark), **close the browser page (`await page.close()`)**, open a brand-new page in the same `BrowserContext` (`await context.newPage()`), navigate to `/`, and assert `html[data-theme]` and the Settings `aria-pressed` state match the previously saved theme.
- **Rationale:** Closing the Playwright page and launching a fresh page in the same browser context exercises the full PWA boot lifecycle—including the synchronous `index.html` `<head>` script and React state hydration from `localStorage`.

### 3. Keep Existing E2E Suite Compatible
- **Decision:** Update `e2e/user-feedback.spec.js`'s Light/Dark theme test to switch themes through Settings (click `Open settings` → click `Use light theme` / `Use dark theme` → return to `Capture`).
- **Rationale:** Prevents breaking existing E2E tests once the Capture header `ThemeSwitcher` is removed.

## Risks / Trade-offs

- **[Volunteers accustomed to toggling theme directly on Capture now tap Settings first]** → Settings is a single tap away via the gear icon in the exact same header area, and keeps both accessibility controls (Text size + Color theme) grouped together.
