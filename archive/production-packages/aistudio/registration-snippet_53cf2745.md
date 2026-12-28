# Website Registration Snippet — `financial-independence`

> **Before deploying:** Replace `"pending-speaker-id"` in `src/content/books/financial-independence/product.ts` (and `source/product.json`) with a valid `speakerId` from the website's speaker collection.

## 1. Copy files into the website repository

- `website/src/content/books/financial-independence/manuscript.ts` → `src/content/books/financial-independence/manuscript.ts`
- `website/src/content/books/financial-independence/product.ts` → `src/content/books/financial-independence/product.ts`

## 2. Register manuscript in `src/data/books.ts`

```ts
import { manuscript as financialIndependenceManuscript } from '../content/books/financial-independence/manuscript';
```

Inside `BOOK_MANUSCRIPTS`:

```ts
'financial-independence': financialIndependenceManuscript,
```

## 3. Register product in `src/data/catalog.ts`

```ts
import { product as financialIndependenceProduct } from '../content/books/financial-independence/product';
```

Inside the `PRODUCTS` array:

```ts
financialIndependenceProduct,
```
