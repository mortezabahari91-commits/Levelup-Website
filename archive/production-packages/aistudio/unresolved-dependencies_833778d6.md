# Unresolved Dependencies

1. **Speaker ID Check:** Confirm whether `speakerId: "brian-tracy"` already exists in the website speaker registry (no biography or portrait invented).
2. **Persian RTL PDF:** Generate `delivery/eat-that-frog.pdf` (and copy to `website/public/assets/books/eat-that-frog/pdf/eat-that-frog.pdf`) using an RTL-capable renderer with embedded Persian fonts, then visually inspect pages.
3. **Validator & Build:** Run `scripts/validate-book-package.mjs` and the website TypeScript build after integrating `source/manuscript.json` and `source/product.json`.
