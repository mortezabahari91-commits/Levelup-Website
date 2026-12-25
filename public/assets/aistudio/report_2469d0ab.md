# Validation Report — `financial-independence`

- **Overall status:** `partial-pass-pending-external-checks`
- **Chapters:** 7 (`totalSampleChapters`: 1)
- **Total blocks:** 66
- **Figures included:** 0 (5 unattributed source clipart images excluded per E-06)

## Checks Passed (Python Runtime)
- Canonical `manuscript.json` schema & required fields
- Canonical `product.json` schema & required fields
- Globally unique chapter IDs (`fi-ch-01`..`fi-ch-07`) and block IDs (`fi-c01-b001`..`fi-c07-b002`)
- Contiguous chapter indices (`1..7`) and contiguous sample prefix (`isSample: true` on Ch. 1 only)
- Zero forbidden runtime pagination fields
- Zero leftover `RazeJazb.com` watermarks or extraction artifacts

## Checks Not Run (External Dependencies)
- `scripts/validate-book-package.mjs` (Node.js runtime not available here)
- Print-ready Persian RTL PDF rendering and visual inspection of every page

## Warnings
- product.speakerId is set to placeholder 'pending-speaker-id'; replace with an existing website speakerId or create a speaker profile separately.
- Print-ready Persian RTL PDF (delivery/financial-independence.pdf) was NOT generated or visually inspected in this runtime.
- Node.js validator (scripts/validate-book-package.mjs) was NOT executed in this runtime; Python schema and contract checks passed.
