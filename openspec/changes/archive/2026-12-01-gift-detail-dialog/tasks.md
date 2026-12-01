## 1. Photo Storage & Persistence

- [x] 1.1 Update `compressDataUrl` in `src/App.jsx` to generate and return a medium-resolution `photo` data URL (max 480px) alongside `base64` and `thumbnail`, and pass `photo` through `analyzeImagePayload`, `draft`, and `saveDraft`
- [x] 1.2 Add quota-safe `localStorage` persistence in `src/App.jsx` that falls back to stripping `photo` from oldest items before ever dropping log entries

## 2. Today's Log Item Interaction

- [x] 2.1 Refactor Today's Log (`Live log` tab) rows in `src/App.jsx` so the item thumbnail and details form an interactive `<button type="button">` sibling beside the existing Delete button, opening the Gift Detail & Edit dialog without triggering on delete
- [x] 2.2 Capture a ref to the triggering item button when opening the dialog so keyboard focus is restored on close

## 3. Gift Detail & Edit Dialog

- [x] 3.1 Add `editingItem` state and dirty-state comparison (`hasUnsavedChanges`) against the saved entry in `items`, preserving `estimatedPrice` unless `valueBracket` changes
- [x] 3.2 Implement the accessible Gift Detail & Edit modal dialog with expanded photo display (`photo || thumbnail`, `object-contain`) or an accessible no-photo placeholder, plus logged date/time metadata
- [x] 3.3 Add editable fields for gift description (with inline empty-description validation), quantity, age group pills, and estimated value bracket pills using `<label>`, `<fieldset>`/`<legend>`, `aria-pressed`, and non-color-only checkmark/status indicators
- [x] 3.4 Implement Save changes, Discard changes, and Close actions (header close button, backdrop click, `Escape` key) plus `Tab`/`Shift+Tab` focus containment and focus restoration
- [x] 3.5 Ensure full Light and Dark theme styling using semantic CSS variables from `src/index.css`

## 4. Verification

- [x] 4.1 Validate OpenSpec artifacts with `openspec validate gift-detail-dialog`
- [x] 4.2 Run production build (`npm run build`) and verify zero errors
