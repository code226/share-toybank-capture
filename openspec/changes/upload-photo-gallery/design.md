## Context

In `src/App.jsx`, a single hidden `<input type="file" accept="image/*" capture="environment" />` (`fileInputRef`) is triggered by three existing-photo actions:
1. **Upload photo** in the Capture screen footer.
2. **Gallery** inside the live camera viewfinder overlay.
3. **Choose Photo Instead** in the camera-unavailable fallback view.

Per the HTML Media Capture specification, setting `capture="environment"` on `<input type="file" accept="image/*">` instructs mobile user agents (iOS Safari, Android Chrome, installed PWAs) to bypass the photo gallery/file picker and immediately launch the rear camera app. Meanwhile, live camera capture is already handled directly by the centerpiece **Snap a gift** button via `navigator.mediaDevices.getUserMedia`.

## Goals / Non-Goals

**Goals:**
- Ensure tapping **Upload photo** (and **Gallery** / **Choose Photo Instead**) opens the device photo gallery / OS image picker on mobile rather than launching the camera app.
- Preserve existing image selection, compression, AI analysis (`/api/analyze`), and Confirm Gift modal behavior once an existing photo is chosen.
- Handle unreadable image files cleanly via `img.onerror` (revoking the object URL and surfacing a clear fallback).
- Prevent regressions with automated component and Playwright E2E tests.

**Non-Goals:**
- Changing the live camera viewfinder (`Snap a gift` / `getUserMedia`) behavior.
- Supporting multi-photo batch uploads in a single picker interaction.
- Building a custom in-app gallery browser.

## Decisions

### 1. Remove `capture="environment"` from the Upload File Input
- **Decision:** Keep `type="file"` and `accept="image/*"` on the hidden `fileInputRef` input, and remove `capture="environment"`.
- **Rationale:** Without `capture`, Android opens the system Photo Picker / Gallery and iOS presents the standard Photo Library / Browse picker (with Photo Library as the primary option) rather than jumping straight into the camera viewfinder. All three callers (`Upload photo`, `Gallery`, `Choose Photo Instead`) share the exact intent of picking an existing photo.
- **Alternative considered:** Maintaining two separate `<input type="file">` elements (one with `capture` and one without). Rejected because the app already provides live camera capture through the `Snap a gift` viewfinder (`getUserMedia`), and none of the `fileInputRef` callers are meant to launch the native camera app.

### 2. Defensive Image Decode Error Handling
- **Decision:** Add an `img.onerror` handler in `handleFileUpload` that calls `URL.revokeObjectURL(url)`, sets `aiError` to a clear message (`"Couldn't read that photo — enter details manually below."`), and opens the manual Confirm Gift draft so the volunteer is never left stuck without feedback.
- **Rationale:** Mobile photo galleries can occasionally contain unsupported or corrupted files; handling `onerror` avoids memory leaks and silent no-ops.

### 3. Regression Testing Strategy
- **Decision:** Add:
  - A component test asserting the file input has `type="file"`, `accept="image/*"`, and **no** `capture` attribute, and verifying that clicking **Upload photo** triggers the file input cleanly.
  - A Playwright E2E test (running on both Desktop Chromium and Mobile Chromium) verifying the `Upload photo` flow selects an existing image via `filechooser`, sends it to `/api/analyze`, and opens the Confirm Gift dialog with the selected photo preview.

## Risks / Trade-offs

- **[iOS Safari still shows "Take Photo" as a secondary option in the OS action sheet alongside "Photo Library"]** → Expected native iOS behavior for `<input type="file" accept="image/*">` without `capture`; crucially, it no longer jumps straight into the camera app, and **Photo Library** is directly selectable.
- **[PWA cache on installed mobile devices]** → `vite-plugin-pwa` uses `registerType: 'autoUpdate'`, so installed PWAs will pick up the fix automatically on the next load after deployment.
