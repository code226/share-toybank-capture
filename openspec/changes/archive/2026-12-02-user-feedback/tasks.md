## 1. Dependencies & Serverless Private Blob Endpoint

- [x] 1.1 Add `@vercel/blob` to `package.json` and install dependencies
- [x] 1.2 Create write-only `api/feedback.js` (`POST /api/feedback`) validating `sentiment` (`"happy" | "meh" | "sad"`), validating and trimming/capping optional `comment` to 500 characters, and returning `405` / `400` on invalid requests
- [x] 1.3 Persist valid feedback records in `api/feedback.js` using `put()` from `@vercel/blob` with `access: 'private'`, `contentType: 'application/json'`, pathname `feedback/YYYY-MM-DD/<timestamp>-<id>.json`, returning only `{ ok: true }` on HTTP `200` and logging storage errors cleanly on HTTP `500`

## 2. Feedback Entry Points & In-Memory Client State

- [x] 2.1 Add in-memory feedback dialog state (`feedbackOpen`, `feedbackSentiment`, `feedbackComment`, `feedbackSubmitting`, `feedbackSubmitted`, `feedbackError`) and trigger ref in `src/App.jsx` with zero device storage (`localStorage`/`sessionStorage`) writes
- [x] 2.2 Add accessible **Feedback** trigger buttons (`MessageSquare` icon + label, hidden on print with `no-print`) to the Capture screen footer and Today's Log screen
- [x] 2.3 Implement feedback submission handler calling `POST /api/feedback`, transitioning to confirmation on HTTP `200` and displaying an inline retryable error alert on failure while keeping in-memory input intact

## 3. User Feedback Modal Dialog

- [x] 3.1 Build the mobile-first User Feedback modal (`role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `max-h-[92vh] overflow-y-auto`) styled with existing Light/Dark CSS custom properties
- [x] 3.2 Add the 3-option **Happy / Meh / Sad** sentiment selector (`<fieldset>`/`<legend>`, `Smile`/`Meh`/`Frown` icons + visible labels, `>= 44x44px` tap targets, `aria-pressed`, and non-color-only checkmark/ring selection cues)
- [x] 3.3 Add the optional multi-line comment `<textarea>` with `<label htmlFor="feedback-comment">`, helpful placeholder text, `500`-character limit with live counter, and `text-base sm:text-sm` sizing to prevent iOS mobile zoom
- [x] 3.4 Add clear **Cancel** and **Send feedback** buttons (disabled until a sentiment is selected or while submitting), an inline `role="alert"` error banner on failure, and the accessible confirmation view (`role="status" aria-live="polite"`) with a **Done** button
- [x] 3.5 Wire keyboard `Escape` dismissal, backdrop click close, `Tab`/`Shift+Tab` focus containment, focus restoration to the triggering Feedback button, and in-memory form reset on close

## 4. Verification & Vercel Setup

- [x] 4.1 Validate OpenSpec artifacts with `openspec validate user-feedback`
- [x] 4.2 Run `node --check api/feedback.js` and `npm run build` with zero errors
- [x] 4.3 Add unit (`tests/unit/`), contract (`tests/contract/`), component (`tests/component/`), integration (`tests/integration/`), and Playwright E2E (`e2e/user-feedback.spec.js`, desktop + mobile Chromium) test suites plus GitHub Actions CI (`.github/workflows/e2e.yml`), and verify all 29 tests pass (`npm run test` 19/19, `npm run test:e2e` 10/10)
- [x] 4.4 Provision a **Private** Vercel Blob store in Vercel Dashboard → Storage (or `vercel blob create-store toybank-feedback --access private`) linked to the project
- [x] 4.5 Verify a live deployed submission appears privately under Vercel Storage → Blob (`feedback/YYYY-MM-DD/`) and is unreadable without Vercel authentication
