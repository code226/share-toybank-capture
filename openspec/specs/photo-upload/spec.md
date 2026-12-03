# photo-upload Specification

## Purpose
TBD - created by archiving change upload-photo-gallery. Update Purpose after archive.
## Requirements
### Requirement: Upload photo opens the photo gallery instead of forcing the camera
The hidden gift photo file input triggered by **Upload photo** (and by **Gallery** and **Choose Photo Instead** in the camera overlay) SHALL use `type="file"` and `accept="image/*"` and SHALL NOT include the `capture` attribute, so mobile browsers open the device photo gallery / image picker instead of launching the camera app.

#### Scenario: Volunteer taps Upload photo on mobile
- **WHEN** a volunteer taps or activates **Upload photo** on the Capture screen
- **THEN** the app triggers the `<input type="file" accept="image/*">` element without a `capture` attribute so the phone's photo gallery / image picker opens to choose an existing photo

#### Scenario: Volunteer taps Gallery or Choose Photo Instead from the camera overlay
- **WHEN** a volunteer activates **Gallery** in the camera viewfinder or **Choose Photo Instead** when camera access is unavailable
- **THEN** the camera stops and the same non-`capture` `<input type="file" accept="image/*">` element opens the device photo gallery

### Requirement: Existing gallery photo selection flows into gift confirmation
Selecting an existing image from the photo gallery SHALL process the image through compression and AI analysis (or manual fallback on decode/API failure) and open the Confirm Gift dialog.

#### Scenario: Volunteer picks a valid existing photo from the gallery
- **WHEN** a volunteer selects a valid image file from the photo gallery
- **THEN** the app compresses the image, submits it to `/api/analyze`, and opens the Confirm Gift dialog with the photo thumbnail and suggested details

#### Scenario: Volunteer picks an unreadable image file
- **WHEN** the selected image fails to decode in the browser (`img.onerror`)
- **THEN** the app revokes the temporary object URL, displays an accessible fallback message, and opens the Confirm Gift dialog so the volunteer can enter details manually without getting stuck

