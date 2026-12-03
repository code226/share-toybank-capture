## Context

SHARE ToyBank Kiosk Log is a mobile-first React 19 + Tailwind CSS v4 PWA with two primary screens (`capture` and `log`), modal dialogs (Confirm Gift, Gift Detail & Edit, User Feedback), and Light/Dark/System theme persistence (`share_toybank_theme_v1`) initialized synchronously in `index.html`.

Currently, there is no Settings page and no in-app text-size control. While most typography uses Tailwind's `rem`-based scale (`text-xs`, `text-sm`, `text-base`, `text-2xl`), `src/App.jsx` also contains 22 hardcoded pixel font-size classes (`text-[10px]`, `text-[11px]`, `text-[28px]`) that ignore root `font-size` scaling.

Issue #11 asks for an accessible Settings page where volunteers can increase, decrease, or reset the app's font size, applied consistently across navigation and content, remaining usable across supported screen sizes, and persisting across sessions.

## Goals / Non-Goals

**Goals:**
- Provide an accessible **Settings** page reachable from both the Capture and Today's Log screens, returning cleanly to whichever screen the user came from.
- Offer intuitive **Decrease**, **Increase**, and **Reset to default** text-size controls with clear bounds, live feedback, and a compact preview card.
- Scale **all** typography consistently throughout the app (navigation, headings, body text, form labels, pill buttons, modals, stat cards, and tables) by converting hardcoded `text-[*px]` classes to `rem` and applying percentage-based root `font-size` scaling on `<html>`.
- Persist the user's chosen scale in `localStorage` (`share_toybank_font_scale_v1`) and restore it synchronously in `index.html` before first paint so reloads never flicker.
- Keep all screens, modals, and Settings controls usable with zero horizontal page overflow at every supported font size on mobile (`Pixel 5`, `393px`) and desktop viewports.

**Non-Goals:**
- Replacing or overriding native browser pinch-to-zoom (already enabled via `viewport` meta) or OS-level accessibility text size (percentage scaling on `<html>` composes cleanly on top of the user's browser base font size).
- Introducing custom font family selection, line-height sliders, or per-component font size overrides.
- Persisting font size server-side across devices (this is a local per-device volunteer display preference, matching theme preference).

## Decisions

### 1. Percentage-Based Root Scaling (`<html>` `font-size`) + `rem` Migration
- **Decision:** Define four discrete, bounded scale presets stored as numeric percentage strings or keys under `share_toybank_font_scale_v1`:
  - `sm` → `87.5%` (`Small`)
  - `md` → `100%` (`Default`)
  - `lg` → `112.5%` (`Large`)
  - `xl` → `125%` (`Extra large`)
  Apply `document.documentElement.style.fontSize = preset.percent` and `document.documentElement.dataset.fontScale = preset.id`. Convert all 22 hardcoded `text-[10px]`, `text-[11px]`, and `text-[28px]` utilities in `src/App.jsx` to `text-[0.625rem]`, `text-[0.6875rem]`, and `text-[1.75rem]`.
- **Rationale:** Percentage scaling on `<html>` multiplies the user's browser default font size rather than overriding it with fixed pixels, automatically scales Tailwind's `rem`-based typography and padding proportionally (keeping touch targets comfortable as text grows), and requires zero CSS-variable boilerplate per text node once the 22 pixel classes become `rem`.
- **Alternative considered:** Custom `--font-scale` CSS calc on every text element. Rejected because it requires rewriting every single Tailwind typography utility across the codebase and is error-prone when adding new UI.

### 2. Dedicated Settings Screen (`screen === 'settings'`) & Header Ergonomics
- **Decision:** Add `'settings'` to the `screen` state (`'capture' | 'log' | 'settings'`) and track `previousScreen` (`'capture' | 'log'`) so the Settings **Back** button always returns the user to where they came from.
  - Add an accessible **Settings** button (`Settings` icon from `lucide-react`, `aria-label="Open settings"`, `title="Settings"`) in both the Capture header and the Today's Log header (`no-print`).
  - Inside Settings:
    - **Text size** card:
      - Current scale readout (`aria-live="polite"`, e.g. `100% · Default`).
      - **Decrease text size (`A−`)** button (`disabled` at `sm` / `87.5%`) and **Increase text size (`A+`)** button (`disabled` at `xl` / `125%`), plus discrete step indicators showing position in the scale.
      - **Reset to default** button (`disabled` when already at `md` / `100%`).
      - Live **Preview** card displaying a realistic sample gift row (`Lego City Fire Truck`, `Ages 6-9 · $15-25`) so the user sees the effect immediately.
    - **Color theme** card:
      - Renders the existing `ThemeSwitcher` (`Auto` / `Light` / `Dark` with `showLabels`) so display/accessibility preferences are grouped together while keeping quick theme access intact.
- **Rationale:** Matches Issue #11's request for a dedicated Settings page, keeps Capture and Log headers clean, and guarantees the Settings controls themselves stay spacious and easy to tap even at `125%` text size.

### 3. Responsive Safety at `125%` Scale on Mobile
- **Decision:** Audit and harden tight horizontal layouts for `125%` scaling on `360–393px` mobile screens:
  - Keep the top header flex items wrap-safe (`min-w-0`, compact padding/gaps) so brand name, theme/settings controls, and navigation never cause horizontal overflow.
  - Update the 5-column age group and estimated value pill grids in Confirm Gift and Gift Detail dialogs to use responsive columns (`grid-cols-3 sm:grid-cols-5`) or wrap-safe spacing so `$15-25` + checkmark never clip or overflow at `125%` on narrow phones.
  - Reset `html { font-size: 100% !important; }` inside `@media print` in `src/index.css` so printed end-of-day kiosk log sheets maintain predictable table fit.

### 4. Synchronous Boot Restoration (`index.html`)
- **Decision:** Extend the inline `<script>` in `index.html` `<head>` to also read `localStorage.getItem('share_toybank_font_scale_v1')`, map valid keys (`sm` | `md` | `lg` | `xl`) to their percentage (`87.5%` | `100%` | `112.5%` | `125%`), and set `document.documentElement.dataset.fontScale` and `document.documentElement.style.fontSize` before React mounts (falling back safely to `100%` if invalid or storage is unavailable).
- **Rationale:** Prevents a jarring layout shift or font-size flash when reloading a PWA configured to Large or Extra Large text.

## Risks / Trade-offs

- **[Tailwind `rem` spacing grows alongside `html` `font-size`]** → At `125%`, margins and widths like `w-60 h-60` (`15rem`) scale up by 25% (~300px, still comfortably inside a 360px+ viewport with `max-w-full`). Cap the maximum scale at `125%` and verify zero horizontal overflow on Mobile Chromium (`Pixel 5`) via automated Playwright E2E tests.
- **[Corrupted or unsupported `localStorage` value]** → Strictly validate stored values against `['sm', 'md', 'lg', 'xl']` in both the `index.html` boot script and React initializer, defaulting safely to `'md'` (`100%`).
