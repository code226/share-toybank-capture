## Why

On mobile devices, tapping **Upload photo** (as well as the **Gallery** and **Choose Photo Instead** actions) currently launches the phone's camera app instead of opening the photo gallery. This prevents volunteers from selecting an existing photo from their device—fixing Issue #8.

## What Changes

- Remove the `capture="environment"` attribute from the hidden `<input type="file" accept="image/*" />` element in `src/App.jsx` so mobile browsers open the device photo gallery / image picker instead of forcing the rear camera app.
- Keep live camera capture handled exclusively by the centerpiece **Snap a gift** button (`startCamera` via `getUserMedia`).
- Add defensive `img.onerror` handling in `handleFileUpload` so unreadable gallery files revoke their object URL cleanly and fall back gracefully rather than failing silently.
- Add automated component and Playwright E2E regression tests ensuring the file input omits `capture`, preserves `accept="image/*"`, and triggers file selection cleanly from **Upload photo**.

## Capabilities

### New Capabilities
- `photo-upload`: Selecting an existing gift photo from the device photo gallery / file picker without forcing the native mobile camera app.

### Modified Capabilities

## Impact

- **UI (`src/App.jsx`)**:
  - Remove `capture="environment"` from the `fileInputRef` `<input type="file">` element (affecting **Upload photo**, camera overlay **Gallery**, and camera-error **Choose Photo Instead** buttons).
  - Add `img.onerror` cleanup/fallback in `handleFileUpload`.
- **Tests (`tests/component/`, `e2e/`)**:
  - Add component and Playwright E2E regression tests covering the `Upload photo` input attributes and gallery photo upload flow.
- **No backend, API, or dependency changes required.**
