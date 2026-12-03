## Context

In `src/App.jsx`, the Gift Detail & Edit dialog's open effect currently runs:
```js
if (!isEditDialogOpen) return;
editDescriptionInputRef.current?.focus();
```
While intended to move keyboard focus inside the dialog, calling `.focus()` on a text `<input>` causes mobile browsers (iOS Safari and Android Chrome) to immediately open the virtual keyboard, pushing the viewport and obscuring the expanded gift photo that the volunteer just tapped to inspect.

## Goals / Non-Goals

**Goals:**
- Prevent the Gift Detail & Edit dialog from auto-focusing the gift description input (or any `<input>`/`<textarea>`) when opened from Today's Log.
- Prevent the mobile on-screen keyboard from opening automatically and prevent viewport scroll jumps on dialog open.
- Preserve full keyboard and screen-reader accessibility: keep focus inside the dialog on open, maintain `Tab`/`Shift+Tab` focus containment, support `Escape` dismissal, and restore focus to the triggering Today's Log item button on close.
- Keep all inputs (`Gift description`, `Qty`, etc.) normally focusable and editable when the user taps, clicks, or tabs to them.

**Non-Goals:**
- Changing the Confirm Gift modal (capture/manual entry) behavior.
- Redesigning the Gift Detail & Edit dialog layout or editable fields.

## Decisions

### 1. Focus the Non-Input Dialog Container Instead of an Input
- **Decision:** Add `tabIndex={-1}` to the `<form ref={editDialogRef}>` dialog container (with `focus:outline-none` on the container itself so programmatic container focus does not show a spurious focus border, while keeping `:focus-visible` outlines on all interactive controls inside) and focus it on open via `editDialogRef.current?.focus({ preventScroll: true })`. Remove the now-unused `editDescriptionInputRef`.
- **Rationale:** Matches the WAI-ARIA APG Modal Dialog recommendation for dialogs whose primary content begins with reviewable media/text rather than immediate typing. Because `<form tabIndex={-1}>` is not a text input, mobile browsers will not open the on-screen keyboard and `preventScroll: true` prevents viewport jumping, while screen readers still announce entering the dialog and keyboard users can press `Tab` to reach the first control (`Close`) or `Escape` to close.
- **Alternative considered:** Removing programmatic focus completely on dialog open. Rejected because keyboard focus would remain on the Today's Log button behind the modal backdrop, breaking screen-reader context and `Tab` focus trapping.

### 2. Focus Trap Handling When Focus Starts on the Container
- **Decision:** In the Gift Detail dialog's `Tab` focus trap (`handleTrapTab`), check `if (e.shiftKey && (document.activeElement === first || document.activeElement === editDialogRef.current))` to wrap cleanly to `last`, and let normal forward `Tab` from `editDialogRef.current` move to `first` (or explicitly move to `first` if needed). Also ensure `getFocusableElements` excludes the container itself (it already queries only `editDialogRef.current.querySelectorAll(...)`, which only returns descendants!).
- **Rationale:** Ensures pressing `Shift+Tab` immediately after opening the dialog never escapes back to Today's Log behind the modal.

### 3. Regression Testing
- **Decision:** Add:
  - A component test (`tests/component/gift-detail-dialog.test.jsx`) opening a logged gift from Today's Log and asserting `document.activeElement` is NOT an `INPUT`/`TEXTAREA` (specifically `Gift description` and `Qty` do not have focus), focus is inside the dialog, `Tab`/`Shift+Tab` stays trapped, and clicking/typing into `Gift description` still works normally and saves edits.
  - A Playwright E2E test (`e2e/gift-detail-dialog.spec.js`) running on both Desktop Chromium and Mobile Chromium (Pixel 5) that logs a gift, opens it from Today's Log, verifies no input is auto-focused and scroll position does not shift, then taps into `Gift description` to edit and save.

## Risks / Trade-offs

- **[Users who immediately want to type must tap the Gift description input once]** → Intentional improvement requested by Issue #10 so volunteers can review the expanded photo without the mobile keyboard covering half the screen.
