# Website Registration Snippet — `business-leadership`

Copy the generated modules into the Level Up website repository:

```text
website/src/content/books/business-leadership/manuscript.ts  ->  src/content/books/business-leadership/manuscript.ts
website/src/content/books/business-leadership/product.ts     ->  src/content/books/business-leadership/product.ts
```

## 1. Register manuscript in `src/data/books.ts`

Add the import:

```ts
import { manuscript as businessLeadershipManuscript } from '../content/books/business-leadership/manuscript';
```

Add the entry inside `BOOK_MANUSCRIPTS`:

```ts
'business-leadership': businessLeadershipManuscript,
```

## 2. Register product in `src/data/catalog.ts`

Add the import:

```ts
import { product as businessLeadershipProduct } from '../content/books/business-leadership/product';
```

Add the entry inside the `PRODUCTS` array:

```ts
businessLeadershipProduct,
```

## 3. Optional post-PDF step (do NOT enable until PDF exists & passes visual RTL QA)

Once `business-leadership.pdf` is generated from `source/manuscript.json` with verified Persian RTL shaping and embedded fonts:

1. Save master copy to `delivery/business-leadership.pdf`.
2. Copy public free copy to `public/assets/books/business-leadership/pdf/business-leadership.pdf`.
3. Add `"pdfUrl": "/assets/books/business-leadership/pdf/business-leadership.pdf"` to `source/manuscript.json` and regenerate `src/content/books/business-leadership/manuscript.ts`.

## Assets Checklist

- Inline figures referenced in manuscript: **none** (0 `image` blocks).
- Public PDF URL currently omitted from `manuscript.json` to avoid a broken download link prior to PDF production.
