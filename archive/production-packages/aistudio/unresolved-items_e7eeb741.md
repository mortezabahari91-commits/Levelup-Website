# Unresolved Items — `tracy-12-step-goal-setting`

1. **`speakerId` lookup (Required before deployment):**
   - `source/product.json` and `website/src/content/books/tracy-12-step-goal-setting/product.ts` currently use `"REPLACE_WITH_EXISTING_BRIAN_TRACY_SPEAKER_ID"`.
   - The implementing model/developer must check `src/data/speakers.ts` in the Level Up website repository, substitute Brian Tracy's exact existing `speakerId`, and update `manifest.json` (`deploymentStatus`) once verified.
   - If Brian Tracy does not yet exist in `src/data/speakers.ts`, create a speaker profile separately before deploying (do not invent unverified biography or portrait assets).

2. **Visual PDF QA (Required before marking print-ready):**
   - `delivery/tracy-12-step-goal-setting.pdf` and `website/public/assets/books/tracy-12-step-goal-setting/pdf/tracy-12-step-goal-setting.pdf` were generated directly from `source/manuscript.json` using WeasyPrint 62.3 with `Noto Naskh Arabic` / `Noto Sans Arabic` fonts (19 pages).
   - Because this Python sandbox cannot visually inspect rendered page images, a human or vision-capable QA pass must inspect the PDF pages to verify Persian glyph joining, RTL punctuation, margins, and line breaks before publishing.

3. **Node.js package validator not executed:**
   - `scripts/validate-book-package.mjs` was not available in this environment. Python `jsonschema` validation against the canonical Level Up schemas passed; run the repository's Node.js validator locally before merging.

## Source-to-Chapter Page Map
- Pages 1–3 → `gs12-ch-00` (مقدمه: آمادگی برای هدف‌گذاری)
- Pages 4–5 → `gs12-ch-01` (قدم اول)
- Page 6 → `gs12-ch-02` (قدم دوم)
- Page 7 → `gs12-ch-03` (قدم سوم)
- Page 8 → `gs12-ch-04` (قدم چهارم)
- Page 9 → `gs12-ch-05` (قدم پنجم)
- Pages 9–10 → `gs12-ch-06` (قدم ششم)
- Page 10 → `gs12-ch-07` (قدم هفتم)
- Page 11 → `gs12-ch-08` (قدم هشتم)
- Pages 11–12 → `gs12-ch-09` (قدم نهم)
- Page 12 → `gs12-ch-10` (قدم دهم)
- Pages 13–14 → `gs12-ch-11` (قدم یازدهم)
- Pages 14–15 → `gs12-ch-12` (قدم دوازدهم)

## Asset List
- Figures: None (page 1 stage photo omitted per E-06; `figures/` directory is empty).
- PDF: `/assets/books/tracy-12-step-goal-setting/pdf/tracy-12-step-goal-setting.pdf` (public free copy + `delivery/tracy-12-step-goal-setting.pdf`).
