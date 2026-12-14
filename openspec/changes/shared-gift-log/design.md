# Design

## Context

See [proposal.md](./proposal.md) for the motivation and [the gift-log spec](./specs/gift-log/spec.md) for observable behavior. The current React app treats a `localStorage` array as its source of truth; reports and exports are computed from that array. Vercel-style serverless functions already exist under `api/`, and the PWA is configured to update automatically.

## Goals / Non-Goals

**Goals:**

- Make a single deployment's gift entries available to all authorized volunteers.
- Keep independent writes safe under concurrent use and retry.
- Preserve the current capture, report, CSV, print, and copy workflows.
- Retain offline capture and provide an explicit, recoverable import of existing local entries.
- Keep storage credentials and validation on the server.

**Non-Goals:**

- Multiple organizations or independently named logs in one deployment.
- Individual volunteer accounts, roles, or an in-app authentication system.
- Editing an existing gift entry, audit history, or permanent photo storage.
- Push-based real-time updates; connected clients may refresh periodically.
- Automatic expiration or archival of historical entries.

## Decisions

### Use a Vercel-hosted Redis-compatible store behind the API

Provision Upstash Redis through the Vercel Marketplace integration and access it only from serverless functions using server-side environment credentials. The browser continues to call same-origin API routes; no database URL or token is bundled into the PWA.

This follows the issue's preference for a simple Vercel-compatible key-value store and fits the existing `api/` deployment model. A relational database would add schema and operational overhead for this single shared log. Keeping the array only in browser storage cannot meet the cross-device requirement.

### Store entries independently and update the index atomically

Store each entry as its own value keyed by stable entry ID, with a sorted index for newest-first ordering and date selection. Store the existing fields, including the optional small thumbnail, but never upload or persist the original camera image. Validate allowed age groups, value brackets, date, quantity, price, description, ID, and thumbnail size on the server.

Implement create, delete, and clear-day operations with Redis scripts or equivalent atomic transactions. Create is idempotent by entry ID; delete is idempotent by ID; clear-day carries a stable operation ID so a retry cannot reapply a delayed destructive operation. Do not write a client-modified full-log array back to one shared key: concurrent clients could overwrite each other's changes.

The API exposes reads and the three mutations needed by the UI. Reads return entries in descending creation order. Clear-day is a server-side operation scoped to the selected date, rather than a client-side replacement of the full list. Reports and CSV generation remain client-side calculations over the fetched canonical entries.

### Keep a local cache and ordered mutation outbox

Use browser storage for the last fetched shared snapshot and a durable, ordered queue of pending operations. On startup, fetch the canonical log; on log-screen visibility/focus and reconnection, refresh it. While the log is open and visible, periodically refresh to keep other clients' changes current without requiring WebSockets.

When offline, stage supported mutations in the outbox and show a pending/offline state distinct from confirmed shared data. Replay operations in order when online, using stable entry and operation IDs, then replace the cache with the server's canonical response. If neither the server nor local storage can accept a change, report failure and do not show it as saved. Surface API and storage failures instead of silently treating local state as shared state.

### Migrate legacy local entries by explicit user action

When the legacy `share_toybank_local_log_v2` key contains entries, offer an import action rather than uploading historical entries automatically. Preserve the local copy until the user confirms import and the import is complete. Submit original stable IDs so retries are deduplicated; report per-entry failures and retain failed entries for another attempt. Record successful completion locally to avoid offering the same device's completed import repeatedly.

### Rely on deployment-level access protection

There will be no app-specific identity system. Configure Vercel deployment protection so intended volunteers can reach both the app and its log API; do not expose the API outside the protected deployment. Ensure all volunteers who need the log are included in the deployment's access cohort before release. This is a deployment prerequisite, not a client-side shared secret.

## Risks / Trade-offs

- [A deployment protection rule may cover preview deployments but not the production alias or API routes as expected] → Verify protection for the production URL and direct API requests before launch; do not consider the feature ready until both are gated.
- [A shared log has no per-volunteer attribution or permissions] → Keep the volunteer cohort controlled at the deployment boundary; individual accounts and audit history are explicitly out of scope.
- [Redis storage and request limits can be exceeded as the log and thumbnails grow] → Store only small compressed thumbnails, reject oversized payloads, and monitor the selected Upstash plan; do not store source photos.
- [Polling adds API reads and can briefly lag behind another client's change] → Refresh on focus, reconnect, and after mutations as well as periodically while visible; use a modest interval and document that updates are near-real-time, not push-based.
- [An offline clear-day action cannot execute until reconnection and may remove entries added to that day before it syncs] → Keep it visibly pending until accepted and make the queued global effect clear to the volunteer.
- [A Redis outage prevents shared reads and writes] → Show the cached snapshot as potentially stale, retain supported pending writes locally, and surface the unavailable shared service rather than silently falling back to an independent log.

## Migration Plan

1. Provision the Upstash Redis integration and server-only credentials in the Vercel environment. Configure and verify deployment protection for the production app and API.
2. Deploy the shared API and client together. Keep the existing local-storage key readable; do not clear or rewrite it during startup.
3. Have each kiosk review and explicitly import its existing local entries. Confirm the shared entries and reports from a second authorized device before relying on the shared log.
4. Roll back by redeploying the prior client/API bundle if needed. The prior version can continue using its local copy, but it will not include new shared writes; do not delete the Redis data during rollback.

## Open Questions

None. The access model is deployment-level protection with no app-specific accounts, as confirmed for this design.
