import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { manuscript } from './manuscript';
import { product } from './product';
import {
  IS_STAGING_BOOKS_ENABLED,
  PUBLISHED_BOOK_IDS,
  READABLE_BOOK_IDS,
  STAGED_BOOK_IDS,
  isStagedBook,
  loadBookManuscript,
} from '../../../data/books';
import {
  PRODUCTS,
  PUBLISHED_PRODUCTS,
  PUBLISHED_SPEAKERS,
  SPEAKERS,
} from '../../../data/catalog';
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
import { ReaderStudyDrawer } from '../../../components/reader/ReaderStudyDrawer';
import { ReaderAnnotationOverlays } from '../../../components/reader/ReaderAnnotationOverlays';
import { Book3DArtwork } from '../../../components/Book3DArtwork';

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

test('richest-man-in-babylon manuscript conforms strictly to Level Up v2.0 schema and integrity rules', () => {
  assert.equal(manuscript.bookId, 'richest-man-in-babylon');
  assert.equal(manuscript.schemaVersion, '2.0');
  assert.equal(manuscript.revision, 'richest-man-in-babylon-r2-stagec1');
  assert.equal(manuscript.chapters.length, 14);
  assert.equal(manuscript.totalSampleChapters, 6);
  assert.equal(manuscript.totalSampleChapters, manuscript.chapters.filter((c) => c.isSample).length);
  assert.equal(manuscript.pdfUrl, undefined, 'No production PDF was supplied for staging r2');
  assert.equal(manuscript.notes?.length, 2);

  // Sample chapters must be contiguous starting at index 0 (front matter + first 2 story chapters)
  manuscript.chapters.forEach((ch, idx) => {
    assert.equal(ch.index, idx);
    assert.equal(ch.isSample, idx <= 5, `Unexpected isSample on chapter ${ch.id}`);
  });

  const chapterIds = new Set<string>();
  const blockIds = new Set<string>();
  const notesById = buildNoteIndex(manuscript.notes);
  assert.equal(notesById.size, 2);

  let totalNoteRefs = 0;
  for (const ch of manuscript.chapters) {
    assert.ok(!chapterIds.has(ch.id), `Duplicate chapter id: ${ch.id}`);
    chapterIds.add(ch.id);
    assert.ok(ch.blocks.length > 0);
    assert.ok(ch.readingMinutes >= 1);

    for (const blk of ch.blocks) {
      assert.ok(!blockIds.has(blk.id), `Duplicate block id: ${blk.id}`);
      blockIds.add(blk.id);
      assert.ok(ALLOWED_BLOCK_TYPES.has(blk.type), `Unsupported block type: ${blk.type}`);
      for (const forbidden of FORBIDDEN_RUNTIME_FIELDS) {
        assert.equal(forbidden in blk, false, `Forbidden field ${forbidden} on ${blk.id}`);
      }
      if (blk.type === 'separator') assert.equal(blk.textFa, '');
      if (blk.noteRefs) {
        for (const ref of blk.noteRefs) {
          assert.ok(notesById.has(ref.noteId), `Dangling noteId ${ref.noteId} in ${blk.id}`);
          assert.ok(ref.offset >= 0 && ref.offset <= blk.textFa.length);
          totalNoteRefs += 1;
        }
      }
    }
  }
  assert.equal(totalNoteRefs, 2);

  const backlinks = buildNoteBacklinkIndex(manuscript.chapters);
  assert.equal(backlinks.size, 2);
  assert.deepEqual(backlinks.get('en-1'), { chapterId: 'ch-13', blockId: 'ch-13-b045' });
  assert.deepEqual(backlinks.get('en-2'), { chapterId: 'ch-13', blockId: 'ch-13-b077' });

  // Merged Babylonian proverb quote in ch-07
  const ch07First = manuscript.chapters[7].blocks[0];
  assert.equal(ch07First.id, 'ch-07-b001');
  assert.equal(ch07First.type, 'quote');
  assert.equal(ch07First.attributionFa, 'ضرب المثل بابلی');
  assert.ok(ch07First.textFa.includes('مروارید شناکنان'));
  assert.equal(manuscript.chapters[7].blocks.some((b) => b.id === 'ch-07-b002'), false);

  // Trailing standalone separator trimmed from ch-13
  const ch13Last = manuscript.chapters[13].blocks.at(-1);
  assert.notEqual(ch13Last?.type, 'separator');
  assert.equal(ch13Last?.textFa, 'پایان');
});

test('richest-man-in-babylon passes Persian typography checks and chapter badge mapping', () => {
  const serialized = JSON.stringify(manuscript);
  assert.equal(/\u064a|\u0643|\u0649/.test(serialized), false, 'Zero Arabic yeh/kaf/alef maksura');
  assert.equal(/ [،؛؟!]/.test(serialized), false, 'Zero space before Persian punctuation');
  assert.equal(/ :/.test(serialized), false, 'Zero space before colon');
  assert.equal(/  +/.test(serialized), false, 'Zero accidental double spaces');
  assert.ok(serialized.includes('آلفرد.اچ.شروزبری'), 'Initial abbreviation must remain intact');

  // Verify explicit non-empty badges
  assert.equal(formatChapterBadgeFa(manuscript.chapters[0]), 'آغاز کتاب');
  assert.equal(formatChapterBadgeFa(manuscript.chapters[1]), 'دربارهٔ نویسنده');
  assert.equal(formatChapterBadgeFa(manuscript.chapters[2]), 'پیش‌گفتار');
  assert.equal(formatChapterBadgeFa(manuscript.chapters[3]), 'پیش‌زمینهٔ تاریخی');
  assert.equal(formatChapterBadgeFa(manuscript.chapters[4]), 'فصل ۱');
  assert.equal(formatChapterBadgeFa(manuscript.chapters[13]), 'فصل ۱۰');
});

test('richest-man-in-babylon and George S. Clason are strictly isolated to staging', async () => {
  assert.equal(product.id, 'richest-man-in-babylon');
  assert.equal(product.speakerId, 'george-samuel-clason');
  assert.equal(product.publicationStatus, 'staging');
  assert.equal(PUBLISHED_BOOK_IDS.has('richest-man-in-babylon'), false);
  assert.equal(PUBLISHED_PRODUCTS.some((p) => p.id === 'richest-man-in-babylon'), false);
  assert.equal(PUBLISHED_SPEAKERS.some((s) => s.id === 'george-samuel-clason'), false);
  assert.equal(fs.existsSync('public/assets/books/richest-man-in-babylon'), false);

  if (!IS_STAGING_BOOKS_ENABLED) {
    assert.equal(STAGED_BOOK_IDS.has('richest-man-in-babylon'), false);
    assert.equal(READABLE_BOOK_IDS.has('richest-man-in-babylon'), false);
    assert.equal(isStagedBook('richest-man-in-babylon'), false);
    assert.equal(PRODUCTS.some((p) => p.id === 'richest-man-in-babylon'), false);
    assert.equal(SPEAKERS.some((s) => s.id === 'george-samuel-clason'), false);
    await assert.rejects(() => loadBookManuscript('richest-man-in-babylon'));
  } else {
    assert.ok(STAGED_BOOK_IDS.has('richest-man-in-babylon'));
    assert.ok(READABLE_BOOK_IDS.has('richest-man-in-babylon'));
    assert.equal(isStagedBook('richest-man-in-babylon'), true);

    const stagedProd = PRODUCTS.find((p) => p.id === 'richest-man-in-babylon');
    assert.ok(stagedProd);
    assert.equal(stagedProd.coverImageUrl, '/__staging/books/richest-man-in-babylon/cover.jpg');

    const stagedSp = SPEAKERS.find((s) => s.id === 'george-samuel-clason');
    assert.ok(stagedSp);
    assert.equal(
      stagedSp.portraitUrl,
      '/__staging/books/richest-man-in-babylon/george-samuel-clason.jpg'
    );

    assert.ok(fs.existsSync('staging/books/richest-man-in-babylon/cover.jpg'));
    assert.ok(fs.existsSync('staging/books/richest-man-in-babylon/george-samuel-clason.jpg'));

    const loaded = await loadBookManuscript('richest-man-in-babylon');
    assert.equal(loaded.bookId, 'richest-man-in-babylon');
  }
});

test('richest-man-in-babylon supports search gating, desktop+mobile pagination, and SSR endnote rendering', () => {
  // Sample vs locked search gating
  const lockedHits = searchBookChapters(manuscript.chapters, 'مروارید شناکنان', false);
  assert.equal(lockedHits.length, 0, 'Locked ch-07 must not leak in locked search');
  const unlockedHits = searchBookChapters(manuscript.chapters, 'مروارید شناکنان', true);
  assert.equal(unlockedHits.length, 1);
  assert.equal(unlockedHits[0].chapterId, 'ch-07');

  const babylonSampleHits = searchBookChapters(manuscript.chapters, 'آرکاد', false);
  assert.ok(babylonSampleHits.length >= 1, 'Expected sample hits for آرکاد in sample chapters');
  const ch04Hit = babylonSampleHits.find((h) => h.chapterId === 'ch-04');
  assert.ok(ch04Hit, 'Expected آرکاد hit in ch-04');
  assert.equal(ch04Hit.chapterBadgeFa, 'فصل ۱');

  // Pagination across front matter, story chapters, and ch-13 with endnotes
  for (const idx of [0, 4, 5, 7, 12, 13]) {
    const ch = manuscript.chapters[idx];
    const dPages = paginateChapterBlocks(ch.blocks, {
      viewportWidth: 1440,
      viewportHeight: 900,
      fontSizePx: 18,
      lineHeight: 1.85,
      measurePx: 680,
    });
    const mPages = paginateChapterBlocks(ch.blocks, {
      viewportWidth: 390,
      viewportHeight: 844,
      stageWidth: 390,
      stageHeight: 712,
      fontSizePx: 18,
      lineHeight: 1.85,
      measurePx: 350,
    });
    assert.ok(dPages.length >= 1);
    assert.ok(mPages.length >= dPages.length);
  }

  // SSR checks for merged quote, endnote markers, Study Drawer, and endnote popover
  const theme = resolveReaderTheme(DEFAULT_READER_PREFS);
  const notesById = buildNoteIndex(manuscript.notes);
  const noop = () => {};

  const quoteHtml = renderToStaticMarkup(
    React.createElement(AnnotatedProseBlock, {
      block: manuscript.chapters[7].blocks[0],
      highlights: [],
      theme,
      notesById,
      onClickHighlight: noop,
      onQuickAnnotateBlock: noop,
    })
  );
  assert.ok(quoteHtml.includes('<figcaption'));
  assert.ok(quoteHtml.includes('ضرب المثل بابلی'));

  const refBlock = manuscript.chapters[13].blocks.find((b) => b.id === 'ch-13-b045')!;
  const refHtml = renderToStaticMarkup(
    React.createElement(AnnotatedProseBlock, {
      block: refBlock,
      highlights: [],
      theme,
      notesById,
      onClickHighlight: noop,
      onQuickAnnotateBlock: noop,
    })
  );
  assert.ok(refHtml.includes('data-note-ref="en-1"'));

  const drawerHtml = renderToStaticMarkup(
    React.createElement(ReaderStudyDrawer, {
      open: true,
      initialTab: 'endnotes',
      bookTitleFa: product.titleFa,
      chapters: manuscript.chapters,
      activeChapterId: 'ch-13',
      unlocked: true,
      bookmarks: [],
      highlights: [],
      bookNotes: manuscript.notes,
      noteBacklinks: buildNoteBacklinkIndex(manuscript.chapters),
      theme,
      searchQuery: '',
      onChangeSearchQuery: noop,
      onSelectChapter: noop,
      onJumpToPassage: noop,
      onRemoveBookmark: noop,
      onUpdateHighlightNote: noop,
      onRemoveHighlight: noop,
      onClose: noop,
    })
  );
  assert.ok(drawerHtml.includes('پانوشت (۲)'));
  assert.ok(drawerHtml.includes('باغهای معلقش'));

  const popoverHtml = renderToStaticMarkup(
    React.createElement(ReaderAnnotationOverlays, {
      theme,
      pendingAnnotation: null,
      pendingColor: 'gold',
      pendingNote: '',
      activeHighlight: null,
      activeHighlightNoteDraft: '',
      activeNotePopover: {
        noteId: 'en-1',
        originChapterId: 'ch-13',
        originBlockId: 'ch-13-b045',
        originPageIndex: 0,
        originScrollRatio: 0,
      },
      notesById,
      noteReturnOrigin: null,
      activeChapterId: 'ch-13',
      studyDrawerOpen: false,
      readerToast: null,
      onChangePendingColor: noop,
      onChangePendingNote: noop,
      onSavePendingAnnotation: noop,
      onClosePendingAnnotation: noop,
      onUpdateActiveHighlightColor: noop,
      onChangeActiveHighlightNoteDraft: noop,
      onSaveActiveHighlightNote: noop,
      onDeleteActiveHighlight: noop,
      onCloseActiveHighlight: noop,
      onOpenFullEndnote: noop,
      onCloseNotePopover: noop,
      onReturnToNoteOrigin: noop,
    })
  );
  assert.ok(popoverHtml.includes('پی‌نوشت'));

  // Catalog-driven rotatable 3D cover renders Babylon's coverTheme without bookId hardcoding
  const coverHtml = renderToStaticMarkup(
    React.createElement(Book3DArtwork, { product })
  );
  assert.ok(coverHtml.includes('ثروتمندترین مرد بابل'));
  assert.ok(coverHtml.includes('درس‌هایی دربارهٔ مدیریت پول و ساختن ثروت'));
  assert.ok(coverHtml.includes('#5c3314'));
});
