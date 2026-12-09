---
task: completion-photo
artifact: tech-debt
---

# Tech debt: completion-photo

| ID | Location | Description | Kind | Removed by | Status |
| --- | --- | --- | --- | --- | --- |
| TD-completion-photo-1 | `api/src/routes/households.js` (PUT `/photo`) | EXIF metadata, possibly a GPS location, is stored as uploaded; the server does no image processing | limitation | `completion-photo-ui` (the browser re-encodes the downscaled image, which drops EXIF) | open |
