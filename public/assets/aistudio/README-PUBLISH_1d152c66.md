# Level Up | Farsi — Publishing Package: خلاقیت و حل مسئله

- **Book ID:** `creativity-and-problem-solving`
- **Author:** برایان تریسی (Brian Tracy)
- **Translation / Edition:** Levelup.farsi (Level Up | Farsi)
- **Access Model:** Free (`priceToman: 0`, all 23 chapters public, public PDF included)

## Quick Install Guide
1. Copy `website/src/content/books/creativity-and-problem-solving/manuscript.ts` and `product.ts` into `src/content/books/creativity-and-problem-solving/`.
2. Copy `website/public/assets/books/creativity-and-problem-solving/pdf/creativity-and-problem-solving.pdf` into `public/assets/books/creativity-and-problem-solving/pdf/`.
3. Apply the imports and registrations listed in `website/registration-snippet.md` to `src/data/books.ts` and `src/data/catalog.ts`.
4. Run `scripts/validate-book-package.mjs` locally and perform a quick visual check on `delivery/creativity-and-problem-solving.pdf`.
5. Check `editorial/unresolved-items.md` (notably confirming `speakerId: "brian-tracy"`).
