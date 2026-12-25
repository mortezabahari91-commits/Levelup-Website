# Unresolved Dependencies & Pre-Launch Checks

1. **Rights & Translator Attribution Verification:**
   - Catalog copy credits `Levelup.farsi` as translator per explicit user instruction.
   - However, the uploaded source PDF colophon (PDF p. 5) lists Iranian print publisher `انتشارات برقعی` / `شرکت مدیر سبز`, translators `ژان بقوسیان` and `بنفشه عطرسائی`, editor `آذر جوزی`, and states `تمامی حقوق برای ناشر محفوظ است.` (all rights reserved), and the source filename contains `[BUTbook@]`.
   - Additionally, CIP lists publication year `۱۳۹۲` and ISBN `978-600-91800-3-7`, while the colophon lists `۱۳۹۳` and ISBN `978-600-91800-5-9` (`2014` on title page).
   - **Action required before public launch:** Confirm written rights/permission to publish and verify accurate translator credit for the exact edition you are distributing.

2. **Website `speakerId` Verification:**
   - `source/product.json` uses `"speakerId": "brian-tracy"`.
   - Confirm that `"brian-tracy"` exists in the live Level Up website's speakers collection; if not, update `speakerId` or create a verified speaker profile separately (do not invent portrait/biography fields here).

3. **Persian RTL PDF Production & Visual QA:**
   - `delivery/business-leadership.pdf` is pending generation with true Persian RTL shaping, embedded fonts, and page-by-page visual inspection.
   - `pdfUrl` is intentionally omitted from `source/manuscript.json` until the PDF exists under `public/assets/books/business-leadership/pdf/business-leadership.pdf`.

4. **Cover Artwork:**
   - The original PDF p. 1 cover carries ModireSabz styling/branding and was excluded. Provide approved Level Up | Farsi cover art if needed for the catalog card or PDF cover.

5. **Repository Validator:**
   - `scripts/validate-book-package.mjs` in Node.js was **not run** in this environment (Python `jsonschema` Draft 2020-12 and semantic validation passed). Run the Node.js validator after copying files into the website workspace.
