## 1. Fix Photo Upload Input & Error Handling

- [x] 1.1 Remove `capture="environment"` from the hidden `<input type="file" accept="image/*" />` (`fileInputRef`) in `src/App.jsx` so **Upload photo**, **Gallery**, and **Choose Photo Instead** open the mobile photo gallery instead of forcing the camera app
- [x] 1.2 Add `img.onerror` handling in `handleFileUpload` (`src/App.jsx`) to revoke the object URL cleanly, set a readable fallback message, and open the Confirm Gift draft for manual entry

## 2. Regression Tests & Verification

- [x] 2.1 Add component test in `tests/component/` asserting the file input has `accept="image/*"`, does not have a `capture` attribute, and is triggered by **Upload photo**
- [x] 2.2 Add Playwright E2E test in `e2e/` (Desktop + Mobile Chromium) verifying **Upload photo** triggers the file chooser without `capture`, uploads an existing image, calls `/api/analyze`, and opens the Confirm Gift dialog
- [x] 2.3 Validate OpenSpec artifacts with `openspec validate upload-photo-gallery`
- [x] 2.4 Run `npm run build` and `npm run test:report` with zero errors
