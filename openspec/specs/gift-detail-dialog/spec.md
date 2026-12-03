# gift-detail-dialog Specification

## Purpose
TBD - created by archiving change gift-detail-dialog. Update Purpose after archive.
## Requirements
### Requirement: Today's Log items open a gift detail dialog
Today's Log (`Live log` tab) SHALL continue to display each logged gift's thumbnail (or fallback badge), description, quantity, age group, logged time, value bracket, and delete button, and SHALL allow selecting any gift item to open the Gift Detail & Edit dialog.

#### Scenario: Volunteer selects a logged gift item
- **WHEN** a volunteer activates a logged gift item in Today's Log via pointer click or keyboard (`Enter` or `Space`)
- **THEN** the Gift Detail & Edit dialog opens showing that gift's expanded photo (or no-photo placeholder) and current logged details

#### Scenario: Deleting an item does not open the dialog
- **WHEN** a volunteer activates the Delete button on a logged gift row
- **THEN** the gift is removed from the log and the Gift Detail & Edit dialog does not open

### Requirement: Expanded gift photo display
The Gift Detail & Edit dialog SHALL display an expanded view of the logged gift's photo when available, or a clear accessible placeholder when the entry has no photo.

#### Scenario: Gift has a stored photo
- **WHEN** the dialog opens for a gift captured with a camera or uploaded image
- **THEN** the dialog renders the expanded gift image (`photo`, falling back to `thumbnail` for legacy entries) with descriptive `alt` text and without cropping out parts of the item

#### Scenario: Gift was logged without a photo
- **WHEN** the dialog opens for a manually entered gift without an image
- **THEN** the dialog displays a visible placeholder indicating no photo was captured

### Requirement: Editing and saving a logged gift
The Gift Detail & Edit dialog SHALL allow volunteers to edit the gift's description, quantity, age group, and estimated value bracket, and save those changes to the log.

#### Scenario: Volunteer edits details and saves changes
- **WHEN** a volunteer modifies one or more fields (description, quantity, age group, or value bracket) and activates "Save changes"
- **THEN** the saved log entry is updated in Today's Log and `localStorage`, End-of-day report totals reflect the updated values, and the dialog closes returning to Today's Log

#### Scenario: Preserving estimated price when value bracket is unchanged
- **WHEN** a volunteer edits only the description, quantity, or age group and saves
- **THEN** the entry's existing `estimatedPrice` is preserved; if the volunteer changes `valueBracket`, `estimatedPrice` updates to the default price for the newly selected bracket

#### Scenario: Preventing empty description saves
- **WHEN** a volunteer clears the gift description input
- **THEN** an accessible validation hint is shown and "Save changes" is disabled until a non-empty description is entered

### Requirement: Discarding unsaved edits and closing the dialog
The Gift Detail & Edit dialog SHALL allow volunteers to discard unsaved edits or close the dialog and return to Today's Log without modifying the saved entry.

#### Scenario: Volunteer discards unsaved edits
- **WHEN** a volunteer modifies one or more fields in the dialog and activates "Discard changes"
- **THEN** the dialog closes, the volunteer returns to Today's Log, and the logged gift retains its original saved values unchanged

#### Scenario: Volunteer closes the dialog
- **WHEN** a volunteer activates the header Close button, clicks the backdrop, or presses the `Escape` key
- **THEN** the dialog closes without applying unsaved edits and returns to Today's Log

### Requirement: Keyboard and assistive-technology accessibility
The Gift Detail & Edit dialog and its controls SHALL be fully operable with keyboard navigation and assistive technologies in both light and dark themes, and SHALL NOT auto-focus any text or numeric input element when opened.

#### Scenario: Dialog opens without focusing an input element
- **WHEN** a volunteer selects a logged gift item in Today's Log to open the Gift Detail & Edit dialog
- **THEN** the dialog opens without focusing the gift description input or any other `<input>` element, avoiding automatic mobile on-screen keyboard activation and unexpected viewport shifts

#### Scenario: Inputs remain focusable through normal user interaction
- **WHEN** the Gift Detail & Edit dialog is open and the volunteer taps, clicks, or tabs to the gift description or quantity input
- **THEN** the chosen input receives focus normally and accepts edits

#### Scenario: Dialog semantics and focus management
- **WHEN** the Gift Detail & Edit dialog opens
- **THEN** it exposes `role="dialog"`, `aria-modal="true"`, and `aria-labelledby`, moves focus to the non-input dialog container (`tabIndex={-1}` with `preventScroll: true`), traps `Tab` / `Shift+Tab` focus within the dialog while open, and restores focus to the triggering log item button when closed

#### Scenario: Accessible form labels and selection states
- **WHEN** a volunteer navigates the dialog controls using keyboard or a screen reader
- **THEN** every input has an associated `<label>`, age group and value bracket pill groups use `<fieldset>`/`<legend>` with `aria-pressed` and non-color-only checkmark indicators, unsaved-change and validation states include text/icons rather than color alone, and all interactive controls display clear `:focus-visible` outlines

