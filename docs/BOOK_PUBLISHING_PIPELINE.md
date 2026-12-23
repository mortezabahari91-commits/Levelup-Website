# Book Publishing Pipeline

Status: design baseline  
Target: Level Up | Farsi digital book library  
Branch: `docs/book-publishing-pipeline`

## Goal

Make publishing a repeatable production workflow. A book should move from an editorial manuscript to a validated reader-ready release without manually wiring every chapter into the application.

The current reader remains the rendering engine. This project adds a content workflow around it; it does not replace the reader or redesign the storefront.

## Current baseline (verified in the repository)

- The reader consumes `BookManuscript` objects from `src/data/books.ts`.
- The current manuscript contract is `bookId`, `totalSampleChapters`, optional `pdfUrl`, and ordered `chapters`.
- Chapters contain typed content blocks: heading, paragraph, quote, exercise, image, summary, and bullets.
- Product-facing metadata and prices live separately in `src/data/catalog.ts`.
- Six manuscripts are registered in `BOOK_MANUSCRIPTS`.
- The first book, `tracy-financial-independence`, is free and has a PDF asset. The other five manuscripts have sample chapters and locked chapters.
- Reader preferences, progress, bookmarks, and highlights are persisted in browser `localStorage`.
- Checkout/order creation is currently client-side. No server-side payment verification or authenticated content delivery was found in the inspected code.

## Guiding decisions

1. **Keep the reader stable.** Do not rewrite pagination, annotations, or reader UI as part of the first publishing milestone.
2. **Separate editorial content from storefront metadata.** Manuscripts describe the reading experience; catalog products describe how a book is presented and sold.
3. **One canonical manuscript per book.** Avoid maintaining a manuscript in two places.
4. **Validate before preview and build.** Broken IDs, missing images, invalid chapter order, and incorrect sample configuration should fail early.
5. **Keep the first version deliberately small.** No CMS, database, account system, or payment integration is required to establish the publishing pipeline.
6. **Treat paid-content security as a release blocker.** Hiding a chapter in React is not access control if its text is already shipped in the public JavaScript bundle.

## Proposed content layout

Introduce this gradually, one book at a time:

```text
src/
  content/
    books/
      tracy-financial-independence.json
      goggins-book-1.json
      ...
    books.ts                 # temporary compatibility adapter, if needed
  data/
    catalog.ts               # product/storefront metadata remains here
    books.ts                 # legacy source, removed only after migration

scripts/
  validate-books.ts
  publishing/
    validate-manuscript.ts
    validate-assets.ts

schemas/
  book-manuscript.schema.json

public/
  assets/
    books/
      <book-id>/
        cover.webp
        figures/
        ...
```

The JSON manuscript should initially mirror the existing `BookManuscript` contract. The schema may add a `schemaVersion` wrapper during implementation, but the reader adapter must output the exact runtime shape the reader already expects.

Do not move all six books in one risky change. Migrate the free book first, compare the generated runtime object with the current TypeScript manuscript, and only then migrate the paid samples.

## Manuscript contract

The canonical manuscript needs:

- `bookId`: stable ID matching exactly one `Product.id`.
- `totalSampleChapters`: expected number of sample chapters.
- `pdfUrl`: optional public PDF path for books that have a downloadable PDF.
- `chapters[]`: ordered chapter records with stable IDs, integer indexes, Persian title/subtitle, reading estimate, sample flag, and content blocks.
- Every block has a stable ID and a supported block type.
- Block-specific fields are required only for their relevant type. For example, image blocks need an image path; bullets and summaries need items; exercises and quotes need their text.

Keep price, sale status, speaker, and storefront copy in `catalog.ts`. Do not duplicate those fields in manuscript JSON.

## Publishing workflow

### 1. Prepare

Create a manuscript from the editorially approved Persian text. Preserve chapter boundaries and use the reader's existing block types. Add illustrations only when they improve understanding; every image needs a caption or meaningful alt text and a traceable asset path.

### 2. Validate structure

The validator must check:

- Manuscript conforms to the versioned schema.
- `bookId` is unique and matches a book product.
- Chapter IDs and block IDs are unique within the manuscript.
- Chapter indexes are contiguous and in reading order.
- `totalSampleChapters` equals the actual number of sample chapters.
- At least one chapter exists.
- Every chapter has a valid title, subtitle, and non-empty content.
- Every block uses a supported type and has the fields required for that type.
- No unexpected block types or misspelled fields are silently accepted.

### 3. Validate assets and references

- Every local image and PDF path resolves to a real file under `public/`.
- Referenced assets use approved local paths; do not allow arbitrary filesystem paths.
- Warn about unusually large images/PDFs and duplicate asset references.
- Check that optional PDF links are present only when the asset exists.
- Keep source/rights notes for externally sourced text, quotations, and images in editorial metadata; do not expose private editorial notes in the public reader bundle.

### 4. Validate catalog and access configuration

- Every readable manuscript maps to exactly one `format: 'book'` product.
- Every book product intended to open in the reader has a manuscript.
- Free books are fully readable.
- Paid books have an explicit sample configuration and a clear price.
- Sample chapters are contiguous from the beginning unless a deliberate exception is documented.
- A product must not be marked paid while its full manuscript is publicly bundled.

### 5. Preview

Generate a local preview using the existing Vite application. Review each chapter in both scroll and paged modes, on desktop and mobile widths. Check Persian joining/RTL, images, page breaks, exercises, bookmarks, highlights, and search.

### 6. Publish

A release is eligible only when validation passes and the editorial review is approved. The release record should capture book ID, manuscript version, asset list, publication status, and date. The initial pipeline can remain Git-based: a reviewed commit is the release record.

## Validation implementation

The repository currently has `tsx` and a `lint` script, but no dedicated manuscript validator. Add a `validate:books` script and run it before `vite build`.

Recommended approach:

- Use JSON Schema as the portable contract.
- Use Ajv for runtime validation and TypeScript type narrowing.
- Add project-specific checks for cross-file rules that JSON Schema cannot express conveniently (catalog matching, duplicate IDs across files, asset existence, sample-count consistency).
- Keep one compiled Ajv instance and reuse its validators.

References:
- [Ajv TypeScript guide](https://ajv.js.org/guide/typescript.html)
- [Ajv getting started](https://ajv.js.org/guide/getting-started)

## Security boundary — before paid launch

The current front-end bundle includes the full manuscript data and the checkout/order state is local to the browser. A locked-chapter UI does not protect content that has already been downloaded by the browser.

Before accepting real payment for full digital books:

1. Move paid full manuscripts out of the public client bundle.
2. Verify payment server-side using the payment provider's signed callback/webhook.
3. Grant access server-side to a verified user/order.
4. Deliver paid chapter content through an authenticated endpoint or short-lived signed access mechanism.
5. Persist entitlements, reading progress, bookmarks, and highlights against the user's account.
6. Never unlock paid content based only on a client-side flag or localStorage value.

This is a separate security milestone. The first publishing pipeline can prepare and validate content, but it must not be represented as securing paid books.

## Milestones

### P0 — Baseline and guardrails
- Add a validator for the current TypeScript manuscripts.
- Check catalog/manuscript parity, IDs, chapter order, sample counts, block structure, and local assets.
- Add `npm run validate:books`.
- Run validation as part of the production build.
- No reader behavior changes.

### P1 — Canonical manuscript files
- Define and version the JSON schema.
- Migrate the free Financial Independence manuscript to a canonical JSON file.
- Add a small adapter that returns the existing `BookManuscript` shape.
- Compare old and new data and confirm the reader output is unchanged.
- Migrate remaining manuscripts incrementally.

### P2 — Editorial and preview workflow
- Add a book preview/checklist for chapter-by-chapter review.
- Add image-size and missing-asset reporting.
- Add a release manifest and explicit editorial approval state.

### P3 — Secure commercial publishing
- Introduce authenticated user identity and server-side order verification.
- Move paid manuscript delivery behind authorization.
- Sync library entitlements and reader annotations across devices.

## Definition of done for the first implementation

- Existing six books still open exactly as before.
- No change to reader pagination or visual behavior.
- A missing asset, duplicate ID, invalid block, bad chapter order, or incorrect sample count fails validation with a useful error.
- Production build cannot pass when publishing validation fails.
- The free book can be migrated to canonical content without duplicating its manuscript.
- Paid content is explicitly marked as not production-secure until P3 is implemented.
