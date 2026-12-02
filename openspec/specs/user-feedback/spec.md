# user-feedback Specification

## Purpose
TBD - created by archiving change user-feedback. Update Purpose after archive.
## Requirements
### Requirement: Accessible feedback entry point
The PWA SHALL provide an easy-to-find **Feedback** control accessible from the primary screens (Capture and Today's Log) without blocking or interrupting gift logging workflows, and hidden when printing.

#### Scenario: Volunteer opens feedback after an interaction
- **WHEN** a volunteer activates the Feedback button from the Capture screen or Today's Log screen via tap, click, or keyboard (`Enter` or `Space`)
- **THEN** the User Feedback modal dialog opens ready for sentiment selection and optional comments

### Requirement: Happy, Meh, and Sad sentiment selection
The User Feedback dialog SHALL present three clearly labeled feedback choices—**Happy**, **Meh**, and **Sad**—and SHALL require one choice to be selected before submitting.

#### Scenario: Volunteer selects Happy, Meh, or Sad
- **WHEN** a volunteer selects one of the three choices (`Happy`, `Meh`, or `Sad`)
- **THEN** that choice is marked active (`aria-pressed="true"` with a non-color-only visual indicator and icon+label) and the **Send feedback** button becomes enabled

#### Scenario: Submitting without selecting a sentiment
- **WHEN** the dialog opens with no sentiment selected yet
- **THEN** the **Send feedback** button remains disabled until one of `Happy`, `Meh`, or `Sad` is chosen

### Requirement: Optional written comment textbox
The User Feedback dialog SHALL include an optional multi-line comment textbox that has an explicit label, clear placeholder text, a maximum length of 500 characters with a live character counter, and mobile-friendly sizing.

#### Scenario: Submitting feedback with an optional comment
- **WHEN** a volunteer selects `Happy`, `Meh`, or `Sad`, types a comment into the textbox, and activates **Send feedback**
- **THEN** both the selected sentiment and trimmed comment are sent to `POST /api/feedback`

#### Scenario: Submitting feedback without a comment
- **WHEN** a volunteer selects `Happy`, `Meh`, or `Sad`, leaves the comment textbox empty, and activates **Send feedback**
- **THEN** the feedback is sent cleanly without requiring written text

### Requirement: Feedback submission, confirmation, and error handling
The client SHALL submit feedback strictly to `POST /api/feedback` without storing feedback on the user's device (`localStorage`, `sessionStorage`, or IndexedDB), SHALL display clear confirmation upon receipt, and SHALL show a clear retryable error if submission fails.

#### Scenario: Happy feedback submitted and confirmed
- **WHEN** a volunteer selects `Happy`, optionally enters a comment, activates **Send feedback**, and `POST /api/feedback` succeeds
- **THEN** the dialog displays an accessible confirmation message (`role="status"`) with a **Done** button to close the dialog and no feedback is written to device storage

#### Scenario: Meh feedback submitted and confirmed
- **WHEN** a volunteer selects `Meh`, optionally enters a comment, activates **Send feedback**, and `POST /api/feedback` succeeds
- **THEN** the dialog displays an accessible confirmation message (`role="status"`) with a **Done** button to close the dialog and no feedback is written to device storage

#### Scenario: Sad feedback submitted and confirmed
- **WHEN** a volunteer selects `Sad`, optionally enters a comment, activates **Send feedback**, and `POST /api/feedback` succeeds
- **THEN** the dialog displays an accessible confirmation message (`role="status"`) with a **Done** button to close the dialog and no feedback is written to device storage

#### Scenario: Submission failure shows retryable error without saving locally
- **WHEN** `POST /api/feedback` fails due to a network or server error
- **THEN** the dialog displays an accessible inline error alert (`role="alert"`), keeps the volunteer's in-memory selection and comment so they can retry, and does not persist the feedback to device storage

### Requirement: Developer-only private storage in Vercel Blob
The serverless endpoint `api/feedback.js` (`POST /api/feedback`) SHALL be write-only, validate incoming feedback payloads, store each submission as a private JSON object in **Vercel Private Blob** (`access: 'private'`), and expose no client-readable URL or read endpoint.

#### Scenario: Valid feedback payload stored privately
- **WHEN** a `POST /api/feedback` request includes a valid `sentiment` (`"happy"`, `"meh"`, or `"sad"`) and an optional string `comment` (trimmed and capped at 500 characters)
- **THEN** the endpoint writes a private JSON blob under `feedback/YYYY-MM-DD/<timestamp>-<id>.json` with `access: 'private'` via `@vercel/blob` and responds with HTTP `200` JSON `{ ok: true }` without returning any blob URL or internal metadata

#### Scenario: Invalid method or invalid payload rejected
- **WHEN** a request uses any method other than `POST` (including `GET`) or supplies a missing/unknown `sentiment` or non-string `comment`
- **THEN** the endpoint responds with HTTP `405` (wrong method) or HTTP `400` (invalid payload) and does not write to Vercel Blob

### Requirement: Mobile usability, theming, and accessibility
The User Feedback dialog SHALL be usable on small mobile screens, respect both Light and Dark themes, and support keyboard navigation and assistive technologies.

#### Scenario: Keyboard navigation and dialog semantics
- **WHEN** the User Feedback dialog is open
- **THEN** it exposes `role="dialog"`, `aria-modal="true"`, and `aria-labelledby`, traps `Tab` / `Shift+Tab` focus within the dialog, closes on `Escape` or backdrop click, restores focus to the triggering Feedback button on close, clears in-memory form state on close, and uses `16px` mobile textarea typography to prevent iOS Safari focus zoom

