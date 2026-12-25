# Level Up | Farsi — Publishing Package (`tracy-12-step-goal-setting`)

- **Title (FA):** اصول ۱۲گانه‌ی هدف‌گذاری
- **Title (EN):** 12-Step Goal Setting
- **Author:** Brian Tracy (برایان تریسی)
- **Access Model:** Free (`priceToman: 0`, all 13 chapters public samples, public PDF enabled)
- **Deployment Status:** `requires-review`

## Required Steps for Implementing Model / Developer
1. **Resolve `speakerId`:** Check `src/data/speakers.ts` for Brian Tracy's existing `speakerId` and replace `"REPLACE_WITH_EXISTING_BRIAN_TRACY_SPEAKER_ID"` in both `source/product.json` and `website/src/content/books/tracy-12-step-goal-setting/product.ts`.
2. **Copy website files & register:** Follow `website/registration-snippet.md` to copy `manuscript.ts`, `product.ts`, and the public PDF, then register them in `src/data/books.ts` and `src/data/catalog.ts`.
3. **Visual PDF QA:** Inspect `delivery/tracy-12-step-goal-setting.pdf` (19 pages) at readable zoom for Persian glyph joining, RTL punctuation, and margins before publishing.
4. **Run validator:** Execute `scripts/validate-book-package.mjs` against the unpacked package in the website repo.
