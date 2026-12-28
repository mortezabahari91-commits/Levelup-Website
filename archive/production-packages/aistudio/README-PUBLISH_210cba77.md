# Level Up | Farsi Publishing Package — رهبری کسب و کار (`business-leadership`)

**Author:** Brian Tracy (`برایان تریسی`) · **Original Title:** *Leadership*
**Access Model:** Free / Public (`priceToman: 0`, all 22 chapters `isSample: true`)
**Translator Credit (requested):** `Levelup.farsi`
**Status:** `approved-editorial-pending-pdf` · **Deployment:** `requires-review`

## Package Contents

- `manifest.json` — package metadata, accurate validation statuses, and unresolved dependencies.
- `source/manuscript.json` — canonical unabridged manuscript (Intro + 21 chapters, 316 blocks, 18477 words, ~106 min).
- `source/product.json` — canonical catalog product record (`format: "book"`, `formatLabelFa: "کتاب"`, `priceToman: 0`).
- `website/src/content/books/business-leadership/manuscript.ts` — typed frontend module generated directly from `source/manuscript.json`.
- `website/src/content/books/business-leadership/product.ts` — typed frontend module generated directly from `source/product.json`.
- `website/registration-snippet.md` — exact imports & entries for `src/data/books.ts` and `src/data/catalog.ts`.
- `website/public/assets/books/business-leadership/figures/` — empty (source book has no inline figures).
- `website/public/assets/books/business-leadership/pdf/` — empty placeholder pending visually verified RTL PDF.
- `delivery/PDF-PENDING.md` — Persian RTL PDF checklist and honest pending notice.
- `editorial/change-log.md`, `approval-log.md`, `source-map.md`, `unresolved-items.md`.
- `validation/report.json`, `validation/report.md`.

## Quick Install Steps

1. Review `editorial/unresolved-items.md` (especially rights/attribution and `speakerId: "brian-tracy"`).
2. Copy `website/src/content/books/business-leadership/*.ts` into your website repo.
3. Apply the imports/entries from `website/registration-snippet.md`.
4. Run `node scripts/validate-book-package.mjs` in the website repo.
5. Generate and visually inspect `business-leadership.pdf` using `source/manuscript.json` and the checklist in `delivery/PDF-PENDING.md`; then optionally place it in `public/assets/books/business-leadership/pdf/` and add `pdfUrl`.
