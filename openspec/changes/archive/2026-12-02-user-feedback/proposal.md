## Why

Volunteers using SHARE ToyBank Kiosk Log currently have no in-app way to share quick impressions or report friction during a shift. Adding a lightweight Happy / Meh / Sad sentiment prompt with an optional comment textbox lets volunteers give timely feedback right after completing an interaction, while storing submissions privately on Vercel so only the developer can review them—addressing Issue #5.

## What Changes

- Add an accessible, unobtrusive **Feedback** trigger in the PWA (available from the Capture screen footer and Today's Log screen) so volunteers can submit feedback after completing an interaction without interrupting rapid gift capture.
- Add a mobile-friendly **User Feedback** modal dialog featuring:
  - Three clear, touch-friendly sentiment choices: **Happy**, **Meh**, and **Sad** (with icons, visible text labels, and non-color-only selection indicators).
  - An optional multi-line comment `<textarea>` with a clear `<label>`, helpful placeholder text, mobile-safe input sizing (preventing iOS zoom), and a live character counter.
  - Clear **Send feedback** and **Cancel / Close** actions, inline error feedback with retry if submission fails, and an accessible confirmation state verifying receipt.
- Add a write-only Vercel serverless endpoint (`api/feedback.js` at `POST /api/feedback`) backed by **Vercel Private Blob** (`@vercel/blob` with `access: 'private'`) so every submission is stored privately server-side under `feedback/YYYY-MM-DD/<timestamp>-<id>.json` and readable only by the developer in Vercel Storage (or via the Vercel CLI)—never stored on the volunteer's device and never exposed through a client-readable endpoint.
- Ensure full keyboard accessibility (`Tab` focus containment, `Escape` dismissal, focus restoration, ARIA live status/alert announcements) and Light/Dark theme consistency using existing CSS custom properties.

## Capabilities

### New Capabilities
- `user-feedback`: Collecting volunteer experience ratings (Happy, Meh, Sad) with an optional written comment, submitting privately to Vercel Private Blob storage with receipt confirmation, and keeping feedback off user devices.

### Modified Capabilities

## Impact

- **UI & Client State (`src/App.jsx`)**:
  - Add Feedback entry triggers on Capture and Today's Log screens.
  - Add the User Feedback modal dialog with sentiment selection, optional comment textbox, submission/error handling (strictly in-memory, no `localStorage` persistence), and confirmation view.
- **Serverless API (`api/feedback.js`)**:
  - Add write-only `POST /api/feedback` endpoint using `@vercel/blob` (`put(..., { access: 'private' })`) to persist validated feedback JSON privately in Vercel Blob storage.
- **Dependencies (`package.json`)**:
  - Add `@vercel/blob` for private Vercel Blob uploads.
- **Vercel Configuration**:
  - Provision a **Private** Vercel Blob store linked to the project in Vercel Dashboard → Storage (or `vercel blob create-store --access private`).
- **Styling (`src/index.css`)**:
  - Reuse existing light/dark theme tokens (`--bg-surface`, `--text-primary`, `--border-strong`, `--accent-primary`, `--accent-green`, `--alert-*`, `--focus-ring`) for WCAG AA contrast in both themes.
