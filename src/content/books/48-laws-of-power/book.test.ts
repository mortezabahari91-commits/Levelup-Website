import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { manuscript } from './manuscript';
import { product } from './product';
import {
  BOOK_SAMPLE_COUNTS,
  PUBLISHED_BOOK_IDS,
  READABLE_BOOK_IDS,
  isStagedBook,
  loadBookManuscript,
} from '../../../data/books';
import { PRODUCTS, PUBLISHED_PRODUCTS, PUBLISHED_SPEAKERS, SPEAKERS } from '../../../data/catalog';
import {
  DEFAULT_READER_PREFS,
  buildNoteBacklinkIndex,
  buildNoteIndex,
  formatChapterBadgeFa,
  paginateChapterBlocks,
  resolveReaderTheme,
  searchBookChapters,
} from '../../../utils/reader';
import { AnnotatedProseBlock } from '../../../components/reader/AnnotatedProseBlock';

const ALLOWED_BLOCK_TYPES = new Set([
  'heading',
  'paragraph',
  'quote',
  'exercise',
  'image',
  'summary',
  'bullets',
  'separator',
]);

const FORBIDDEN_RUNTIME_FIELDS = [
  'sourceStartOffset',
  'sliceKey',
  'sliceStartNumber',
  'continuesNext',
  'isContinuation',
];

test('48-laws-of-power manuscript conforms strictly to Level Up v2.0 schema and identifier rules', () => {
  assert.equal(manuscript.bookId, '48-laws-of-power');
  assert.equal(manuscript.schemaVersion, '2.0');
  assert.ok(manuscript.revision && manuscript.revision.length > 0);
  assert.equal(manuscript.chapters.length, 53);
  assert.equal(manuscript.totalSampleChapters, 53);
  assert.equal(manuscript.chapters.some((c) => c.id === 'chapter-001'), false);
  assert.equal(manuscript.totalSampleChapters, manuscript.chapters.filter((c) => c.isSample).length);
  assert.equal(manuscript.pdfUrl, '/assets/books/48-laws-of-power/pdf/48-laws-of-power.pdf');
  assert.equal(manuscript.notes?.length, 184);

  const chapterIds = new Set<string>();
  const blockIds = new Set<string>();
  const notesById = buildNoteIndex(manuscript.notes);
  assert.equal(notesById.size, 184);

  let totalNoteRefs = 0;
  let imageCount = 0;
  let separatorCount = 0;
  let quoteWithAttributionCount = 0;

  manuscript.chapters.forEach((chapter, idx) => {
    assert.equal(chapter.index, idx);
    assert.ok(!chapterIds.has(chapter.id), `Duplicate chapter id: ${chapter.id}`);
    chapterIds.add(chapter.id);
    assert.ok(chapter.blocks.length > 0, `Chapter ${chapter.id} has no blocks`);
    assert.ok(chapter.readingMinutes >= 1);

    for (const block of chapter.blocks) {
      assert.ok(!blockIds.has(block.id), `Duplicate block id: ${block.id}`);
      blockIds.add(block.id);
      assert.ok(ALLOWED_BLOCK_TYPES.has(block.type), `Unsupported block type: ${block.type}`);

      for (const forbidden of FORBIDDEN_RUNTIME_FIELDS) {
        assert.equal(
          forbidden in block,
          false,
          `Forbidden runtime field "${forbidden}" authored on block ${block.id}`
        );
      }

      if (block.type === 'heading') {
        assert.ok(block.level === 2 || block.level === 3 || block.level === 4);
      }
      if (block.type === 'separator') {
        assert.equal(block.textFa, '');
        separatorCount += 1;
      }
      if (block.type === 'image') {
        imageCount += 1;
      }
      if (block.type === 'quote' && block.attributionFa) {
        quoteWithAttributionCount += 1;
      }
      if (block.noteRefs) {
        for (const ref of block.noteRefs) {
          assert.ok(notesById.has(ref.noteId), `Dangling noteId ${ref.noteId} in block ${block.id}`);
          assert.ok(
            ref.offset >= 0 && ref.offset <= block.textFa.length,
            `Out-of-range noteRef offset ${ref.offset} (len ${block.textFa.length}) in ${block.id}`
          );
          totalNoteRefs += 1;
        }
      }
    }
  });

  assert.equal(totalNoteRefs, 184);
  assert.equal(imageCount, 0, 'Watermarked third-party scan images must be omitted from public reader');
  assert.equal(separatorCount, 434);
  assert.ok(quoteWithAttributionCount >= 50);

  const backlinks = buildNoteBacklinkIndex(manuscript.chapters);
  assert.equal(backlinks.size, 184, 'Every one of the 184 endnotes must have an inline backlink');
});

test('48-laws-of-power passes Persian editorial checks and preserves Stage B verified corrections', () => {
  const serialized = JSON.stringify(manuscript);
  assert.equal(/\u064a|\u0643|\u0649/.test(serialized), false, 'Zero Arabic yeh/kaf/alef maksura leaks');
  assert.equal(/ »/.test(serialized), false, 'Zero spaces before closing guillemet');
  assert.equal(/ [،؛؟!]/.test(serialized), false, 'Zero spaces before Persian punctuation');
  assert.equal(/\*\*\*/.test(serialized), false, 'Zero raw *** separators remaining in prose');
  assert.equal(/!\[[^\]]*\]\(images\//.test(serialized), false, 'Zero raw Markdown image syntax');

  // Verify Chinese proper name was not wrongly mutated into ZWNJ
  assert.ok(serialized.includes('می تزو هسیا'));

  // Verify Stage B targeted v2 corrections are preserved faithfully
  assert.ok(serialized.includes('بیسمارک به‌عنوان مرد دست راست'));
  assert.ok(serialized.includes('پیروزی بر چِن از پای درآمده را کسب کرد'));
  assert.ok(serialized.includes('اما دربار و درباریان هنوز وجود دارند'));

  // Verify chapter badges for front matter, laws, and endnotes
  assert.equal(formatChapterBadgeFa(manuscript.chapters[0]), 'سپاس‌گزاری');
  assert.equal(formatChapterBadgeFa(manuscript.chapters[3]), 'مقدمه');
  assert.equal(formatChapterBadgeFa(manuscript.chapters[4]), 'قانون ۱');
  assert.equal(formatChapterBadgeFa(manuscript.chapters[51]), 'قانون ۴۸');
  assert.equal(formatChapterBadgeFa(manuscript.chapters[52]), 'پی‌نوشت‌ها');
});

test('48-laws-of-power is properly published under Robert Greene with public PDF and clean public assets', async () => {
  assert.equal(product.id, '48-laws-of-power');
  assert.equal(product.speakerId, 'robert-greene');
  assert.equal(product.priceToman, 0);
  assert.equal(product.format, 'book');
  assert.equal(product.publicationStatus ?? 'published', 'published');

  assert.ok(PUBLISHED_SPEAKERS.some((s) => s.id === 'robert-greene'));
  assert.ok(SPEAKERS.some((s) => s.id === 'robert-greene'));
  assert.ok(PUBLISHED_PRODUCTS.some((p) => p.id === '48-laws-of-power'));
  assert.ok(PRODUCTS.some((p) => p.id === '48-laws-of-power'));
  assert.ok(PUBLISHED_BOOK_IDS.has('48-laws-of-power'));
  assert.ok(READABLE_BOOK_IDS.has('48-laws-of-power'));
  assert.equal(isStagedBook('48-laws-of-power'), false);
  assert.equal(BOOK_SAMPLE_COUNTS['48-laws-of-power'], 53);

  const loaded = await loadBookManuscript('48-laws-of-power');
  assert.equal(loaded, manuscript);
  assert.equal(loaded.pdfUrl, '/assets/books/48-laws-of-power/pdf/48-laws-of-power.pdf');

  const publicPdf = 'public/assets/books/48-laws-of-power/pdf/48-laws-of-power.pdf';
  assert.ok(fs.existsSync(publicPdf), 'Published PDF must exist under public/assets/books/48-laws-of-power/pdf/');
  assert.equal(fs.readFileSync(publicPdf).subarray(0, 5).toString('ascii'), '%PDF-');
  assert.ok(fs.statSync(publicPdf).size < 25 * 1024 * 1024, 'PDF must remain under 25 MiB limit');
  assert.equal(fs.existsSync('staging/books/48-laws-of-power'), false, 'Staged folder should be cleaned up after publish');
  assert.equal(fs.existsSync('public/assets/books/48-laws-of-power/figures'), false, 'Watermarked figures must not be published');
});

test('48-laws-of-power supports full-book Persian/Latin search, desktop+mobile pagination, and SSR block rendering', () => {
  const machiavelliHits = searchBookChapters(manuscript.chapters, 'ماکیاولی', true);
  assert.ok(machiavelliHits.length >= 10);

  const latinHits = searchBookChapters(manuscript.chapters, 'Niccolo Machiavelli', true);
  assert.ok(latinHits.length >= 1);
  assert.equal(latinHits[0].chapterId, 'chapter-054');

  const rommelHits = searchBookChapters(manuscript.chapters, 'رومل', true);
  assert.ok(rommelHits.some((h) => h.chapterId === 'chapter-053'));

  const sampleChapterIndices = [0, 4, 27, 51, 52];
  for (const chIdx of sampleChapterIndices) {
    const ch = manuscript.chapters[chIdx];
    const desktopPages = paginateChapterBlocks(ch.blocks, {
      viewportWidth: 1440,
      viewportHeight: 900,
      fontSizePx: 18,
      lineHeight: 1.85,
      measurePx: 680,
    });
    const mobilePages = paginateChapterBlocks(ch.blocks, {
      viewportWidth: 390,
      viewportHeight: 844,
      fontSizePx: 17,
      lineHeight: 1.85,
      measurePx: 350,
    });
    assert.ok(desktopPages.length >= 1, `Desktop pagination empty for ${ch.id}`);
    assert.ok(mobilePages.length >= desktopPages.length, `Mobile pagination check failed for ${ch.id}`);
  }

  const endnotesPages = paginateChapterBlocks(manuscript.chapters[52].blocks, {
    viewportWidth: 1440,
    viewportHeight: 900,
    fontSizePx: 18,
    lineHeight: 1.85,
    measurePx: 680,
  });
  assert.ok(endnotesPages.length > 1, '184 endnotes should paginate across multiple pages');
  assert.equal(endnotesPages[0].blocks[0].sliceStartNumber ?? endnotesPages[0].blocks[0].startNumber, 1);
  const secondPageStart = endnotesPages[1].blocks[0].sliceStartNumber;
  assert.ok(typeof secondPageStart === 'number' && secondPageStart > 1);

  const theme = resolveReaderTheme(DEFAULT_READER_PREFS);
  const notesById = buildNoteIndex(manuscript.notes);
  const sampleBlocks = [
    manuscript.chapters[3].blocks.find((b) => b.type === 'separator')!,
    manuscript.chapters[3].blocks.find((b) => b.type === 'quote' && Boolean(b.attributionFa))!,
    manuscript.chapters[4].blocks.find((b) => b.noteRefs && b.noteRefs.length > 0)!,
    manuscript.chapters[52].blocks[0],
  ];

  for (const block of sampleBlocks) {
    assert.ok(block, 'Expected representative v2.0 block');
    const html = renderToStaticMarkup(
      React.createElement(AnnotatedProseBlock, {
        block,
        highlights: [],
        theme,
        notesById,
        onClickHighlight: () => {},
        onQuickAnnotateBlock: () => {},
      })
    );
    assert.ok(html.length > 0);
    if (block.type === 'separator') assert.ok(html.includes('role="separator"'));
    if (block.type === 'quote') assert.ok(html.includes('<figcaption'));
    if (block.noteRefs) assert.ok(html.includes('data-note-ref='));
    if (block.type === 'bullets') assert.ok(html.includes('<ol'));
  }
});
