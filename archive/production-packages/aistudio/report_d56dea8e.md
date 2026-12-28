# Validation Report — `tracy-12-step-goal-setting`

- **Canonical JSON Schema validation (`python-jsonschema`):** Passed (`source/manuscript.json` and `source/product.json`).
- **Contract checks:** Passed — 13 chapters (`index` 0..12), 51 unique blocks, `totalSampleChapters: 13` matching contiguous `isSample: true` prefix, zero runtime pagination fields.
- **Node.js `scripts/validate-book-package.mjs`:** **Not run** (not available in this runtime).
- **PDF generation:** Generated via WeasyPrint 62.3 (19 pages, A5, `Noto Naskh Arabic` / `Noto Sans Arabic`) directly from `source/manuscript.json`. **Visual inspection not performed** — do not treat as print-ready until pages are visually checked.
- **Deployment blocker:** `speakerId` is set to `"REPLACE_WITH_EXISTING_BRIAN_TRACY_SPEAKER_ID"` and must be resolved against `src/data/speakers.ts` before deployment.
