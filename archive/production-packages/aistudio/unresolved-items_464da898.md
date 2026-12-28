# Unresolved Dependencies — `financial-independence`

1. **`speakerId` & Author Metadata:** `product.json` and `product.ts` currently use `"speakerId": "pending-speaker-id"`. Confirm the full author name, original English title, and an existing website `speakerId` (or create a separate speaker profile entry) before deploying.
2. **Print-Ready Persian RTL PDF (`delivery/financial-independence.pdf`):** Not generated or visually inspected in this runtime. Generate the PDF directly from `source/manuscript.json` using embedded Persian fonts with proper RTL shaping, inspect every page visually against the Persian PDF quality checklist, and place the verified PDF in `delivery/financial-independence.pdf`.
3. **Public PDF Exposure:** Confirm whether a public downloadable PDF should also be placed in `website/public/assets/books/financial-independence/pdf/financial-independence.pdf` and referenced via `pdfUrl` in `manuscript.json` / `manuscript.ts`.
4. **Node.js Package Validator:** `scripts/validate-book-package.mjs` was not run in this environment; run it locally against the unpacked package once the PDF and `speakerId` are finalized.
