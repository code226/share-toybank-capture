## Context

SHARE ToyBank Kiosk Log is a mobile-first React 19 + Tailwind CSS v4 PWA deployed on the Vercel Hobby plan with a serverless route (`api/analyze.js`), Light/Dark/System theming via CSS custom properties (`src/index.css`), and `@vercel/analytics`.

Issue #5 asks for a simple, mobile-friendly user feedback flow where volunteers can select **Happy**, **Meh**, or **Sad**, optionally write a comment in an intuitive textbox with helpful placeholder text, submit the response clearly, and receive confirmation. Additionally, feedback must be stored privately in Vercel so only the app developer can read it—never persisted on the volunteer's device (`localStorage`) and never readable by users or volunteers.

## Goals / Non-Goals

**Goals:**
- Provide an immediately recognizable, low-friction **Happy / Meh / Sad** feedback flow usable on small mobile viewports and desktop screens.
- Keep the Capture workflow fast and uncluttered while making feedback easy to access after any completed interaction (logging a gift, reviewing Today's Log, exporting reports).
- Ensure the optional comment textbox is intuitive, clearly labeled, has helpful placeholder text, uses at least `16px` font size on mobile (preventing iOS Safari auto-zoom), and remains comfortably usable with the mobile virtual keyboard open.
- Store every feedback submission privately server-side in **Vercel Private Blob** via a write-only `POST /api/feedback` endpoint, with zero client-side device persistence (`localStorage` / `sessionStorage` / IndexedDB).
- Maintain full keyboard navigation, screen-reader semantics, non-color-only selection and error indicators, and WCAG AA contrast in both Light and Dark themes.

**Non-Goals:**
- Exposing a public or volunteer-facing feedback list, read endpoint, or in-app admin viewer.
- Storing submitted feedback on the volunteer's device (including offline queues in `localStorage`).
- Provisioning an external SQL/NoSQL database or third-party survey SDK.
- Auto-opening forced survey popups after every gift capture.

## Decisions

### 1. Storage Backend: Vercel Private Blob (Write-Only from App)
- **Decision:** Use **Vercel Private Blob** (`@vercel/blob` `put()` with `access: 'private'`) inside `api/feedback.js` (`POST /api/feedback`). Each submission is stored as a private JSON object at `feedback/YYYY-MM-DD/<iso-timestamp>-<randomId>.json` with `contentType: 'application/json'`.
  - **Developer-only read access:** Because the Blob store is created with `--access private`, direct HTTP requests from browsers fail without Vercel authentication, and the app exposes **no `GET` route** to read blobs. Only the developer can browse or download feedback JSON files in **Vercel Dashboard → Storage → Blob** (or via the Vercel CLI).
  - **Minimal response surface:** `POST /api/feedback` returns only `{ ok: true }` on HTTP `200`—never returning the blob URL, pathname, or store metadata to the client.
  - **Zero device persistence:** Client state (`feedbackSentiment`, `feedbackComment`) lives strictly in React component memory while the dialog is open and is cleared on close—nothing is ever written to `localStorage` or `sessionStorage`.
- **Rationale:** Native first-party Vercel storage on the Hobby plan, zero SQL schema/migrations, private-by-default authentication via Vercel OIDC/store token, and guarantees volunteers cannot view others' or even cached local submissions on shared kiosk devices.
- **Alternatives considered:**
  - *Neon Postgres (Marketplace):* Great for SQL querying, but requires provisioning a third-party database and managing table schema.
  - *Vercel Runtime Logs:* Too ephemeral on the Hobby plan (~1 hour retention).
  - *`localStorage` fallback:* Explicitly excluded so feedback is never stored on shared volunteer devices.

### 2. Entry Point & Non-Intrusive Trigger
- **Decision:** Add a compact **Feedback** button (`MessageSquare` icon + `"Feedback"`) in the Capture screen footer (alongside `Upload photo` and `Manual entry`) and at the bottom of Today's Log (`no-print`), opening the User Feedback modal dialog.
- **Rationale:** Volunteers can share feedback immediately after any completed interaction without slowing down consecutive rapid gift captures.

### 3. Mobile-First Modal Layout & Input Ergonomics
- **Decision:** Render the feedback flow in a bottom-sheet modal on mobile (`items-end sm:items-center`, `max-h-[92vh] overflow-y-auto`), matching existing dialogs:
  - **Sentiment choices:** 3-column grid of large touch buttons (`min-h-[76px]`, `>= 44x44px` tap target) inside `<fieldset>` + `<legend>` (`"How was your experience?"`), showing icon (`Smile`, `Meh`, `Frown`) + explicit text label (`Happy`, `Meh`, `Sad`), `aria-pressed`, border/ring highlight, and a checkmark badge when selected.
  - **Comment textbox:** Multi-line `<textarea id="feedback-comment" rows={3} maxLength={500}>` with `<label htmlFor="feedback-comment">Comments (optional)</label>`, helpful placeholder `"What worked well or could be improved? (optional)"`, `text-base sm:text-sm` (`16px` on mobile to prevent iOS Safari zoom), and a character counter (`{comment.length}/500`).
  - **Submit, Error & Confirmation:**
    - Primary **"Send feedback"** button disabled until a sentiment is selected (and while submitting, displaying `"Sending…"`).
    - On HTTP `200`: transitions to an accessible confirmation view (`role="status" aria-live="polite"`) showing a checkmark icon, confirmation message (`"Thank you! Your feedback was received."`), and a **"Done"** button.
    - On network/server error: shows an inline accessible error alert (`role="alert"` with `AlertCircle` icon and `"Couldn't send feedback right now. Please try again."`), keeps the volunteer's in-memory selection and comment intact so they can retry, and never writes to device storage.

### 4. Accessibility & Focus Management
- **Decision:** Reuse the accessible modal dialog pattern from `gift-detail-dialog`:
  - `role="dialog"`, `aria-modal="true"`, `aria-labelledby="feedback-dialog-title"`.
  - Move focus into the dialog on open, trap `Tab`/`Shift+Tab` within the dialog, dismiss on `Escape` or backdrop click, and restore focus to the triggering Feedback button on close.
  - Clear all in-memory form, error, and confirmation state whenever the dialog closes.

## Risks / Trade-offs

- **[Private Blob store must be provisioned before production submissions work]** → Document the one-time setup step (`Vercel Dashboard → Storage → Create Storage → Blob → Private`, or `vercel blob create-store toybank-feedback --access private`) and ensure `api/feedback.js` logs clear server-side configuration errors while returning a clean user-facing retry message.
- **[No offline queue when kiosk loses Wi-Fi]** → Trade-off accepted intentionally to guarantee volunteer feedback is never persisted on shared kiosk devices; users receive a clear inline error and can retry once connectivity returns.
- **[Public `POST /api/feedback` endpoint spam risk]** → Enforce strict payload validation (`POST` only, `sentiment` allowlist, `500`-char trimmed `comment` limit, reject invalid/oversized payloads with `400`).
- **[Blob Hobby plan operation limits]** → One tiny JSON blob (~200 bytes) per feedback submission uses negligible storage and bandwidth well within Hobby plan allowances.

## Migration / Setup Plan

1. Create a **Private** Vercel Blob store linked to the `share-toybank-capture` Vercel project (Dashboard → **Storage → Create Storage → Blob → Access: Private**, or `vercel blob create-store toybank-feedback --access private`).
2. Pull/sync environment variables locally (`vercel env pull .env.local`) if testing `POST /api/feedback` via `vercel dev`.
3. Deploy the PR to Vercel; confirm a test submission appears under **Vercel Dashboard → Storage → Blob → `feedback/YYYY-MM-DD/`** and cannot be fetched anonymously by direct URL.
