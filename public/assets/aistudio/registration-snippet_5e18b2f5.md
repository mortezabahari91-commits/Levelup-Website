# Website Registration Snippet — creativity-and-problem-solving

## 1. Copy Package Files into the Website Repository

```text
website/src/content/books/creativity-and-problem-solving/manuscript.ts  ->  src/content/books/creativity-and-problem-solving/manuscript.ts
website/src/content/books/creativity-and-problem-solving/product.ts     ->  src/content/books/creativity-and-problem-solving/product.ts
website/public/assets/books/creativity-and-problem-solving/pdf/creativity-and-problem-solving.pdf  ->  public/assets/books/creativity-and-problem-solving/pdf/creativity-and-problem-solving.pdf
```

*(No body figure assets exist in this manuscript; `public/assets/books/creativity-and-problem-solving/figures/` is intentionally empty.)*

## 2. Register Manuscript in `src/data/books.ts`

Add import:

```ts
import { manuscript as creativityAndProblemSolvingManuscript } from '../content/books/creativity-and-problem-solving/manuscript';
```

Add property inside `BOOK_MANUSCRIPTS`:

```ts
'creativity-and-problem-solving': creativityAndProblemSolvingManuscript,
```

## 3. Register Product in `src/data/catalog.ts`

Add import:

```ts
import { product as creativityAndProblemSolvingProduct } from '../content/books/creativity-and-problem-solving/product';
```

Include in the `PRODUCTS` array:

```ts
creativityAndProblemSolvingProduct,
```

## 4. Verify Speaker ID

Confirm that `speakerId: 'brian-tracy'` matches the existing Brian Tracy speaker record in the website's speaker collection.
