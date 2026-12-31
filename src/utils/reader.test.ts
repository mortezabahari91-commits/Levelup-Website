import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ChapterPaginationCache,
  buildPaginationCacheKey,
  extractReadingAnchorFromPage,
  paginateChapterBlocks,
  resolveAnchorPageIndex,
  sanitizeReaderAnnotations,
  sanitizeReaderProgress,
  type BookChapter,
  type BookContentBlock,
  type PaginateOptions,
} from './reader';
import { READABLE_BOOK_IDS } from '../data/books';

function createSyntheticChapter(chapterNum: number, blockCount = 60): BookChapter {
  const blocks: BookContentBlock[] = [];
  for (let i = 0; i < blockCount; i++) {
    if (i % 15 === 0) {
      blocks.push({
        id: `syn-ch-${chapterNum}-h-${i}`,
        type: 'heading',
        textFa: `زیرعنوان شماره ${i + 1} در فصل ${chapterNum}`,
      });
    } else {
      blocks.push({
        id: `syn-ch-${chapterNum}-p-${i}`,
        type: 'paragraph',
        textFa:
          `پاراگراف شماره ${i + 1} از فصل ${chapterNum} دربارهٔ نظم شخصی، تصمیم‌گیری شفاف، مدیریت زمان و ساخت عادت‌های پایدار در زندگی روزمره است. ` +
          'وقتی گام‌های کوچک اما پیوسته برمی‌داری، در بلندمدت نتیجه‌ای می‌سازی که با هیچ جهش کوتاه‌مدتی قابل جایگزینی نیست.',
      });
    }
  }
  return {
    id: `syn-ch-${chapterNum}`,
    index: chapterNum,
    titleFa: `فصل ${chapterNum}`,
    subtitleFa: 'زیرعنوان آزمایشی',
    readingMinutes: 12,
    isSample: true,
    blocks,
  };
}

const BASE_OPTS: PaginateOptions = {
  viewportWidth: 390,
  viewportHeight: 844,
  stageWidth: 390,
  stageHeight: 712,
  fontSizePx: 18,
  lineHeight: 1.85,
  measurePx: 680,
  fontCss: "'Vazirmatn', sans-serif",
};

test('ChapterPaginationCache paginates only requested active chapter and serves repeated lookups from cache', () => {
  const chapters = Array.from({ length: 54 }, (_, idx) => createSyntheticChapter(idx + 1, 60));
  const cache = new ChapterPaginationCache(32);

  let paginatorCalls = 0;
  const countingPaginator = (blocks: BookContentBlock[], opts: PaginateOptions) => {
    paginatorCalls += 1;
    return paginateChapterBlocks(blocks, opts);
  };

  // Opening chapter 1 in paged mode paginates ONLY chapter 1 (not all 54 chapters)
  const ch1PagesA = cache.getOrPaginate(chapters[0], BASE_OPTS, 0, countingPaginator);
  assert.equal(paginatorCalls, 1);
  assert.ok(ch1PagesA.length > 5);

  // Non-layout changes (theme, brightness, bookmarks, highlights) hit identical cache key -> 0 extra calls
  const ch1PagesB = cache.getOrPaginate(chapters[0], { ...BASE_OPTS }, 0, countingPaginator);
  assert.equal(ch1PagesB, ch1PagesA);
  assert.equal(paginatorCalls, 1);
  assert.equal(cache.getStats().hits, 1);
  assert.equal(cache.getStats().misses, 1);

  // Layout change (font size) triggers cache miss and repaginates active chapter only
  const ch1LargerFont = cache.getOrPaginate(
    chapters[0],
    { ...BASE_OPTS, fontSizePx: 22 },
    0,
    countingPaginator
  );
  assert.equal(paginatorCalls, 2);
  assert.ok(ch1LargerFont.length > ch1PagesA.length);
});

test('ChapterPaginationCache enforces bounded LRU capacity', () => {
  const cache = new ChapterPaginationCache(3);
  const chapters = Array.from({ length: 5 }, (_, i) => createSyntheticChapter(i + 1, 8));

  for (const ch of chapters) {
    cache.getOrPaginate(ch, BASE_OPTS, 0);
  }
  assert.equal(cache.getStats().size, 3);
  assert.equal(cache.getStats().misses, 5);

  // Chapter 5 is still hot in LRU cache -> hit
  cache.getOrPaginate(chapters[4], BASE_OPTS, 0);
  assert.equal(cache.getStats().hits, 1);

  // Chapter 1 was evicted -> miss
  cache.getOrPaginate(chapters[0], BASE_OPTS, 0);
  assert.equal(cache.getStats().misses, 6);
});

test('buildPaginationCacheKey changes only when layout-relevant inputs change', () => {
  const ch = createSyntheticChapter(1, 10);
  const k1 = buildPaginationCacheKey(ch, BASE_OPTS, 0);
  const k2 = buildPaginationCacheKey(ch, { ...BASE_OPTS }, 0);
  const kFont = buildPaginationCacheKey(ch, { ...BASE_OPTS, fontSizePx: 20 }, 0);
  const kFontsReady = buildPaginationCacheKey(ch, BASE_OPTS, 1);

  assert.equal(k1, k2);
  assert.notEqual(k1, kFont);
  assert.notEqual(k1, kFontsReady);
});

test('resolveAnchorPageIndex preserves reader position across font-size and viewport changes', () => {
  const chapter = createSyntheticChapter(1, 60);
  const initialPages = paginateChapterBlocks(chapter.blocks, BASE_OPTS);
  assert.ok(initialPages.length >= 10);

  // Reader is halfway through the chapter
  const midPageIdx = Math.floor(initialPages.length / 2);
  const anchor = extractReadingAnchorFromPage(chapter.id, initialPages, midPageIdx);
  assert.ok(anchor !== null);
  const anchorBlockId = anchor.blockId;

  // Increase font size from 18px -> 24px (more pages, anchor block shifts to a later page)
  const largerPages = paginateChapterBlocks(chapter.blocks, { ...BASE_OPTS, fontSizePx: 24 });
  assert.ok(largerPages.length > initialPages.length);
  const resolvedLargerIdx = resolveAnchorPageIndex(largerPages, anchor);
  assert.ok(
    largerPages[resolvedLargerIdx].blocks.some((b) => b.id === anchorBlockId),
    'Resolved page after font-size increase must contain the anchor block'
  );

  // Resize to desktop viewport (fewer pages, anchor block shifts to an earlier page)
  const desktopPages = paginateChapterBlocks(chapter.blocks, {
    ...BASE_OPTS,
    viewportWidth: 1440,
    viewportHeight: 900,
    stageWidth: 1440,
    stageHeight: 776,
    fontSizePx: 18,
  });
  assert.ok(desktopPages.length < initialPages.length);
  const resolvedDesktopIdx = resolveAnchorPageIndex(desktopPages, anchor);
  assert.ok(
    desktopPages[resolvedDesktopIdx].blocks.some((b) => b.id === anchorBlockId),
    'Resolved page after viewport resize must contain the anchor block'
  );
});

test('sanitizeReaderProgress and sanitizeReaderAnnotations preserve stored user data for all published books', () => {
  const storedProgress = {
    'eat-that-frog': {
      bookId: 'eat-that-frog',
      chapterId: 'etf-ch-05',
      scrollRatio: 0.42,
      pageIndex: 2,
      percentComplete: 25,
      lastReadAt: '2026-01-01T10:00:00.000Z',
    },
    'goggins-book-1': {
      bookId: 'goggins-book-1',
      chapterId: 'goggins-ch-2',
      scrollRatio: 0.75,
      pageIndex: 1,
      percentComplete: 35,
      lastReadAt: '2026-01-02T10:00:00.000Z',
    },
    'deleted-unknown-book': {
      bookId: 'deleted-unknown-book',
      chapterId: 'ch-1',
      scrollRatio: 0.5,
      pageIndex: 0,
      percentComplete: 50,
      lastReadAt: '2026-01-02T10:00:00.000Z',
    },
  };

  const sanitizedProgress = sanitizeReaderProgress(storedProgress, READABLE_BOOK_IDS);
  assert.equal(sanitizedProgress['eat-that-frog']?.chapterId, 'etf-ch-05');
  assert.equal(sanitizedProgress['goggins-book-1']?.chapterId, 'goggins-ch-2');
  assert.equal(sanitizedProgress['deleted-unknown-book'], undefined);

  const storedAnnotations = {
    bookmarks: [
      {
        id: 'bm-1',
        bookId: 'business-leadership',
        chapterId: 'bl-ch-03',
        blockId: 'bl-b-10',
        excerptFa: 'نقل‌قول نمونه',
        labelFa: 'فصل سوم',
        createdAt: '2026-01-01T10:00:00.000Z',
      },
    ],
    highlights: [
      {
        id: 'hl-1',
        bookId: 'bruce-book-1',
        chapterId: 'bruce-ch-1',
        blockId: 'b1-p1',
        startOffset: 0,
        endOffset: 15,
        quoteFa: 'ذهنت را خالی کن',
        color: 'gold',
        noteFa: 'یادداشت مهم',
        createdAt: '2026-01-01T10:00:00.000Z',
      },
    ],
  };

  const sanitizedAnnotations = sanitizeReaderAnnotations(storedAnnotations, READABLE_BOOK_IDS);
  assert.equal(sanitizedAnnotations.bookmarks.length, 1);
  assert.equal(sanitizedAnnotations.highlights.length, 1);
});

test('Phase 2: ChapterPaginationCache prevents cross-book and edited-manuscript collisions', () => {
  const cache = new ChapterPaginationCache(16);
  const sharedIdBookA: BookChapter = {
    id: 'ch-01',
    index: 1,
    titleFa: 'فصل اول کتاب الف',
    subtitleFa: '',
    readingMinutes: 5,
    isSample: true,
    blocks: [
      { id: 'b1', type: 'paragraph', textFa: 'متن کتاب اول برای آزمون ایزوله‌سازی کش صفحه‌بندی.' },
    ],
  };
  const sharedIdBookB: BookChapter = {
    id: 'ch-01',
    index: 1,
    titleFa: 'فصل اول کتاب ب',
    subtitleFa: '',
    readingMinutes: 5,
    isSample: true,
    blocks: [
      {
        id: 'b1',
        type: 'paragraph',
        textFa:
          'متن کاملاً متفاوت و طولانی‌تر برای کتاب دوم تا مطمئن شویم شناسهٔ فصل مشترک هرگز برخورد کش ایجاد نمی‌کند.',
      },
    ],
  };

  let calls = 0;
  const countingPaginator = (blocks: BookContentBlock[], opts: PaginateOptions) => {
    calls += 1;
    return paginateChapterBlocks(blocks, opts);
  };

  const pagesA = cache.getOrPaginate(sharedIdBookA, BASE_OPTS, 0, countingPaginator, {
    bookId: 'book-a',
    revision: 'r1',
  });
  const pagesB = cache.getOrPaginate(sharedIdBookB, BASE_OPTS, 0, countingPaginator, {
    bookId: 'book-b',
    revision: 'r1',
  });
  const pagesAUpdated = cache.getOrPaginate(sharedIdBookA, BASE_OPTS, 0, countingPaginator, {
    bookId: 'book-a',
    revision: 'r2',
  });

  assert.equal(calls, 3);
  assert.notEqual(pagesA, pagesB);
  assert.notEqual(pagesA, pagesAUpdated);

  // Even without explicit revision, content fingerprint prevents stale collision when text changes
  const keyOrig = buildPaginationCacheKey(sharedIdBookA, BASE_OPTS, 0, { bookId: 'book-a' });
  const keyEdited = buildPaginationCacheKey(sharedIdBookB, BASE_OPTS, 0, { bookId: 'book-a' });
  assert.notEqual(keyOrig, keyEdited);
});

test('Phase 2: structured footnotes support 184+ multi-paragraph endnotes, source-preserved Persian & Latin numbering, and clean paginated split partitioning', async () => {
  const {
    buildNoteBacklinkIndex,
    buildNoteIndex,
    formatNoteMarkerLabel,
  } = await import('./reader');

  const notes = Array.from({ length: 184 }, (_, idx) => {
    const num = idx + 1;
    const isLatin = num === 184;
    return {
      id: `en-${num}`,
      number: num === 10 ? '۱۰-الف' : num,
      numberingSystem: isLatin ? ('latin' as const) : ('persian' as const),
      kind: 'endnote' as const,
      titleFa: num === 1 ? 'توضیح مترجم' : undefined,
      paragraphsFa: [
        `پاراگراف اول پی‌نوشت شماره ${num} دربارهٔ منبع تاریخی اثر.`,
        `پاراگراف دوم پی‌نوشت شماره ${num} با ارجاع به نسخهٔ اصلی کتاب.`,
      ],
    };
  });

  const index = buildNoteIndex(notes);
  assert.equal(index.size, 184);
  assert.equal(formatNoteMarkerLabel(index.get('en-1')!), '۱');
  assert.equal(formatNoteMarkerLabel(index.get('en-10')!), '۱۰-الف');
  assert.equal(formatNoteMarkerLabel(index.get('en-184')!), '184');
  assert.equal(index.get('en-184')!.paragraphsFa.length, 2);

  // Build a long paragraph that MUST split across pages and has notes in both head and tail
  const sentenceA =
    'در سال ۱۹۹۸ (1998) و در بند (۱) از این فصل، نویسنده به قدرت سکوت و کنترل تصویر عمومی اشاره می‌کند. ';
  const sentenceB =
    'برای درک دقیق‌تر این استراتژی، بررسی شواهد تاریخی دربارهای اروپایی و روایت‌های کلاسیک بسیار راهگشا است. ';
  const fullText = Array.from({ length: 12 }, (_, i) => (i % 2 === 0 ? sentenceA : sentenceB)).join('');

  const headRefOffset = sentenceA.length - 1;
  const tailRefOffset = fullText.length - 2;
  const blocks: BookContentBlock[] = [
    {
      id: 'long-p-notes',
      type: 'paragraph',
      textFa: fullText,
      noteRefs: [
        { noteId: 'en-1', offset: headRefOffset },
        { noteId: 'en-184', offset: tailRefOffset },
      ],
    },
  ];

  const backlinks = buildNoteBacklinkIndex([
    {
      id: 'ch-01',
      index: 1,
      titleFa: 'قانون ۱',
      subtitleFa: '',
      readingMinutes: 10,
      isSample: true,
      blocks,
    },
  ]);
  assert.deepEqual(backlinks.get('en-1'), { chapterId: 'ch-01', blockId: 'long-p-notes' });
  assert.deepEqual(backlinks.get('en-184'), { chapterId: 'ch-01', blockId: 'long-p-notes' });

  const pages = paginateChapterBlocks(blocks, {
    ...BASE_OPTS,
    stageHeight: 380,
    fontSizePx: 20,
  });
  assert.ok(pages.length >= 2, 'Long paragraph should split across multiple pages');

  const allSlicedNoteIds = pages.flatMap((p) =>
    p.blocks.flatMap((b) => (b.noteRefs ?? []).map((r) => r.noteId))
  );
  assert.deepEqual(allSlicedNoteIds, ['en-1', 'en-184'], 'Each footnote marker must appear exactly once with zero boundary duplication');
});

test('Phase 2: ordered lists with custom startNumber preserve numbering across paginated splits and support nested items', async () => {
  const { formatListItemMarker } = await import('./reader');
  assert.equal(formatListItemMarker(5, 'persian'), '۵.');
  assert.equal(formatListItemMarker(5, 'latin'), '5.');

  const listBlock: BookContentBlock = {
    id: 'ordered-nested',
    type: 'bullets',
    textFa: 'اصول پنج‌گانه از گام پنجم به بعد:',
    listStyle: 'ordered',
    startNumber: 5,
    numberingSystem: 'persian',
    items: Array.from({ length: 8 }, (_, idx) => ({
      id: `item-${idx + 5}`,
      textFa: `بند شماره ${idx + 5}: توضیح کامل و دقیق دربارهٔ یکی از قوانین کلیدی راهبردی در مواجهه با شرایط پیچیده و تصمیم‌گیری بلندمدت.`,
      children:
        idx === 0
          ? [
              { id: 'sub-1', textFa: 'زیربند اول برای توضیح مصداق عملی.' },
              { id: 'sub-2', textFa: 'زیربند دوم برای بیان استثناهای مهم.' },
            ]
          : undefined,
    })),
  };

  const pages = paginateChapterBlocks([listBlock], {
    ...BASE_OPTS,
    stageHeight: 420,
    fontSizePx: 19,
  });
  assert.ok(pages.length >= 2, 'Long ordered list should split cleanly across pages');
  const firstSlice = pages[0].blocks[0];
  const secondSlice = pages[1].blocks[0];
  assert.equal(firstSlice.sliceStartNumber, 5);
  assert.equal(
    secondSlice.sliceStartNumber,
    5 + (firstSlice.items?.length ?? 0),
    'Continuation slice must resume ordered list numbering seamlessly'
  );
  assert.equal(
    pages.reduce((sum, p) => sum + (p.blocks[0]?.items?.length ?? 0), 0),
    8,
    'No list items may be lost when splitting'
  );
});

test('Phase 2: Persian-normalized search highlighting matches Arabic variants, ZWNJ, diacritics, and Persian/ASCII digits', async () => {
  const { buildTextSegments, findNormalizedMatchRanges, searchBookChapters } = await import('./reader');

  const prose = 'می‌خواهم کتابِ «آزادی» در سال ۱۴۰۰ و نسخه كیفی را بررسی کنم.';
  // Query with spaces instead of ZWNJ, no diacritics, ASCII digits, and Arabic ي/ك
  const ranges1 = findNormalizedMatchRanges(prose, 'می خواهم');
  assert.equal(ranges1.length, 1);
  assert.equal(prose.slice(ranges1[0].start, ranges1[0].end), 'می‌خواهم');

  const ranges2 = findNormalizedMatchRanges(prose, 'کتاب');
  assert.equal(ranges2.length, 1);
  assert.equal(prose.slice(ranges2[0].start, ranges2[0].end), 'کتابِ');

  const ranges3 = findNormalizedMatchRanges(prose, '1400');
  assert.equal(ranges3.length, 1);
  assert.equal(prose.slice(ranges3[0].start, ranges3[0].end), '۱۴۰۰');

  const ranges4 = findNormalizedMatchRanges(prose, 'کیفی');
  assert.equal(ranges4.length, 1);
  assert.equal(prose.slice(ranges4[0].start, ranges4[0].end), 'كیفی');

  const segments = buildTextSegments(prose, [], 'می خواهم');
  const matched = segments.filter((s) => s.isSearchMatch);
  assert.equal(matched.length, 1);
  assert.equal(matched[0].text, 'می‌خواهم');

  // Search also inspects quote attributions and nested list items
  const hits = searchBookChapters(
    [
      {
        id: 'ch-q',
        index: 1,
        titleFa: 'فصل اول',
        subtitleFa: '',
        readingMinutes: 3,
        isSample: true,
        blocks: [
          {
            id: 'q1',
            type: 'quote',
            textFa: 'قدرت نیازمند خویشتن‌داری است.',
            attributionFa: 'بالتازار گراسیان',
          },
          {
            id: 'l1',
            type: 'bullets',
            textFa: '',
            items: [
              {
                textFa: 'مورد اصلی',
                children: [{ textFa: 'نکتهٔ زیرمجموعه با واژهٔ راهبردی' }],
              },
            ],
          },
        ],
      },
    ],
    'گراسیان',
    true
  );
  assert.equal(hits.length, 1);
  assert.equal(hits[0].blockId, 'q1');

  const nestedHits = searchBookChapters(
    [
      {
        id: 'ch-q',
        index: 1,
        titleFa: 'فصل اول',
        subtitleFa: '',
        readingMinutes: 3,
        isSample: true,
        blocks: [
          {
            id: 'l1',
            type: 'bullets',
            textFa: '',
            items: [
              {
                textFa: 'مورد اصلی',
                children: [{ textFa: 'نکتهٔ زیرمجموعه با واژهٔ راهبردی' }],
              },
            ],
          },
        ],
      },
    ],
    'راهبردی',
    true
  );
  assert.equal(nestedHits.length, 1);
  assert.equal(nestedHits[0].blockId, 'l1');
});

test('Phase 2: splitMixedDirectionRuns isolates Latin runs without mutating original text', async () => {
  const { splitMixedDirectionRuns } = await import('./reader');

  const samples = [
    'کتاب The 48 Laws of Power اثر Robert Greene در سال 1998 منتشر شد.',
    'نرخ بازگشت سرمایه (ROI) و شاخص OKR در تیم‌ها کلیدی است.',
    'متن کاملاً فارسی بدون هیچ واژهٔ لاتین و با عدد (۱۴۰۲).',
  ];

  for (const sample of samples) {
    const runs = splitMixedDirectionRuns(sample);
    assert.equal(
      runs.map((r) => r.text).join(''),
      sample,
      'BiDi segmentation must preserve original text character-for-character'
    );
  }

  const mixedRuns = splitMixedDirectionRuns('در کتاب Atomic Habits. همه چیز روشن است.');
  const ltrRuns = mixedRuns.filter((r) => r.isLtr).map((r) => r.text);
  assert.deepEqual(ltrRuns, ['Atomic Habits']);
});

test('Phase 2: formatChapterBadgeFa distinguishes introduction, preface, conclusion, endnotes, and numbered chapters', async () => {
  const { formatChapterBadgeFa } = await import('./reader');

  assert.equal(formatChapterBadgeFa({ index: 0, titleFa: 'مقدمه: آمادگی برای هدف‌گذاری' }), 'مقدمه');
  assert.equal(formatChapterBadgeFa({ index: 0, titleFa: 'پیشگفتار' }), 'پیش‌گفتار');
  assert.equal(formatChapterBadgeFa({ index: 1, titleFa: 'مقدمه' }), 'مقدمه');
  assert.equal(formatChapterBadgeFa({ index: 2, titleFa: 'فصل ۱: میز کار را بچینید' }), 'فصل ۱');
  assert.equal(formatChapterBadgeFa({ index: 23, titleFa: 'جمع‌بندی: کنار هم گذاشتن همه چیز' }), 'جمع‌بندی');
  assert.equal(formatChapterBadgeFa({ index: 53, titleFa: 'پانوشت‌های مترجم' }), 'پانوشت‌ها');
  assert.equal(formatChapterBadgeFa({ index: 12, titleFa: 'قانون ۱۲: از صداقت گزینشی استفاده کن' }), 'قانون ۱۲');
  assert.equal(formatChapterBadgeFa({ index: 3, titleFa: 'قدرت عادت‌های کوچک' }), 'فصل ۳');
  assert.equal(formatChapterBadgeFa({ index: 1, titleFa: 'عنوان دلخواه', badgeFa: 'یادداشت ناشر' }), 'یادداشت ناشر');
});

