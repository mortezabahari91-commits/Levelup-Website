# Level Up | Farsi — Architecture, Performance & Scalability Findings

**Last Updated:** 2026-12-28 (Post-Phase 1 & Phase 2 Implementation)  
**Methodology:** Static codebase inspection + empirical measurements (`vite build`, `tsc --noEmit`, `node:test` unit + SSR component suites, and synthetic 206,112-word / 54-chapter / 3,308-block / 184-endnote benchmark in Node.js).  
**Evidence Labeling:** Every item explicitly distinguishes **[MEASURED]** facts from **[THEORETICAL / PROJECTED]** concerns and explicitly separates Node.js/SSR checks from live browser testing.

---

## 1. Phase 1 & Phase 2 Measured Improvements

### 1.1 Bundle & Deployment Footprint **[MEASURED]**
| Metric | Pre-Phase 1 Baseline | After Phase 1 & Phase 2 | Delta |
| --- | --- | --- | --- |
| Initial `assets/index-*.js` | 1,169.58 kB (314.80 kB gzip) | **795.58 kB (225.38 kB gzip)** | **−32.0% raw / −28.4% gzip** (zero manuscripts in entry chunk) |
| Dedicated lazy book chunks | 0 | 8 published `manuscript-*.js` chunks (7–201 kB each) | Loaded strictly on demand |
| Total `dist/` footprint | 8.2 MB | 4.7 MB | **−42.7%** (57 QA files + 4 unused figures + staged PDF removed from `public/`) |
| Staged book leakage in `dist/` | Staged PDF exposed in `public/` | **0 references / 0 chunks / 0 files** | Compile-time Vite alias (`stagingRegistry.empty.ts`) |

### 1.2 Large-Manuscript Synthetic Benchmark — 206,112 Persian Words + 184 Endnotes **[MEASURED in Node.js]**
Profile matching *The 48 Laws of Power* (609 pages): **54 chapters · 3,308 blocks (headings 2/3, paragraphs, quotes with attribution, ordered nested lists, separators) · 206,112 Persian words · 184 multi-paragraph endnotes (184 backlinks)**.

| Operation | Measured Result (Node.js v22) | Notes |
| --- | --- | --- |
| Serialized UTF-8 JSON size | **2,309.4 KB (2.26 MB)** | ~500–650 KB compressed over HTTPS; loaded only when opening that book |
| `JSON.parse()` full manuscript | **8.73 ms** | Negligible single-load parse latency |
| V8 `heapUsed` delta | **+2.51 MB** | Lightweight in-memory footprint |
| `buildNoteIndex` + `buildNoteBacklinkIndex` (184 notes across 3,308 blocks) | **1.92 ms** | O(1) popover lookup + instant backlink resolution |
| Continuous-scroll mode pagination | **0.00 ms** | Pagination skipped completely in scroll mode |
| Active-chapter mobile pagination (cold, 32 pages, 390×844) | **31.58 ms** | Active chapter only (down from 363 ms eager all-chapter baseline) |
| Active-chapter mobile pagination (LRU cache hit) | **0.04 ms** | Keyed on `bookId`, `revision`/content fingerprint, `chapter.id`, and layout metrics |
| `searchBookChapters` — common term (capped at 40 hits) | **14.55 ms** | Combined with 180 ms UI debounce |
| `searchBookChapters` — rare term (single hit in chapter 41) | **92.69 ms** | Uses fast `normalizeSearchText` pre-filter before index mapping |
| `searchBookChapters` — full-book miss (scans all 3,308 blocks) | **69.77 ms** | Optimized 4.3× down from 300.35 ms unguarded mapper |

> **Architectural Decision on Chapter-Level Network Splitting:** Based on these measurements, per-book lazy chunking is the right architecture for 200,000-word books: JSON parse is `<9 ms`, heap overhead is `2.5 MB`, homepage payload is completely unaffected, and keeping the loaded book in memory enables instant cross-chapter navigation, full-book search (`<70 ms` worst case), and instantaneous jump-to-endnote / return-to-origin without extra network round-trips. Chapter-level network splitting should be deferred unless individual books exceed ~5–10 MB uncompressed (~500,000+ words).

---

## 2. Phase 2 Capabilities Implemented (2026-12-28)

1. **Structured Footnotes & Endnotes (`schemaVersion: '2.0'`):**
   - Explicit `BookNote[]` + `NoteReference[]` contract (never mistakes parenthesized numbers `(1)`, `(۱۹۹۸)`, `(1998)`, `(۱۴۰۲)` for footnote references).
   - Source-preserved Persian & Latin numbering (`formatNoteMarkerLabel`), multi-paragraph `paragraphsFa`, accessible popover (`BookReaderModal.tsx`), dedicated filterable `پانوشت` tab in `ReaderStudyDrawer.tsx`, optional jump to dedicated endnotes chapter (`note.chapterId`), and exact return-to-original-reading-position restore (`handleReturnToNoteOrigin`).
   - Exact `noteRefs` partitioning during paged-mode paragraph/quote splits (zero boundary duplication or dropped markers).
2. **Extended Content Blocks (Scroll + Paged):**
   - Multi-level `heading` (`level: 2 | 3 | 4` → `<h2>`/`<h3>`/`<h4>`) with orphan protection.
   - `quote` with `attributionFa` (`<figcaption>` rendered on last slice only when split).
   - `bullets` extended cleanly to support unordered, ordered (`listStyle: 'ordered'`), custom `startNumber`, Persian/Latin `numberingSystem`, and recursive nested sub-lists (`items: ListItemNode[]`) with seamless `sliceStartNumber` continuation across paginated splits.
   - `separator` decorative section breaks (`asterism`, `dots`, `line`).
   - `image` upgraded to `object-contain` default (`fit?: 'contain' | 'cover'`), `altFa`, `aspectRatio`, and mixed-direction caption.
3. **Persian & Mixed-Direction Rendering + Reader Hardening:**
   - Visual `<bdi dir="ltr">` isolation (`splitMixedDirectionRuns`) across prose, headings, quotes, list items, search snippets, footnote popovers, and endnotes without mutating stored text.
   - Persian-normalized search highlighting (`findNormalizedMatchRanges` in `buildTextSegments`) matching `ي`/`ك`, ZWNJ vs space, diacritics, and Persian/Arabic-Indic/ASCII digits.
   - Debounced in-book search (`180 ms` in `ReaderStudyDrawer.tsx`, instant clear/Enter flush).
   - Accurate chapter badges (`formatChapterBadgeFa`) fixing `مقدمه` vs `پیش‌گفتار`, `قانون N`, `فصل N`, `جمع‌بندی`, and `پانوشت‌ها`.
   - Actual sample chapter counts in `BookReaderModal` paywall and `LibraryDrawer` (`BOOK_SAMPLE_COUNTS`).
   - Stable unique React keys across `AnnotatedProseBlock` and `ProductDetailModal`.
   - Hardened `ChapterPaginationCache` keys including `bookId`, `revision`, and deterministic chapter content fingerprint.
   - PDF download buttons gated on `unlocked` in desktop top bar and Study Drawer.

---

## 3. Known Architectural Constraints & Deferred Items

1. **PDF Access Control on Static SPA Hosting:**
   - Hiding `<a download>` when `unlocked === false` is **UI gating only**, not real server-side access control. Any PDF stored in `public/assets/books/<bookId>/pdf/` remains directly fetchable by URL. Paid PDFs that require real access restriction must be served from authenticated/signed backend storage (e.g., Cloudflare R2 + Worker auth) rather than `public/`.
   - Cloudflare Workers Static Assets enforces a **25 MiB per-file ceiling**; large illustrated PDFs must stay under 25 MiB or be externally hosted on R2/CDN.
2. **Bookmark & Highlight Global Caps (Deferred Proposal):**
   - `sanitizeReaderAnnotations` (`src/utils/reader.ts`) retains backward-compatible global limits of 200 bookmarks and 400 highlights across all books; per-book partitioning or IndexedDB/cloud sync is intentionally deferred to a separate migration proposal to preserve existing `localStorage` compatibility.
3. **Headless Browser Runtime Verification:**
   - Container environment does not include a Chromium/Playwright binary; automated verification covers TypeScript compilation, Vite production bundle checks, Node.js unit/integration tests, `react-dom/server` HTML markup verification, and 206k-word benchmarks. Live visual typography/gesture checks (Canvas `measureText` HarfBuzz shaping, touch swipe, popover positioning on mobile Safari/Chrome) should be run in a real browser during preview sign-off.

---

## 4. Roadmap Beyond Phase 2 (50–500+ Books)

- **Catalog & Media Scaling (50–100 books):** Add catalog pagination/virtualization in `CatalogHub`, move large PDFs (>5 MB) to R2/CDN, and add automated `scripts/validate-book-package.mjs` CLI validating packages against `docs/book.schema.json`.
- **Authenticated Multi-Device Platform (100–500+ books):** Move user accounts, verified purchases, signed PDF URLs, and per-book cloud annotations/progress off `localStorage` onto a backend API + object storage, and add URL deep-linking (`/books/<bookId>/<chapterId>`).
