# Tasks

## 1. Shared storage and API

- [ ] 1.1 Provision the Vercel Marketplace Redis integration and server-only credentials; verify the deployed function can connect without exposing credentials in the client bundle.
- [x] 1.2 Implement shared entry validation and atomic create/read operations; verify invalid records are rejected, reads are newest-first, and concurrent/retried creates with one ID produce one entry.
- [x] 1.3 Implement idempotent delete and clear-day operations; verify they affect only the requested entry/date and a retried clear operation does not repeat against later writes.
- [x] 1.4 Document Redis provisioning, required environment configuration, and the deployment-protection prerequisite in the project README; verify each setup step matches the Vercel deployment.

## 2. Shared client state

- [x] 2.1 Replace the browser-only source of truth with shared-log loading and a local cache; verify reports, totals, and CSV export use the canonical shared entries.
- [x] 2.2 Add ordered offline create/delete/clear operations with visible pending, stale, and error states; verify changes survive a reload while offline and reconcile after reconnection.
- [x] 2.3 Refresh the log after mutations, when the app regains focus/connectivity, and periodically while visible; verify a second client sees changes without a page reload.
- [x] 2.4 Add focused tests for client reconciliation and offline failure behavior; verify the configured test command passes.

## 3. Local migration and end-to-end verification

- [x] 3.1 Add an explicit legacy-log import flow that preserves local data until successful completion; verify partial failures can be retried without duplicate shared entries.
- [ ] 3.2 Verify deployment protection covers both the production app and direct shared-log API requests; confirm an authorized volunteer can read and mutate the log.
- [ ] 3.3 Run the production build and a two-client acceptance check covering shared create/delete, clear-day, report/export, offline queueing, and import; record any deployment-specific setup required.
