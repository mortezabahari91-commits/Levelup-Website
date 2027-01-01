import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  DEFAULT_READER_PREFS,
  buildNoteIndex,
  resolveReaderTheme,
  type BookContentBlock,
  type BookNote,
} from '../../utils/reader';
import { AnnotatedProseBlock } from './AnnotatedProseBlock';
import { ReaderStudyDrawer } from './ReaderStudyDrawer';
import { Book3DArtwork } from '../Book3DArtwork';
import type { Product, Speaker } from '../../data/catalog';

const theme = resolveReaderTheme(DEFAULT_READER_PREFS);
const noop = () => {};

test('AnnotatedProseBlock renders inline structured footnotes without mistaking parenthesized numbers for footnote references', () => {
  const notes: BookNote[] = [
    {
      id: 'en-1',
      number: 1,
      numberingSystem: 'persian',
      paragraphsFa: ['توضیح اول مترجم.'],
    },
    {
      id: 'en-2',
      number: 184,
      numberingSystem: 'latin',
      paragraphsFa: ['Note body in Persian with Robert Greene reference.'],
    },
  ];
  const notesById = buildNoteIndex(notes);

  const text = 'در سال (۱۹۹۸) و بند (1) کتاب The 48 Laws of Power این اصل بیان شده است.';
  const block: BookContentBlock = {
    id: 'p-fn',
    type: 'paragraph',
    textFa: text,
    noteRefs: [
      { noteId: 'en-1', offset: text.indexOf('این') - 1 },
      { noteId: 'en-2', offset: text.length },
    ],
  };

  const html = renderToStaticMarkup(
    createElement(AnnotatedProseBlock, {
      block,
      highlights: [],
      theme,
      notesById,
      onClickHighlight: noop,
      onQuickAnnotateBlock: noop,
    })
  );

  // Only the 2 explicit structured noteRefs produce footnote buttons
  const buttonMatches = html.match(/data-note-ref="/g) ?? [];
  assert.equal(buttonMatches.length, 2);
  assert.ok(html.includes('data-note-ref="en-1"'));
  assert.ok(html.includes('data-note-ref="en-2"'));
  // Ordinary parenthesized numbers remain untouched plain prose
  assert.ok(html.includes('(۱۹۹۸)'));
  assert.ok(html.includes('(1)'));
  // Embedded Latin phrase isolated inside <bdi dir="ltr">
  assert.ok(html.includes('<bdi dir="ltr"'));
  assert.ok(html.includes('The 48 Laws of Power'));
});

test('AnnotatedProseBlock renders multi-level headings, quote attributions, separators, object-contain images, and ordered/nested lists', () => {
  const blocks: BookContentBlock[] = [
    { id: 'h2', type: 'heading', level: 2, textFa: 'بخش اصلی' },
    { id: 'h3', type: 'heading', level: 3, textFa: 'زیربخش میانی' },
    { id: 'h4', type: 'heading', level: 4, textFa: 'تیتر فرعی' },
    {
      id: 'q1',
      type: 'quote',
      textFa: 'همیشه کمتر از آنچه لازم است بگو.',
      attributionFa: 'لویی چهاردهم، دربار ورسای',
    },
    { id: 'sep1', type: 'separator', variant: 'asterism', textFa: '' },
    {
      id: 'img1',
      type: 'image',
      textFa: 'نمودار قدرت',
      imageUrl: '/assets/sample.png',
      captionFa: 'شکل ۱: ساختار تصمیم‌گیری',
      aspectRatio: '16/9',
    },
    {
      id: 'ol1',
      type: 'bullets',
      textFa: 'مراحل کلیدی:',
      listStyle: 'ordered',
      startNumber: 7,
      numberingSystem: 'persian',
      items: [
        {
          id: 'li-7',
          textFa: 'گام هفتم',
          children: [
            { id: 'li-7a', textFa: 'جزئیات اول' },
            { id: 'li-7b', textFa: 'جزئیات اول' }, // identical text must not fail React key uniqueness
          ],
        },
        { id: 'li-8', textFa: 'گام هشتم' },
      ],
    },
  ];

  const html = blocks
    .map((block) =>
      renderToStaticMarkup(
        createElement(AnnotatedProseBlock, {
          block,
          highlights: [],
          theme,
          searchQuery: 'لویی',
          onClickHighlight: noop,
          onQuickAnnotateBlock: noop,
        })
      )
    )
    .join('\n');

  assert.ok(html.includes('<h2 '));
  assert.ok(html.includes('<h3 '));
  assert.ok(html.includes('<h4 '));
  assert.ok(html.includes('<figcaption'));
  assert.ok(html.includes('لویی'));
  assert.ok(html.includes('<mark '));
  assert.ok(html.includes('role="separator"'));
  assert.ok(html.includes('object-contain'));
  assert.ok(html.includes('aspect-ratio:16/9'));
  assert.ok(html.includes('<ol start="7"'));
  assert.ok(html.includes('۷.'));
  assert.ok(html.includes('۸.'));
  assert.ok(html.includes('<ul '));
});

test('ReaderStudyDrawer gates PDF download on unlocked state and exposes endnotes tab only when bookNotes exist', () => {
  const baseProps = {
    open: true,
    bookTitleFa: 'کتاب نمونه',
    pdfUrl: '/assets/books/sample/book.pdf',
    chapters: [
      {
        id: 'c0',
        index: 0,
        titleFa: 'مقدمه: شروع مسیر',
        subtitleFa: '',
        readingMinutes: 5,
        isSample: true,
        blocks: [{ id: 'b1', type: 'paragraph' as const, textFa: 'متن اول' }],
      },
    ],
    activeChapterId: 'c0',
    bookmarks: [],
    highlights: [],
    theme,
    searchQuery: '',
    onChangeSearchQuery: noop,
    onSelectChapter: noop,
    onJumpToPassage: noop,
    onRemoveBookmark: noop,
    onUpdateHighlightNote: noop,
    onRemoveHighlight: noop,
    onClose: noop,
  };

  // Locked book: PDF download button must NOT render; no bookNotes -> no endnotes tab; ch0 badge is مقدمه (not پیش‌گفتار)
  const lockedHtml = renderToStaticMarkup(
    createElement(ReaderStudyDrawer, { ...baseProps, unlocked: false })
  );
  assert.equal(lockedHtml.includes('دانلود نسخه PDF کتاب'), false);
  assert.equal(lockedHtml.includes('پانوشت ('), false);
  assert.ok(lockedHtml.includes('مقدمه'));
  assert.equal(lockedHtml.includes('پیش‌گفتار'), false);

  // Unlocked book with structured notes: PDF link renders AND endnotes tab renders
  const unlockedHtml = renderToStaticMarkup(
    createElement(ReaderStudyDrawer, {
      ...baseProps,
      unlocked: true,
      initialTab: 'endnotes',
      bookNotes: [
        {
          id: 'n1',
          number: 1,
          paragraphsFa: ['پاراگراف اول پانوشت', 'پاراگراف دوم پانوشت'],
        },
      ],
    })
  );
  assert.ok(unlockedHtml.includes('دانلود نسخه PDF کتاب'));
  assert.ok(unlockedHtml.includes('پانوشت (۱)'));
  assert.ok(unlockedHtml.includes('پاراگراف دوم پانوشت'));
});

test('ReaderStudyDrawer search hits preserve explicit chapter.badgeFa instead of falling back to index', () => {
  const html = renderToStaticMarkup(
    createElement(ReaderStudyDrawer, {
      open: true,
      initialTab: 'search',
      bookTitleFa: 'کتاب آزمایشی',
      chapters: [
        {
          id: 'ch-04',
          index: 4,
          badgeFa: 'فصل ۱',
          titleFa: 'مردی که تصمیم گرفت ثروتمند شود',
          subtitleFa: '',
          readingMinutes: 5,
          isSample: true,
          blocks: [
            { id: 'b1', type: 'paragraph', textFa: 'آرکاد در بابل زندگی می‌کرد.' },
          ],
        },
      ],
      activeChapterId: 'ch-04',
      unlocked: true,
      bookmarks: [],
      highlights: [],
      theme,
      searchQuery: 'آرکاد',
      onChangeSearchQuery: noop,
      onSelectChapter: noop,
      onJumpToPassage: noop,
      onRemoveBookmark: noop,
      onUpdateHighlightNote: noop,
      onRemoveHighlight: noop,
      onClose: noop,
    })
  );
  assert.ok(html.includes('فصل ۱'));
  assert.equal(html.includes('فصل ۴'), false);
});

test('Book3DArtwork renders reusable catalog-driven coverTheme and optional backImageUrl without hardcoded bookId', () => {
  const speaker: Speaker = {
    id: 'test-author',
    slug: 'test-author',
    nameFa: 'نویسنده آزمایشی',
    nameEn: 'TEST AUTHOR',
    roleFa: 'نویسنده',
    taglineFa: 'شعار',
    quoteFa: 'نقل‌قول',
    bioFa: 'بیوگرافی',
    portraitUrl: null,
    isOriginal: false,
    yearsOrTag: 'آزمایشی',
    instagramPostViews: '۱K',
  };

  const declarativeProduct: Product = {
    id: 'future-book-without-hardcode',
    speakerId: 'test-author',
    format: 'book',
    formatLabelFa: 'کتاب',
    titleFa: 'کتاب آیندهٔ نمونه',
    titleEn: 'FUTURE SAMPLE BOOK',
    subtitleFa: 'زیرعنوان نمونه',
    descriptionFa: 'توضیح',
    highlightsFa: ['نکته ۱'],
    metaText: '۵ فصل',
    priceToman: 0,
    featured: false,
    curationNoteFa: 'یادداشت',
    accentStyle: 'amber',
    coverImageUrl: '/assets/books/future-book-without-hardcode/cover.webp',
    coverTheme: {
      bg: 'linear-gradient(160deg, #102430 0%, #071218 100%)',
      spineBg: 'linear-gradient(180deg, #183648 0%, #0b1c26 100%)',
      accent: '#38bdf8',
      titleColor: '#e0f2fe',
      badgeFa: 'چاپ ویژه لول‌آپ',
      taglineFa: 'تگ‌لاین اختصاصی پشت جلد',
      creditFa: 'ترجمه آزمایشی',
      motif: 'ziggurat',
    },
  };

  const declarativeHtml = renderToStaticMarkup(
    createElement(Book3DArtwork, { product: declarativeProduct, speaker })
  );
  assert.ok(declarativeHtml.includes('چاپ ویژه لول‌آپ'));
  assert.ok(declarativeHtml.includes('کتاب آیندهٔ نمونه'));
  assert.ok(declarativeHtml.includes('تگ‌لاین اختصاصی پشت جلد'));
  assert.ok(declarativeHtml.includes('نویسنده آزمایشی'));
  assert.ok(declarativeHtml.includes('ترجمه آزمایشی'));
  assert.ok(declarativeHtml.includes('#183648'));

  const backImgProduct: Product = {
    ...declarativeProduct,
    coverTheme: {
      ...declarativeProduct.coverTheme!,
      backImageUrl: '/assets/books/future-book-without-hardcode/back-fa.webp',
    },
  };
  const backImgHtml = renderToStaticMarkup(
    createElement(Book3DArtwork, { product: backImgProduct, speaker })
  );
  assert.ok(backImgHtml.includes('/assets/books/future-book-without-hardcode/back-fa.webp'));
});
