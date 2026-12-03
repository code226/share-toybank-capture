## ADDED Requirements

### Requirement: Front capture screen omits the Color Theme control
The front Capture screen SHALL NOT display the Color Theme switcher control, keeping the header focused on branding, Settings navigation, and Today's Log navigation.

#### Scenario: Volunteer opens the front Capture screen
- **WHEN** a volunteer loads or navigates to the Capture screen
- **THEN** no `Color theme` control (`role="group" name="Color theme"`) is displayed on the Capture screen, while the **Settings** button remains accessible in the header

### Requirement: Color theme remains configurable from the Settings page
The Settings page SHALL continue to display the **Color theme** control (`Auto`, `Light`, `Dark`) and apply the selected theme across the entire PWA.

#### Scenario: Volunteer changes color theme in Settings
- **WHEN** a volunteer opens Settings and selects `Light`, `Dark`, or `Auto`
- **THEN** the app immediately applies the selected theme (`data-theme` on `<html>`), marks the selected option `aria-pressed="true"`, and stores the preference in `localStorage` (`share_toybank_theme_v1`)

### Requirement: Selected color theme persists after closing and relaunching the app
The PWA SHALL persist the user's selected color theme across sessions so closing and launching the app again restores the saved theme automatically.

#### Scenario: Selected theme persists after app close and relaunch
- **WHEN** a volunteer selects a color theme (e.g., `Light` or `Dark`) in Settings, closes the app (unmounting / closing the browser tab), and launches the app again
- **THEN** the app starts with the previously selected color theme active (`html[data-theme]` matches) and shows that option selected in Settings
