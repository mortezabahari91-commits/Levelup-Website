# Tracy Financial Independence — Single-Book Publishing System

Status: scoped implementation plan  
Project: Level Up | Farsi  
Only in-scope book: `tracy-financial-independence`  
Persian title: `رسیدن به استقلال مالی`  
Source author: Brian Tracy  
Working branch: `docs/book-publishing-pipeline`

## 1. Scope: one book, end to end

This project is exclusively about preparing, improving, validating, previewing, and publishing the Level Up | Farsi Persian edition of **رسیدن به استقلال مالی**.

Do not build a generic multi-book CMS or publishing platform. Do not migrate, refactor, validate, or otherwise change the other five books or any other catalog products as part of this work.

The existing reader and storefront stay in place. We are building a focused production workflow around this manuscript and its assets.

### Explicitly out of scope

- The other Brian Tracy title, `tracy-book-1` / «قورباغه‌ات را قورت بده».
- David Goggins, Jocko Willink, Bruce Lee, Level Up Originals, and all other books.
- Generic multi-book authoring tools or a CMS.
- New payment, account, entitlement, or subscription infrastructure.
- Reader redesign or changes to pagination, bookmarks, highlights, search, or reading progress unless a verified issue in this book requires a minimal fix.

## 2. Verified current state

The existing project already contains this book in `src/data/books.ts` under the key `tracy-financial-independence`.

Its current manuscript configuration is:

| Property | Current value |
|---|---|
| Product/manuscript ID | `tracy-financial-independence` |
| Product title | رسیدن به استقلال مالی |
| Author/speaker | برایان تریسی / Brian Tracy |
| Product price | Free (0 Toman) |
| Chapter entries in reader | 8 |
| Main book chapters | 7 |
| Introduction | 1 |
| Sample chapters | 8 of 8 |
| PDF | Existing downloadable PDF |
| Inline figures | 4 |
| Reader block types used | heading, paragraph, quote, exercise, image, summary |

The eight reader entries are the introduction plus seven main chapters:

1. خوش آمدید به خانواده @Levelup.farsi
2. دوران طلایی ثروت‌آفرینی
3. قوانین ساده رسیدن به استقلال مالی
4. برای پول ارزش قائل باشید
5. از قانون تجمع برای ثروتمند شدن استفاده کنید
6. از دو قانون بزرگ ثروت استفاده کنید
7. اولین قانون برای رسیدن به موفقیت، صرفه‌جویی است
8. صبور باشید

The catalog describes the book as seven chapters. That is consistent with the reader having one introductory entry plus seven book chapters; preserve this distinction in UI copy and metadata rather than incorrectly presenting the introduction as an eighth main chapter.

### Existing assets

The manuscript references four figures under:

```text
/assets/books/financial-independence/fig_1.jpg
/assets/books/financial-independence/fig_2.jpg
/assets/books/financial-independence/fig_3.jpg
/assets/books/financial-independence/fig_4.jpg
```

The manuscript also references an existing PDF:

```text
/assets/aistudio/________________________Levelup.farsi_41e1b326.pdf
```

These are existing project assets. Do not rename, relocate, recompress, or replace them without first verifying all references and previewing the result.

## 3. Core principle

**One canonical manuscript, one publishing workflow, one book.**

The manuscript must not be copied into a second editable source. We will move the existing content into a canonical format and adapt it back to the exact `BookManuscript` structure already consumed by the reader.

The reader is the rendering engine; the publishing workflow is responsible for content integrity and release readiness.

## 4. Focused target structure

Start with this small structure; add files only when the implementation needs them:

```text
src/
  content/
    tracy-financial-independence/
      manuscript.json       # canonical chapter and block content
      editorial.json        # private production/review metadata
  data/
    books.ts                # compatibility export during migration
    catalog.ts              # existing storefront product metadata

scripts/
  validate-tracy-book.ts    # book-specific validation command

public/
  assets/
    books/
      financial-independence/
        fig_1.jpg
        fig_2.jpg
        fig_3.jpg
        fig_4.jpg
```

The canonical manuscript should use the current reader contract:

- Manuscript: `bookId`, `totalSampleChapters`, optional `pdfUrl`, `chapters`.
- Chapter: `id`, `index`, `titleFa`, `subtitleFa`, `readingMinutes`, `isSample`, `blocks`.
- Block: `id`, `type`, `textFa`, with the existing optional `titleFa`, `itemsFa`, `imageUrl`, and `captionFa` fields as appropriate.

Supported block types are exactly: `heading`, `paragraph`, `quote`, `exercise`, `image`, `summary`, and `bullets`.

Do not invent a new reader content model for this project.

## 5. Publishing workflow for this book

### Step A — Establish a trusted baseline

- Capture the current manuscript and its rendered output before changing its source.
- Confirm all eight chapter entries and their order.
- Confirm all eight are currently sample/readable chapters.
- Confirm the seven-chapter product description remains accurate.
- Verify the PDF and all four image assets exist.
- Record any content, typography, RTL, or layout defects discovered during review.

### Step B — Create the canonical manuscript

- Extract only `tracy-financial-independence` from the existing TypeScript manuscript.
- Store it in `src/content/tracy-financial-independence/manuscript.json`.
- Preserve every Persian character, punctuation mark, paragraph, quote, exercise, image caption, and block order exactly during the migration.
- Add a small compatibility adapter so the reader receives the same `BookManuscript` shape.
- Do not edit the other entries in `src/data/books.ts` except where strictly necessary to stop this one book from being duplicated.

### Step C — Validate this manuscript

The dedicated validator should report actionable errors for:

- Incorrect or missing book ID.
- Missing, duplicate, or out-of-order chapter IDs/indexes.
- Wrong chapter count or missing introduction.
- A mismatch between `totalSampleChapters` and actual sample chapter count.
- Missing Persian title, subtitle, reading estimate, or chapter content.
- Duplicate block IDs.
- Unsupported block types.
- Missing required `textFa` or type-specific fields.
- Image blocks without an existing local image, caption, or meaningful description.
- Missing PDF file or broken local asset paths.
- A catalog product that no longer matches this book's identity or free status.

Validation is intentionally specific to this book. It must not fail because another book has unrelated content or asset issues.

### Step D — Editorial and visual review

Review the entire book in the existing reader, on desktop and mobile:

- Persian RTL alignment, punctuation, numerals, and joined letterforms.
- Chapter titles, subtitles, reading-time labels, and chapter navigation.
- Paragraph rhythm, line length, spacing, and page breaks.
- Quotes, exercises, summaries, and image placement.
- All four illustrations and their captions.
- PDF opening/download behavior.
- Search, bookmarks, highlights, and reading progress.
- Scroll and paged reading modes, where supported.

Content corrections must be reviewed as editorial changes, not mixed invisibly into the technical migration.

### Step E — Publish

The book is ready for release when:

- The canonical manuscript is the only editable source.
- Validation passes.
- All referenced assets resolve.
- The reader preview has been reviewed.
- Editorial changes are approved.
- The production build succeeds.
- The release commit identifies the exact manuscript and asset versions.

## 6. Implementation milestones

### P0 — Baseline and book-specific guardrails

- Add a focused validator for `tracy-financial-independence`.
- Check its eight chapter entries, seven main chapters plus introduction, sample count, block IDs/types, and local assets.
- Add `npm run validate:tracy-book`.
- Run this check before the production build.
- No reader behavior changes.

### P1 — Canonical manuscript migration

- Create the canonical JSON manuscript for this book only.
- Create a compatibility adapter that returns the existing reader type.
- Compare the old and new data structurally.
- Confirm the reader output is unchanged before removing the old inlined copy.

### P2 — Book production and quality pass

- Review and improve this book's Persian editorial quality.
- Review all four illustrations and PDF behavior.
- Fix only verified issues affecting this book.
- Add a concise release checklist and a book-specific release record.

### P3 — Release and maintenance

- Publish this book after validation and review.
- Keep its manuscript, assets, and release notes together.
- Future changes to this book follow the same validation and preview workflow.

No multi-book abstraction is required to complete these milestones.

## 7. Commercial and security note

This particular book is currently free. Do not introduce payment or account infrastructure into the initial publishing work.

If its access model changes in the future, reassess delivery separately. A client-side lock is not secure access control for paid text; paid content would need server-side authorization and payment verification before it could be sold securely.

## 8. Definition of done

- Only `tracy-financial-independence` has been changed.
- The other books and products remain untouched.
- The canonical manuscript preserves the current Persian content.
- The reader still renders all eight entries correctly.
- The catalog still presents seven main chapters plus the introduction accurately.
- All four images and the PDF resolve.
- Invalid IDs, chapter order, block data, and missing assets fail with useful messages.
- Validation runs before production build.
- The free book remains free.
- No unnecessary reader redesign or generic publishing platform has been introduced.
