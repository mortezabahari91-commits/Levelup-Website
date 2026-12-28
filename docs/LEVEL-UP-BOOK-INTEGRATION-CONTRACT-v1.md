# LEVEL UP | FARSI — Book Integration Contract v2.0

**Contract Version:** 2.0 (Authoritative — Updated 2026-12-28 after Phase 1 & Phase 2 completion)  
**Target Platform:** Level Up | Farsi (`levelup-farsi`, React 19 + Vite 8 + TypeScript + Tailwind CSS v4, deployed as static SPA assets via `wrangler.jsonc`)  
**Audience:** External book production agents (Stage A: Muse / OCR pipeline), independent review agents (Stage B: ChatGPT), and Stage C website integration maintainers (Google AI Studio).

> **Self-Contained Specification Notice:** External production agents can produce 100%-compatible Level Up | Farsi book packages using this contract, `docs/book.schema.json`, and `docs/book-integration-example.json` without needing access to the website repository. Backward compatibility with all v1.0 manuscripts is fully preserved.

---

## 1. Authoritative Data Schema (v2.0)

### 1.1 TypeScript Interfaces (`src/utils/reader.ts` & `src/data/catalog.ts`)

```ts
export type NoteNumberingSystem = 'persian' | 'latin';
export type HeadingLevel = 2 | 3 | 4;
export type SeparatorVariant = 'dots' | 'asterism' | 'line';

export interface NoteReference {
  /** Must match an existing BookNote.id in manuscript.notes */
  noteId: string;
  /** Exact UTF-16 character index (0..textFa.length) in the hosting textFa */
  offset: number;
  /** Optional source-preserved marker label override for this citation */
  labelFa?: string;
}

export interface BookNote {
  id: string;
  number: number | string;
  labelFa?: string;
  numberingSystem?: NoteNumberingSystem; // default: 'persian'
  kind?: 'footnote' | 'endnote';          // default: 'endnote'
  titleFa?: string;
  paragraphsFa: string[];                 // 1+ paragraphs
  chapterId?: string;                     // optional jump to dedicated endnotes chapter
  blockId?: string;                       // optional target block inside chapterId
}

export interface ListItemNode {
  id?: string;
  textFa: string;
  noteRefs?: NoteReference[];
  children?: ListItemNode[];
  childListStyle?: 'unordered' | 'ordered';
  childStartNumber?: number;
  childNumberingSystem?: NoteNumberingSystem;
}

export interface BookContentBlock {
  id: string;
  type:
    | 'heading'
    | 'paragraph'
    | 'quote'
    | 'exercise'
    | 'image'
    | 'summary'
    | 'bullets'
    | 'separator';
  textFa: string;
  titleFa?: string;
  level?: HeadingLevel;                   // heading only (2 | 3 | 4, default 3)
  attributionFa?: string;                 // quote only
  variant?: SeparatorVariant;             // separator only ('dots' | 'asterism' | 'line')
  listStyle?: 'unordered' | 'ordered';    // bullets only (default 'unordered')
  startNumber?: number;                   // ordered bullets only (default 1)
  numberingSystem?: NoteNumberingSystem;  // ordered bullets only (default 'persian')
  itemsFa?: string[];                     // legacy flat list items (bullets & summary)
  items?: ListItemNode[];                 // structured/nested list items (takes precedence over itemsFa)
  noteRefs?: NoteReference[];             // inline structured footnote/endnote refs in textFa
  imageUrl?: string;                      // image only
  captionFa?: string;                     // image only
  altFa?: string;                         // image only
  aspectRatio?: string;                   // image only (e.g. '16/9', '4/3')
  fit?: 'contain' | 'cover';              // image only (default 'contain')
}

export interface BookChapter {
  id: string;
  index: number;
  badgeFa?: string;                       // optional explicit badge ('پیش‌گفتار', 'مقدمه', 'قانون ۱')
  titleFa: string;
  subtitleFa: string;
  readingMinutes: number;
  isSample: boolean;
  blocks: BookContentBlock[];
}

export interface BookManuscript {
  bookId: string;
  schemaVersion?: '1.0' | '2.0';
  revision?: string;
  totalSampleChapters: number;
  pdfUrl?: string;
  notes?: BookNote[];
  chapters: BookChapter[];
}
```

### 1.2 Supported Content Block Types (8 Total)

| Block `type` | Allowed Optional Fields | Rendering & Pagination Behavior |
| --- | --- | --- |
| `paragraph` | `noteRefs` | Standard Persian prose; `<bdi dir="ltr">` Latin isolation; Persian-normalized search highlights; natural page splitting (sentence → clause → word) with exact `noteRefs` partitioning (zero duplicate or dropped markers). |
| `heading` | `level` (`2 \| 3 \| 4`, default `3`), `noteRefs` | Renders `<h2>` (`level: 2`), `<h3>` (`level: 3`), or `<h4>` (`level: 4`). Protected against bottom-of-page orphans in paged mode. |
| `quote` | `attributionFa`, `noteRefs` | Renders `<figure><blockquote>` plus optional `<figcaption>` for `attributionFa` (rendered only on the final slice if a long quote splits across pages). |
| `bullets` | `listStyle`, `startNumber`, `numberingSystem`, `items` or `itemsFa`, `noteRefs` (for optional `textFa` lead-in) | Unordered (`<ul>`) or ordered (`<ol start={n}>`) lists with custom starting numbers, Persian (`۱.`) or Latin (`1.`) numerals, and recursive nested sub-lists (`items[].children`). Splits cleanly across pages while carrying running ordered numbering (`sliceStartNumber`). |
| `summary` | `titleFa`, `items` or `itemsFa` | Styled chapter summary callout box (cohesive; never split across pages). |
| `exercise` | `titleFa`, `noteRefs` | Styled actionable exercise box with quick-note button (cohesive). |
| `image` | `imageUrl` (required), `captionFa`, `altFa`, `aspectRatio`, `fit` (default `'contain'`) | Renders `<figure><img loading="lazy" /><figcaption/></figure>` with `object-contain` by default so book plates, charts, and diagrams are never cropped. |
| `separator` | `variant` (`'asterism' \| 'dots' \| 'line'`, default `'asterism'`) | Centered decorative section break (`role="separator"`, `textFa` must be `""`). |

> **Important Naming Rule:** Use `type: "bullets"` (with `listStyle: "ordered"` or `"unordered"`) for all lists—do **NOT** emit `type: "list"`.

---

## 2. Structured Footnotes & Endnotes Rules

1. **Explicit structured references ONLY:** Attach inline markers exclusively through `noteRefs: [{ noteId, offset, labelFa? }]` referencing `BookNote.id` inside `manuscript.notes`.
2. **Never auto-parse plain numbers:** Ordinary parenthesized numbers, dates, and list markers in prose—such as `(1)`, `(۱)`, `(۱۹۹۸)`, `(1998)`, `(۱۴۰۲)`—are rendered verbatim as normal prose and are **never** converted into footnote buttons.
3. **Source-preserved numbering:** The reader displays `ref.labelFa ?? note.labelFa ?? (numberingSystem === 'latin' ? String(note.number) : toPersianDigits(note.number))`. Numbers are **never** auto-renumbered or deduplicated silently.
4. **Multi-paragraph notes:** Put each paragraph as a separate string inside `note.paragraphsFa: string[]`. Do not concatenate paragraphs with `\n\n`.
5. **Popover + Full Endnotes + Return-to-Origin:**
   - Tapping/clicking any inline superscript marker opens an accessible popover showing the full multi-paragraph note.
   - Clicking **"مشاهده در بخش پانوشت‌ها"** either navigates to `(note.chapterId, note.blockId)` (if provided) with a floating **"بازگشت به متن اصلی"** button, OR opens the Study Drawer's dedicated `پانوشت` tab scrolled straight to that note with a **"بازگشت به متن"** button restoring the exact original reading spot.
6. **Scale:** Tested with **184+ multi-paragraph endnotes** in a single 206,000-word manuscript (`buildNoteIndex` + `buildNoteBacklinkIndex` combined: **1.92 ms**).

---

## 3. Valid vs. Invalid Structure Examples

### 3.1 Valid Examples

**Valid — Structured footnote next to ordinary parenthesized year:**
```json
{
  "id": "law-c01-b004",
  "type": "paragraph",
  "textFa": "این رویداد در سال (۱۹۹۸) میلادی ثبت شد و در کتاب The 48 Laws of Power تحلیل شده است.",
  "noteRefs": [{ "noteId": "en-12", "offset": 40 }]
}
```

**Valid — Ordered list starting at 5 with nested unordered sub-list:**
```json
{
  "id": "law-c03-b012",
  "type": "bullets",
  "textFa": "ادامهٔ قواعد از بند پنجم:",
  "listStyle": "ordered",
  "startNumber": 5,
  "numberingSystem": "persian",
  "items": [
    {
      "id": "li-5",
      "textFa": "قاعدهٔ پنجم: همیشه زمان‌بندی را کنترل کنید.",
      "children": [
        { "id": "li-5a", "textFa": "شتاب‌زدگی نشانهٔ ضعف است." }
      ],
      "childListStyle": "unordered"
    },
    { "id": "li-6", "textFa": "قاعدهٔ ششم: سکوت را به عنوان ابزار به کار ببرید." }
  ]
}
```

**Valid — Quote with attribution & decorative separator:**
```json
{
  "id": "law-c01-b009",
  "type": "quote",
  "textFa": "همیشه کمتر از آنچه لازم است بگویید.",
  "attributionFa": "لویی چهاردهم، دربار ورسای"
}
```
```json
{
  "id": "law-c01-b010",
  "type": "separator",
  "variant": "asterism",
  "textFa": ""
}
```

### 3.2 Invalid Examples (Will Be Rejected by Schema / Validator)

1. **INVALID — Unsupported `type: "list"` instead of `"bullets"`:**
   ```json
   { "id": "b1", "type": "list", "textFa": "", "itemsFa": ["یک"] }
   ```
   *Fix:* Use `"type": "bullets"` with `"listStyle": "ordered"` or `"unordered"`.

2. **INVALID — Runtime pagination fields authored in static manuscript:**
   ```json
   { "id": "b1", "type": "paragraph", "textFa": "متن...", "sourceStartOffset": 0, "sliceKey": "b1@0" }
   ```
   *Fix:* Remove all runtime fields (`sourceStartOffset`, `sliceKey`, `sliceStartNumber`, `continuesNext`, `isContinuation`).

3. **INVALID — Ad-hoc Markdown footnote tokens embedded in `textFa` instead of `noteRefs`:**
   ```json
   { "id": "b1", "type": "paragraph", "textFa": "این ادعا مستند است[^12]." }
   ```
   *Fix:* Remove `[^12]` from `textFa` and emit `"noteRefs": [{ "noteId": "en-12", "offset": 17 }]` pointing to `manuscript.notes`.

4. **INVALID — Broken `noteId` reference or out-of-range offset:**
   ```json
   { "id": "b1", "type": "paragraph", "textFa": "کوتاه", "noteRefs": [{ "noteId": "missing-note", "offset": 99 }] }
   ```
   *Fix:* Every `noteId` must exist in `manuscript.notes` and `0 <= offset <= textFa.length`.

5. **INVALID — Raw HTML or Markdown formatting inside `textFa`:**
   ```json
   { "id": "b1", "type": "paragraph", "textFa": "متن <b>مهم</b> یا **برجسته**" }
   ```
   *Fix:* Plain UTF-8 Persian/Latin text only. React escapes HTML, and Markdown markers render literally.

6. **INVALID — Non-empty `textFa` on `separator`, or missing `imageUrl` on `image`:**
   ```json
   { "id": "s1", "type": "separator", "textFa": "* * *" }
   ```
   *Fix:* Set `"textFa": ""` and `"variant": "asterism"` (or `"dots"` / `"line"`).

7. **INVALID — Placeholder `speakerId` in `product.json`:**
   ```json
   { "id": "my-book", "speakerId": "pending-speaker-id" }
   ```
   *Fix:* Match an existing `Speaker.id` in `src/data/catalog.ts` (or register the new speaker first).

---

## 4. Persian Editorial & Typography Rules

| Concern | Runtime Handling | Upstream / Stage-C Requirement |
| --- | --- | --- |
| Mixed Persian + Latin BiDi | **Automatic visual `<bdi dir="ltr">` isolation** in `AnnotatedProseBlock`, `ReaderStudyDrawer`, and footnote popovers (stored text is never mutated). | Keep clean UTF-8 Persian & Latin text without manual BiDi control chars unless strictly required. |
| Persian search & search highlighting | **Automatic Persian normalization** (`ي/ى→ی`, `ك→ک`, `ة/ۀ→ه`, `أ/إ/آ→ا`, diacritics/tatweel stripped, ZWNJ↔space, Persian/Arabic-Indic/ASCII digits) in BOTH `searchBookChapters` and `buildTextSegments` `<mark>` highlighting. | Still normalize prose (`ی`, `ک`, نیم‌فاصله `\u200c`, `،`, `؛`, `؟`, `«»`, `—`, Persian digits `۰-۹`) before integration for editorial consistency and clean paged sentence breaks. |
| Chapter labels & sample counts | **Automatic:** `formatChapterBadgeFa` distinguishes `پیش‌گفتار`, `مقدمه`, `دیباچه`, `سرآغاز`, `یادداشت مترجم`, `پانوشت‌ها`, `جمع‌بندی`, `نتیجه‌گیری`, `فصل N`, `قانون N` (with optional `chapter.badgeFa` override). Reader and Library Drawer show actual sample counts (`BOOK_SAMPLE_COUNTS` + `chapters.filter(c => c.isSample).length`). | Set `totalSampleChapters` equal to `chapters.filter(c => c.isSample).length` and update `BOOK_SAMPLE_COUNTS` in `src/data/books.ts` for published books. |
| Line breaks inside paragraphs | `<p>` collapses single `\n` to space. | Split distinct paragraphs into separate `paragraph` blocks (or `paragraphsFa[]` entries for notes). |

---

## 5. Staging, Asset Placement & PDF Access Control

1. **Staging isolation (mandatory before publication authorization):**
   - Register staged books in `src/data/stagingRegistry.ts` (`publicationStatus: 'staging'`), **never** in `src/data/books.ts` or public `PUBLISHED_PRODUCTS`.
   - Store staged PDFs and figure images ONLY under `staging/books/<bookId>/` (outside `public/`). Vite aliases `stagingRegistry.ts` → `stagingRegistry.empty.ts` on production builds so zero staged metadata, chunks, or assets enter `dist/`.
   - Store internal upstream QA packages (`manifest.json`, `approval-log.md`, `change-log.md`, `editorial-report.md`, raw JSON) ONLY in `archive/production-packages/` — **never** in `public/`.
2. **PDF availability controls & security distinction:**
   - The reader UI gates the PDF download button on `Boolean(manuscript.pdfUrl) && unlocked` (hiding the download link in both desktop top bar and Study Drawer for locked paid books).
   - **Critical architectural distinction:** Because Level Up | Farsi is currently a static SPA deployed via Cloudflare Workers Static Assets (`wrangler.jsonc`), any PDF placed inside `public/assets/books/<bookId>/pdf/` is **publicly retrievable by direct URL** even when the UI download button is hidden.
   - **Policy:**
     - **Free / open-access published books:** Static hosting under `public/assets/books/<bookId>/pdf/<bookId>.pdf` is appropriate (verify size < 25 MiB Cloudflare Assets single-file limit).
     - **Staged books:** Keep PDFs under `staging/books/<bookId>/pdf/` (never emitted into `dist/`).
     - **Paid books requiring real PDF access protection:** Do **not** place paid PDFs in `public/`. Deliver them via an authenticated backend endpoint / time-limited signed URLs (e.g., Cloudflare R2 + Worker auth) once server-side entitlement verification is introduced.
