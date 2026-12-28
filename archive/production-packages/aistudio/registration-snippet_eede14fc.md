# Website Registration Snippet — `tracy-12-step-goal-setting`

> **Action required before deploying:** Open `website/src/content/books/tracy-12-step-goal-setting/product.ts` (and `source/product.json`) and replace `"REPLACE_WITH_EXISTING_BRIAN_TRACY_SPEAKER_ID"` with Brian Tracy's actual `speakerId` from `src/data/speakers.ts`.

## 1. Copy files into the website repository

- `website/src/content/books/tracy-12-step-goal-setting/manuscript.ts` → `src/content/books/tracy-12-step-goal-setting/manuscript.ts`
- `website/src/content/books/tracy-12-step-goal-setting/product.ts` → `src/content/books/tracy-12-step-goal-setting/product.ts`
- `website/public/assets/books/tracy-12-step-goal-setting/pdf/tracy-12-step-goal-setting.pdf` → `public/assets/books/tracy-12-step-goal-setting/pdf/tracy-12-step-goal-setting.pdf` *(public free PDF — visually inspect pages first)*

## 2. Register manuscript in `src/data/books.ts`

```ts
import { manuscript as tracy12StepGoalSettingManuscript } from '../content/books/tracy-12-step-goal-setting/manuscript';
```

Add inside `BOOK_MANUSCRIPTS`:

```ts
'tracy-12-step-goal-setting': tracy12StepGoalSettingManuscript,
```

## 3. Register product in `src/data/catalog.ts`

```ts
import { product as tracy12StepGoalSettingProduct } from '../content/books/tracy-12-step-goal-setting/product';
```

Include inside the `PRODUCTS` array:

```ts
tracy12StepGoalSettingProduct,
```
