# Unresolved Items & Pre-Deploy Checklist — خلاقیت و حل مسئله

1. **Speaker ID Verification:** `product.json` uses `speakerId: "brian-tracy"`. Confirm this exact ID exists in the website's speaker collection before deploying.
2. **Website Node.js Validator:** `scripts/validate-book-package.mjs` was not executed because this runtime does not have access to the website repository or Node.js script. Run it locally after unpacking the ZIP.
3. **Human Visual PDF Inspection:** The PDF was generated programmatically via WeasyPrint with embedded `Noto Naskh Arabic` and `Noto Sans Arabic` fonts, but pages were not visually inspected by a human reviewer in this runtime. Do a quick visual check of RTL shaping, margins, and page breaks before marking print-ready.
4. **Source Rights Confirmation:** The uploaded PDF carried a third-party publisher notice on page 4; user directed attribution to `Levelup.farsi`. Confirm rights/licensing clearance internally before public launch.
