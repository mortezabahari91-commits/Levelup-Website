# Level Up | Farsi — Book Integration Validation Checklist (v2.0 · Stage C)

Use this checklist for every book package arriving from Stage A (Muse) / Stage B (ChatGPT) before approving technical integration or authorized public release.

---

## Gate 1 — Upstream Triage, Rights & Staging Hygiene
- [ ] Confirm Stage B (ChatGPT) approval record exists and review `unresolved-items.md` / `manifest.json` for open blockers.
- [ ] Verify publication rights, author credit, translator credit, and copyright notice status.
- [ ] **Never place internal QA files** (`manifest.json`, `approval-log.md`, `change-log.md`, `unresolved-items.md`, `editorial-report.md`, `report.json`, raw `manuscript.json`, unverified PDFs) inside `public/`. Store retained upstream packages in `archive/production-packages/`.
- [ ] Confirm target state:
  - **Staging / technical integration only:** `publicationStatus: 'staging'`, register in `src/data/stagingRegistry.ts`, store PDF/figures ONLY in `staging/books/<bookId>/`.
  - **Explicitly authorized public release:** register in `src/data/catalog.ts` + `src/data/books.ts` (including `BOOK_SAMPLE_COUNTS`), place public assets in `public/assets/books/<bookId>/`.

## Gate 2 — Schema v2.0 & Identifier Integrity
- [ ] Validate `manuscript.json` against `docs/book.schema.json` (v2.0) — zero schema errors, zero forbidden runtime fields (`sourceStartOffset`, `sliceKey`, `sliceStartNumber`, `continuesNext`, `isContinuation`).
- [ ] Confirm `schemaVersion: '2.0'` and optional `revision` string are populated.
- [ ] Confirm `manuscript.bookId === product.id` and matches the lazy loader key in `src/data/books.ts` (published) or `src/data/stagingRegistry.ts` (staging).
- [ ] Confirm `product.speakerId` matches an existing `Speaker.id` in `src/data/catalog.ts`.
- [ ] Confirm `manuscript.totalSampleChapters` equals `chapters.filter((c) => c.isSample).length`, and matches `BOOK_SAMPLE_COUNTS[bookId]` (when published).
- [ ] Confirm all `chapter.id` and `block.id` values are **globally unique** across the book.
- [ ] Confirm every `block.type` is in the 8 supported v2.0 types (`paragraph`, `heading`, `quote`, `exercise`, `bullets`, `summary`, `image`, `separator`) — **never** `type: 'list'`.
- [ ] Confirm `heading.level` (when set) is `2 | 3 | 4`, `separator.textFa === ""`, `quote.attributionFa` is clean plain text, and `bullets` ordered lists use `listStyle: 'ordered'` + valid `startNumber >= 1`.
- [ ] **Structured Footnotes & Endnotes (if present):**
  - [ ] Every `note.id` in `manuscript.notes` is unique and stable.
  - [ ] Source note numbering (`number`, `labelFa`, `numberingSystem`) is preserved with zero duplicates or automatic renumbering.
  - [ ] Every `noteRefs[].noteId` resolves to an existing `BookNote.id`, and every `offset` satisfies `0 <= offset <= textFa.length`.
  - [ ] Multi-paragraph notes use `paragraphsFa: string[]` (no raw `\n\n` inside a single string).
  - [ ] Ordinary parenthesized numbers `(1)`, `(۱)`, `(1998)`, `(۱۴۰۲)` remain plain text with no erroneous `noteRefs`.

## Gate 3 — Persian Editorial & Content Fidelity Audit
- [ ] Zero Arabic character leaks in Persian prose (`ي` → `ی`, `ك` → `ک`, stray `ة`/`ۀ` reviewed).
- [ ] Consistent نیم‌فاصله (`\u200c`) in prefixes/suffixes (`می‌`, `نمی‌`, `‌ها`, `‌تر`, `‌ترین`, compound words).
- [ ] Persian punctuation used consistently (`،`, `؛`, `؟`, `«»`, `—`) for editorial quality and clean paged-mode sentence breaks.
- [ ] Persian numerals (`۰-۹`) and thousands separator (`٬`) used consistently in Persian prose; Latin digits preserved where intentional (Latin titles, citations, URLs).
- [ ] Zero OCR/watermark artifacts (third-party URLs, Telegram handles, stray page numbers, running headers/footers).
- [ ] Spot-check first chapter, middle chapter, last chapter, and endnotes against upstream source evidence (zero truncation, zero unauthorized paraphrasing).
- [ ] Verify mixed Persian + Latin passages render cleanly with automatic `<bdi dir="ltr">` isolation without altering stored text.

## Gate 4 — Assets & PDF Verification
- [ ] **Published free PDFs:** verify file exists at `public/assets/books/<bookId>/pdf/<bookId>.pdf`, starts with `%PDF-`, is `< 25 MiB` (Cloudflare Assets single-file limit), and passes visual RTL inspection.
- [ ] **Paid books requiring restricted PDF access:** confirm paid PDF is **NOT** placed in static `public/` (UI hiding of download links is UI gating only, not server-side access control).
- [ ] **Staged PDFs:** verify file exists ONLY under `staging/books/<bookId>/pdf/<bookId>.pdf` (never in `public/`).
- [ ] **Image blocks:** verify every `imageUrl` resolves, `altFa`/`captionFa` are meaningful, `fit` defaults to `'contain'` (no cropping of diagrams/plates), and no orphaned images exist.

## Gate 5 — Reader & UI Functional Verification (Desktop + Mobile)
- [ ] **Catalog, PDP & Library Drawer:** Card, highlights, price/free badge, and exact sample chapter count display accurately.
- [ ] **Chapter Badges:** Verify `پیش‌گفتار`, `مقدمه`, `قانون N`, `فصل N`, `جمع‌بندی`, and `پانوشت‌ها` render accurately in TOC, header, and search hits.
- [ ] **First, Middle & Last Chapters:** Verify both **Continuous Scroll** and **Paged Mode** on desktop (~1440px) and mobile (~390px) viewports.
- [ ] **Extended Blocks:** Verify `h2`/`h3`/`h4` hierarchy, quote attributions (last slice only when split), ordered lists with custom `startNumber` continuing across page splits, nested lists, decorative separators, and `object-contain` images.
- [ ] **Structured Footnotes:** Click/tap inline footnote markers, verify popover opens cleanly (multi-paragraph scroll, Escape closes), click **"مشاهده در بخش پانوشت‌ها"**, and verify **"بازگشت به متن اصلی"** restores the exact reading position in both scroll and paged modes.
- [ ] **Study Tools:** Verify debounced search (~180 ms), Persian-normalized `<mark>` highlighting (`ي`/`ك`, ZWNJ, diacritics, Persian/ASCII digits), bookmarks, highlights, and progress persistence across reload.
- [ ] **Access Gating:** For paid books, verify non-sample chapters show accurate sample counts in paywall and PDF download button is hidden while locked.

## Gate 6 — Build, Automated Tests & Regression Gate
- [ ] Add `src/content/books/<bookId>/book.test.ts` validating chapter/block/note counts, unique IDs, valid `noteRefs` offsets, speaker FK, registration, Persian+Latin search, and pagination.
- [ ] Run `npm run lint` (`tsc --noEmit`) — zero errors.
- [ ] Run full test suite (default + `VITE_ENABLE_STAGING_BOOKS=true`) — 100% pass.
- [ ] Run `npm run build` (`vite build`) — verify initial `assets/index-*.js` did not grow with manuscript bytes, confirm dedicated lazy `manuscript-*.js` chunks, and confirm zero staged book IDs/PDFs appear in `dist/`.
- [ ] Report modified files, validations actually executed (separating browser checks from Node/SSR tests), editorial corrections applied, unresolved issues, verification limitations, and readiness status.
