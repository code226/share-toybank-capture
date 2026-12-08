# color-theme-settings Specification

## Purpose
TBD - created by archiving change remove-capture-color-theme. Update Purpose after archive.
## Requirements
### Requirement: Color theme control lives exclusively on the Settings page
Non-settings screens (including the front Capture screen and Today's Log—both Live log and End-of-day report tabs) SHALL NOT display the Color Theme switcher control, keeping their headers clean and focused while providing one-tap access to **Settings**.

#### Scenario: Volunteer views the Capture screen or Today's Log
- **WHEN** a volunteer loads or navigates to the Capture screen or Today's Log (`Live log` or `End-of-day report`)
- **THEN** no `Color theme` control (`role="group" name="Color theme"`) is displayed on those pages, while the **Settings** button remains accessible in the header

### Requirement: Color theme remains configurable from the Settings page
The Settings page SHALL display the **Color theme** control (`Auto`, `Light`, `Dark`) and apply the selected theme across the entire PWA.

#### Scenario: Volunteer changes color theme in Settings
- **WHEN** a volunteer opens Settings and selects `Light`, `Dark`, or `Auto`
- **THEN** the app immediately applies the selected theme (`data-theme` on `<html>`), marks the selected option `aria-pressed="true"`, and stores the preference in `localStorage` (`share_toybank_theme_v1`)

### Requirement: Selected color theme persists after closing and relaunching the app
The PWA SHALL persist the user's selected color theme across sessions so closing and launching the app again restores the saved theme automatically.

#### Scenario: Selected theme persists after app close and relaunch
- **WHEN** a volunteer selects a color theme (e.g., `Light` or `Dark`) in Settings, closes the app (unmounting / closing the browser tab), and launches the app again
- **THEN** the app starts with the previously selected color theme active (`html[data-theme]` matches) and shows that option selected in Settings

