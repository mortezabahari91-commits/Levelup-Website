# PDF Production Status — Pending

`delivery/business-leadership.pdf` has **not** been generated inside this package yet.

## Why
- This runtime's PDF-creation rule reserves PDF rendering to external/dedicated HTML/RTL tools and prohibits labeling an unverified Python-built PDF as print-ready.
- Per the Level Up Book Studio specification, the final PDF must preserve the **exact** approved text in `source/manuscript.json`, render true Persian RTL glyph shaping with embedded fonts (e.g., Vazirmatn / IRANSans / Samim), and pass page-by-page visual inspection before release.

## Persian PDF Quality Checklist (must complete before setting `pdfUrl`)

- [ ] The approved web manuscript (`source/manuscript.json`) and PDF contain identical final text.
- [ ] Persian shaping and joined letterforms render correctly.
- [ ] RTL paragraph direction and punctuation placement are correct.
- [ ] Persian and Latin text coexist correctly (names, `ABCDE`, abbreviations).
- [ ] Font files are embedded reliably.
- [ ] No missing glyphs, tofu boxes, or fallback-font surprises.
- [ ] No clipped lines, orphaned headings, awkward widows, or overflow.
- [ ] Chapter starts and hierarchy are consistent (مقدمه + ۲۱ فصل).
- [ ] Page numbers, margins, and running elements are consistent.
- [ ] Cover/branding uses approved Level Up | Farsi artwork (no unapproved ModireSabz branding).
- [ ] Every page has been visually inspected at readable zoom.
- [ ] PDF metadata/title is set (`رهبری کسب و کار — برایان تریسی | Levelup.farsi`).
