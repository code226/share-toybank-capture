## MODIFIED Requirements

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
