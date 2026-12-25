# Level Up | Farsi Publishing Package — `financial-independence`

- **Title (FA):** رسیدن به استقلال مالی
- **Access:** Free (`priceToman: 0`), 1 public sample chapter (`fi-ch-01`)
- **Status:** `draft-pending-pdf-and-speaker` (`deploymentStatus: requires-review`)

## Contents

- `manifest.json` — Package manifest and status
- `source/manuscript.json` — Canonical approved manuscript (7 chapters, 66 blocks)
- `source/product.json` — Canonical catalog product metadata
- `website/src/content/books/financial-independence/manuscript.ts` — Typed website manuscript module
- `website/src/content/books/financial-independence/product.ts` — Typed website product module
- `website/registration-snippet.md` — Exact import and registration instructions for `books.ts` and `catalog.ts`
- `editorial/change-log.md`, `approval-log.md`, `unresolved-items.md` — Editorial records and pending dependencies
- `validation/report.json`, `report.md` — Automated Python validation results and pending external checks

## Before Production Deploy

See `editorial/unresolved-items.md` (set real `speakerId`, render & visually verify `delivery/financial-independence.pdf`, and run `scripts/validate-book-package.mjs`).
