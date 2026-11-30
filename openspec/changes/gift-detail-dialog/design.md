## Context

SHARE ToyBank Kiosk Log is a React 19 + Tailwind CSS v4 PWA that stores logged holiday gift donations in `localStorage` (`share_toybank_local_log_v2`). Currently, `src/App.jsx` displays logged gifts in Today's Log (`Live log` tab) as static rows with a `44x44px` thumbnail, description, age/time metadata, value bracket, and a delete icon button. Previously captured images only persisted a `140px` thumbnail in `localStorage`, discarding the larger captured frame after AI analysis.

Volunteers need a way to click/select any logged gift in Today's Log to inspect a larger photo and edit the entry's details (description, quantity, age group, value bracket) with explicit Save, Discard, and Close actions, using full keyboard and assistive-technology support across both light and dark themes.

## Goals / Non-Goals

**Goals:**
- Allow volunteers to select any logged gift row in Today's Log to open a modal dialog showing an expanded photo and editable gift details.
- Preserve existing Today's Log row layout (thumbnail, description, metadata, value bracket, and separate delete action) without nested interactive elements.
- Store a medium-resolution preview image (`photo`, max `480px`, JPEG quality `0.7`) on newly captured gifts while falling back cleanly to `thumbnail` for previously saved entries and an accessible empty-photo state for manual entries.
- Track unsaved edit state inside the dialog so volunteers can either save updates (propagating to Today's Log, End-of-day report totals, and `localStorage`), discard unsaved edits without mutating the saved entry, or close the dialog to return to Today's Log.
- Meet keyboard and screen-reader accessibility best practices: `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, focus movement into the dialog on open, `Tab`/`Shift+Tab` focus containment, `Escape` key dismissal, focus restoration to the triggering row button on close, explicit form labels, and non-color-only state cues.

**Non-Goals:**
- Re-capturing, replacing, or cropping the stored photo from inside the edit dialog.
- Re-running AI vision analysis (`/api/analyze`) on an already logged item.
- Migrating storage off `localStorage` to IndexedDB or a remote backend.
- Changing the CSV export format or End-of-day report schema.

## Decisions

### 1. Row Interaction Pattern (Sibling Buttons)
- **Decision:** Render each logged gift row's main content (thumbnail, title, metadata, value bracket) as a full-width `<button type="button">` sibling next to the existing Delete `<button type="button">`, rather than making the outer container clickable with an `onClick` on a `<div>`.
- **Rationale:** Avoids invalid nested `<button>` elements, ensures native keyboard activation (`Enter`/`Space`), provides clear focus-visible outlines, and keeps deleting an item independent of opening the detail dialog.
- **Alternative considered:** Adding `onClick` to the row `<div>` with `e.stopPropagation()` on the delete button. Rejected because it requires manual keyboard handlers and degrades screen-reader ergonomics.

### 2. Photo Storage & `localStorage` Quota Safety
- **Decision:** Extend `compressDataUrl` to return a `photo` data URL (max `480px`, JPEG quality `0.7`, typically ~15–25 KB) in addition to the existing `base64` (for `/api/analyze`) and `140px` `thumbnail`. Persist `photo` on new log entries. When writing `items` to `localStorage`, if `QuotaExceededError` occurs, automatically retry after stripping `photo` from older items (oldest-first) while retaining `thumbnail` and all structured gift fields.
- **Rationale:** Gives volunteers a crisp expanded photo (~3.4x wider than the `140px` thumbnail) without adding an IndexedDB layer, while guaranteeing that saving or editing a gift never fails silently due to `localStorage` limits.
- **Alternative considered:** Storing photos in IndexedDB. Rejected as over-engineered for a single-device daily kiosk log when a quota-safe `localStorage` fallback covers 150+ entries cleanly.

### 3. Edit State, Dirty Tracking & Price Preservation
- **Decision:** Store the active modal state as `editingItem` (holding the `id` and current editable fields: `description`, `quantity`, `ageGroup`, `valueBracket`, `estimatedPrice`). Compare normalized values against the original item in `items` to compute `hasUnsavedChanges`. Preserve the existing `estimatedPrice` unless the volunteer changes `valueBracket`, in which case update `estimatedPrice` via `defaultPriceForBracket(newBracket)`.
- **Rationale:** Prevents overwriting a precise AI-estimated retail price (e.g., `$19.99`) when the volunteer only fixes a typo in the description or changes quantity, while keeping End-of-day report value totals consistent when the value bracket changes.
- **Alternative considered:** Adding a separate custom price text input. Kept simple to match the Confirm Gift modal's mental model (description, quantity, age group pills, value bracket pills).

### 4. Discard, Save & Close UX
- **Decision:** Provide an explicit Close (`X`) icon button in the dialog header, plus footer actions:
  - When `hasUnsavedChanges` is true: display a non-color-only `Unsaved changes` indicator, a **Discard changes** button (discards edits and closes back to Today's Log without changing the saved entry), and an enabled **Save changes** button.
  - When `hasUnsavedChanges` is false: display a **Close** button and a disabled **Save changes** button.
  - Clicking the backdrop or pressing `Escape` closes the dialog and discards any unsaved edits, returning focus to the triggering item button in Today's Log.
- **Rationale:** Matches the volunteer kiosk's fast workflow without introducing an extra nested confirmation dialog on top of a modal, while making the distinction between saving and discarding unambiguous.

### 5. Focus Management & Keyboard Containment
- **Decision:** Store a ref to the button element that opened the dialog. When the dialog mounts, focus the dialog's description input (or close button). Handle `Tab`/`Shift+Tab` inside the dialog container to keep focus within the modal's focusable controls, handle `Escape` to close, and restore focus to the triggering item button when the dialog closes.
- **Rationale:** Satisfies WCAG 2.1 dialog keyboard navigation expectations without pulling in an external modal library dependency.

## Risks / Trade-offs

- **[Legacy items only have 140px thumbnails]** → Render `item.photo || item.thumbnail` inside a framed `object-contain` container so older items remain viewable and cleanly framed, while newly captured items display at higher clarity.
- **[`localStorage` 5 MB quota on heavy kiosk days]** → Catch `QuotaExceededError` in the persistence effect and progressively drop `photo` (keeping `thumbnail` and metadata) from oldest entries until persistence succeeds.
- **[Blank description submitted during edit]** → Normalize on save using `description.trim() || originalItem.description || 'Holiday Toy'` (or show inline validation when empty and disable Save), preventing empty rows in Today's Log and CSV exports.
