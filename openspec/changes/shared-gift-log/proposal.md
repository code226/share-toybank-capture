# Proposal

## Why

The gift log is currently stored in each browser's `localStorage`, so volunteers using different devices see different records. Issue #17 asks for one persistent log shared by all users, with a simple Vercel-compatible data store.

## What Changes

- Replace device-only log reads and writes with a shared log API backed by a persistent Vercel-compatible store.
- Keep entries available across devices and preserve the existing log, reporting, and export workflows.
- Preserve offline capture by queuing changes locally and reconciling them with the shared log when connectivity returns.
- Provide a safe, one-time path to import existing device-local entries.

## Capabilities

### New Capabilities

- `gift-log`: Shared, persistent gift entries with offline-aware reads and writes.

### Modified Capabilities

None.

## Impact

- `src/App.jsx`: entry loading, saving, deletion, clear-day, sync state, and local-data import.
- `api/`: shared-log API endpoints and server-side validation.
- Vercel deployment: Redis-compatible persistent storage provisioned through a Vercel Marketplace integration; credentials remain server-side.
- Existing browser-local entries require a one-time migration path. Access control for the shared deployment must be decided before exposing mutating endpoints.
