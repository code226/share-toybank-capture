# font-size-settings Specification

## Purpose
TBD - created by archiving change font-size-settings. Update Purpose after archive.
## Requirements
### Requirement: Accessible Settings page for font-size controls
The PWA SHALL provide an accessible **Settings** page reachable from both the Capture screen and Today's Log (`no-print`), with a Back control returning to the previous screen.

#### Scenario: Volunteer opens Settings and returns
- **WHEN** a volunteer activates the Settings control from the Capture screen or Today's Log via tap, click, or keyboard (`Enter` or `Space`)
- **THEN** the Settings page opens with clear headings and display controls, and activating Back returns the volunteer to the screen they navigated from

### Requirement: Increasing, decreasing, and resetting app font size
The Settings page SHALL provide accessible controls to decrease the app's font size, increase the app's font size, and reset the font size to the default (`100%`), along with a live scale readout and text preview.

#### Scenario: Volunteer increases and decreases font size within bounds
- **WHEN** a volunteer activates **Increase text size** or **Decrease text size** in Settings
- **THEN** the active scale steps through the supported presets (`87.5%` Small, `100%` Default, `112.5%` Large, `125%` Extra large), the live readout updates (`aria-live="polite"`), Decrease is disabled at the minimum preset (`87.5%`), and Increase is disabled at the maximum preset (`125%`)

#### Scenario: Volunteer resets font size to default
- **WHEN** the active font size is not at the default (`100%`) and the volunteer activates **Reset to default**
- **THEN** the font size immediately returns to `100%` (Default) and **Reset to default** becomes disabled

### Requirement: Consistent app-wide typography scaling and layout usability
The selected font size SHALL apply consistently across the entire PWA—including navigation, Capture screen, Today's Log, End-of-day report, Settings controls, and modal dialogs—without breaking usability or introducing horizontal page overflow on supported desktop and mobile screen sizes.

#### Scenario: Font size scales navigation, content, and dialogs consistently
- **WHEN** a volunteer changes the font size preset in Settings and navigates across Capture, Today's Log, Settings, and modals
- **THEN** the root `<html>` `font-size` reflects the selected percentage, all app typography (including formerly pixel-sized headings, labels, pills, and captions) scales proportionally in `rem`, and no horizontal page overflow occurs on mobile or desktop viewports even at the largest preset (`125%`)

#### Scenario: Print layout preserves standard font scale
- **WHEN** the user prints the End-of-day report while a non-default font size is active
- **THEN** `@media print` resets the root font size to `100%` so the printed kiosk log sheet stays cleanly formatted

### Requirement: Persistent font-size preference across sessions
The PWA SHALL persist the volunteer's selected font size in `localStorage` (`share_toybank_font_scale_v1`) and restore it synchronously before first paint on subsequent loads or reloads.

#### Scenario: Font-size preference persists across page reload
- **WHEN** a volunteer selects a non-default font size (such as `125%` Extra large) and reloads or reopens the PWA
- **THEN** the saved font size is restored immediately from `localStorage` without reverting to `100%`

#### Scenario: Invalid or missing stored preference falls back safely to default
- **WHEN** `share_toybank_font_scale_v1` is absent or contains an unrecognized value
- **THEN** the app falls back safely to the default `100%` (`md`) preset without errors

