## 1. Prevent Input Auto-Focus in Gift Detail Dialog

- [x] 1.1 Update the Gift Detail & Edit dialog in `src/App.jsx` to add `tabIndex={-1}` to the dialog container (`editDialogRef`), remove `editDescriptionInputRef`, and call `editDialogRef.current?.focus({ preventScroll: true })` on open instead of focusing the gift description input
- [x] 1.2 Update the Gift Detail & Edit dialog `Tab` / `Shift+Tab` focus trap in `src/App.jsx` so pressing `Shift+Tab` from the focused dialog container wraps cleanly to the last focusable element inside the dialog

## 2. Regression Tests & Verification

- [x] 2.1 Add component tests in `tests/component/gift-detail-dialog.test.jsx` verifying opening a logged gift from Today's Log does not focus any `<input>`, inputs remain focusable and editable via user interaction, and `Tab`/`Shift+Tab`/`Escape` focus management works
- [x] 2.2 Add Playwright E2E test in `e2e/gift-detail-dialog.spec.js` (Desktop + Mobile Chromium) verifying selecting an item from Today's Log opens the dialog without auto-focusing an input or shifting viewport scroll, and users can click into the description input to edit and save
- [x] 2.3 Validate OpenSpec artifacts with `openspec validate gift-dialog-no-autofocus`
- [x] 2.4 Run `npm run build` and `npm run test:report` with zero errors
