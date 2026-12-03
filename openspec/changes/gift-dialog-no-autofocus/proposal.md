## Why

When a volunteer opens an item from Today's Log, the Gift Detail & Edit dialog currently calls `editDescriptionInputRef.current?.focus()` automatically on mount. On mobile devices, auto-focusing a text input immediately raises the on-screen keyboard and shifts the viewport over the expanded gift photo, which is jarring for volunteers who just want to view the item before deciding whether to edit—fixing Issue #10.

## What Changes

- Stop auto-focusing the gift description `<input>` (or any other form input) when the Gift Detail & Edit dialog opens from Today's Log.
- Move initial programmatic focus to the non-input dialog container (`tabIndex={-1}` with `focus({ preventScroll: true })`) so mobile virtual keyboards never open automatically and the screen does not shift, while keeping keyboard and screen-reader focus anchored inside the dialog.
- Ensure `Tab` and `Shift+Tab` focus trapping handles focus starting on the dialog container cleanly, and keep all form inputs (`Gift description`, `Qty`, etc.) normally focusable when tapped, clicked, or tabbed to.
- Add automated component and Playwright E2E regression tests verifying that opening an item dialog from Today's Log does not focus any `<input>` element and that inputs remain editable through normal user interaction.

## Capabilities

### New Capabilities

### Modified Capabilities
- `gift-detail-dialog`: Update initial focus management so opening the dialog from Today's Log moves focus to the non-input dialog container without focusing any input element or triggering mobile on-screen keyboards.

## Impact

- **UI (`src/App.jsx`)**:
  - Replace `editDescriptionInputRef.current?.focus()` with `editDialogRef.current?.focus({ preventScroll: true })` on the `<form ref={editDialogRef} tabIndex={-1}>` container (and remove unused `editDescriptionInputRef`).
  - Update the Gift Detail dialog `Tab`/`Shift+Tab` focus trap to handle `document.activeElement === editDialogRef.current`.
- **Tests (`tests/component/`, `e2e/`)**:
  - Add component and Playwright E2E regression tests covering Today's Log → Gift Detail dialog open (asserting no `<input>` has focus), normal editing/saving/discarding, and keyboard focus trapping/restoration.
- **No backend, API, or dependency changes required.**
