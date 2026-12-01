## Why

Volunteers reviewing Today's Log can currently only see a tiny thumbnail and one-line summary of each logged gift, and the only corrective action is deleting the entry and re-capturing it from scratch. Adding a gift detail and edit dialog lets volunteers inspect an expanded photo and fix mistakes in description, quantity, age group, or value bracket in place—fixing Issue #3.

## What Changes

- Make each logged gift row in Today's Log selectable to open an accessible Gift Detail & Edit dialog while preserving the existing row thumbnail, summary details, and delete button.
- Store a higher-resolution preview photo alongside the small thumbnail on newly captured gifts (with graceful `localStorage` quota fallback and backward compatibility for legacy entries that only have a thumbnail or no photo).
- Add a Gift Detail & Edit modal dialog displaying the expanded gift photo (or a clear no-photo state), logged timestamp, and editable controls for gift description, quantity, age group, and estimated value bracket.
- Support saving edits back to the persisted log (immediately updating Today's Log and End-of-day Report statistics), discarding unsaved edits without mutating the saved entry, and closing the dialog to return to Today's Log.
- Provide full keyboard navigation (Tab focus trap, Escape to close, focus restoration to the triggering log item), assistive technology semantics, and full Light/Dark theme support.

## Capabilities

### New Capabilities
- `gift-detail-dialog`: Inspecting a logged gift's expanded photo and details in an accessible modal dialog from Today's Log, editing its fields, and saving or discarding changes.

### Modified Capabilities

## Impact

- **UI & State (`src/App.jsx`)**:
  - Extend `compressDataUrl` and `saveDraft` to retain a higher-resolution preview `photo` alongside `thumbnail`, plus quota-safe persistence fallback in `localStorage`.
  - Make Today's Log item rows interactive triggers alongside the existing delete button.
  - Add the Gift Detail & Edit modal dialog with dirty-state tracking, save/discard/close flows, keyboard focus management, and ARIA attributes.
- **Styling (`src/index.css`)**:
  - Reuse existing light/dark theme tokens (`--bg-surface`, `--text-primary`, `--border-strong`, `--focus-ring`, etc.) to maintain WCAG AA contrast in both themes.
- **No backend or API changes required**: All edits operate on client-side state persisted to `localStorage`.
