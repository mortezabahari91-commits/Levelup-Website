import fs from 'node:fs';
import path from 'node:path';

const SOURCE_JSON = path.resolve('archive/production-packages/48-laws-of-power-v2/book_c37ea308.json');
const OUTPUT_DIR = path.resolve('src/content/books/48-laws-of-power');
const OUTPUT_TS = path.join(OUTPUT_DIR, 'manuscript.ts');

const persianDigitsMap = '۰۱۲۳۴۵۶۷۸۹';
function persianToAscii(str) {
  return str.replace(/[۰-۹]/g, (d) => String(persianDigitsMap.indexOf(d)));
}

const stats = {
  alefMaksuraFixed: 0,
  spaceBeforeCloseQuoteFixed: 0,
  spaceBeforePunctFixed: 0,
  brokenEllipsisFixed: 0,
  bracketQSpaceFixed: 0,
  chapterTitlesCleaned: [],
  separatorsCreated: 0,
  consecutiveSeparatorsDeduped: 0,
  watermarkedImagesOmitted: 0,
  quoteAttributionsMerged: 0,
  endnoteRefsExtracted: 0,
  endnoteMisprintsFixed: [],
  totalWords: 0,
  blocksByType: {},
};

function cleanEditorialText(text) {
  let out = text;

  const alefMatches = out.match(/\u0649/g);
  if (alefMatches) {
    stats.alefMaksuraFixed += alefMatches.length;
    out = out.replace(/\u0649/g, 'ی');
  }

  const closeQuoteMatches = out.match(/ »/g);
  if (closeQuoteMatches) {
    stats.spaceBeforeCloseQuoteFixed += closeQuoteMatches.length;
    out = out.replace(/ »/g, '»');
  }

  const punctMatches = out.match(/ ([،؛؟!])/g);
  if (punctMatches) {
    stats.spaceBeforePunctFixed += punctMatches.length;
    out = out.replace(/ ([،؛؟!])/g, '$1');
  }

  const ellipsisMatches = out.match(/\. \.\.|\.\. \./g);
  if (ellipsisMatches) {
    stats.brokenEllipsisFixed += ellipsisMatches.length;
    out = out.replace(/\. \.\.|\.\. \./g, '...');
  }

  const bracketQMatches = out.match(/\[؟ \]|\[ ؟\]/g);
  if (bracketQMatches) {
    stats.bracketQSpaceFixed += bracketQMatches.length;
    out = out.replace(/\[؟ \]|\[ ؟\]/g, '[؟]');
  }

  return out;
}

const CHAPTER_TITLE_FIXES = {
  'chapter-004': 'مقدمهٔ ناشر',
  'chapter-018': 'قانون ۱۳: وقتی تقاضای کمک دارید، خواسته‌ی شما به نفع دیگران باشد، نه از روی حق‌شناسی و سخاوت آن‌ها',
  'chapter-022': 'قانون ۱۷: دیگران را در وضعیت ترس قرار دهید و فضایی پیش‌بینی‌ناپذیر بیافرینید',
  'chapter-036': 'قانون ۳۱: گزینه‌ها را کنترل کنید؛ مردم را وادار کنید با کارت‌های (قانون‌های) شما بازی کنند',
  'chapter-039': 'قانون ۳۴: در شیوه‌ی خود شاهانه رفتار کنید؛ شاهانه رفتار کنید تا با شما شاهانه رفتار شود',
  'chapter-041': 'قانون ۳۶: از آنچه نمی‌توانید داشته باشید بیزار شوید؛ نادیده گرفتنشان بهترین انتقام است',
};

const CHAPTER_BADGES = {
  'chapter-001': 'پیش‌مقدمه',
  'chapter-002': 'سپاس‌گزاری',
  'chapter-003': 'دربارهٔ نویسنده',
  'chapter-004': 'مقدمهٔ ناشر',
  'chapter-005': 'مقدمه',
  'chapter-054': 'پی‌نوشت‌ها',
};

const CHAPTER_SUBTITLES = {
  'chapter-001': 'شناسنامهٔ اثر و صفحات آغازین نسخهٔ فارسی',
  'chapter-002': 'قدردانی نویسنده از پژوهشگران و همراهان اثر',
  'chapter-003': 'زندگی‌نامهٔ کوتاه رابرت گرین و شکل‌گیری کتاب',
  'chapter-004': 'یادداشت ناشر فارسی دربارهٔ چارچوب کتاب',
  'chapter-005': 'چرایی شناخت قواعد قدرت و آیین‌های بازی در زندگی و تاریخ',
  'chapter-054': '۱۸۴ پی‌نوشت توضیحی مترجم برای ارجاعات تاریخی و ادبی متن',
};

const ENDNOTE_MARKER_RE = /\(([۰-۹0-9]{1,3})\)/g;

function hasEndnoteMarker(text) {
  ENDNOTE_MARKER_RE.lastIndex = 0;
  let m;
  while ((m = ENDNOTE_MARKER_RE.exec(text)) !== null) {
    const n = parseInt(persianToAscii(m[1]), 10);
    if (n >= 1 && n <= 184) return true;
  }
  return false;
}

function isShortAttribution(text) {
  const t = text.trim();
  return t.length > 0 && t.length <= 120 && !t.includes('«') && !t.endsWith('؟') && !t.endsWith('!');
}

function countWords(text) {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

const rawBook = JSON.parse(fs.readFileSync(SOURCE_JSON, 'utf8'));

if (!Array.isArray(rawBook.chapters) || rawBook.chapters.length !== 54) {
  throw new Error(`Expected 54 chapters, got ${rawBook.chapters?.length}`);
}

// 1. Build structured BookNote[] from chapter-054 ordered list
const endnotesChapter = rawBook.chapters[53];
if (endnotesChapter.id !== 'chapter-054' || endnotesChapter.blocks[0]?.type !== 'list') {
  throw new Error('Expected chapter-054 to contain the translator endnotes ordered list');
}
const rawEndnoteItems = endnotesChapter.blocks[0].items;
if (!Array.isArray(rawEndnoteItems) || rawEndnoteItems.length !== 184) {
  throw new Error(`Expected 184 endnotes, got ${rawEndnoteItems?.length}`);
}

const endnotesBlockId = 'law48-c54-b001';
const notes = rawEndnoteItems.map((rawItem, idx) => {
  const num = idx + 1;
  const cleaned = cleanEditorialText(rawItem).trim();
  return {
    id: `en-${num}`,
    number: num,
    numberingSystem: 'persian',
    kind: 'endnote',
    paragraphsFa: [cleaned],
    chapterId: 'chapter-054',
    blockId: endnotesBlockId,
  };
});

// 2. Transform chapters 1..54
let nextNoteSeq = 1;
const seenNoteIds = new Set();

function extractSequentialNoteRefs(text, chId) {
  const noteRefs = [];
  let result = '';
  let cursor = 0;

  ENDNOTE_MARKER_RE.lastIndex = 0;
  let m;
  while ((m = ENDNOTE_MARKER_RE.exec(text)) !== null) {
    const printedNum = parseInt(persianToAscii(m[1]), 10);
    if (printedNum < 1 || printedNum > 184) continue;

    const seqNum = nextNoteSeq;
    nextNoteSeq += 1;
    const noteId = `en-${seqNum}`;
    seenNoteIds.add(noteId);

    if (printedNum !== seqNum) {
      stats.endnoteMisprintsFixed.push({
        chapterId: chId,
        expectedSeq: seqNum,
        printedRaw: m[0],
        context: text.slice(Math.max(0, m.index - 20), Math.min(text.length, m.index + 25)),
      });
    }

    let beforeChunk = text.slice(cursor, m.index);
    const afterChar = text[m.index + m[0].length] ?? '';
    const precededBySpace = beforeChunk.endsWith(' ');
    const followedBySpaceOrPunctOrEnd =
      afterChar === '' || afterChar === ' ' || /^[،؛؟!.:»)]/.test(afterChar);

    if (precededBySpace && followedBySpaceOrPunctOrEnd) {
      beforeChunk = beforeChunk.slice(0, -1);
    }

    result += beforeChunk;
    const offset = result.length;
    noteRefs.push({ noteId, offset });
    stats.endnoteRefsExtracted += 1;

    cursor = m.index + m[0].length;
  }

  result += text.slice(cursor);
  // Ensure no double spaces remain while keeping offsets accurate
  // (Since we stripped preceding space when adjacent to space/punct, double spaces shouldn't occur)
  if (/  +/.test(result)) {
    // Re-adjust offsets carefully if any double spaces existed
    let normalized = '';
    let i = 0;
    const offsetMap = new Int32Array(result.length + 1);
    while (i < result.length) {
      offsetMap[i] = normalized.length;
      if (result[i] === ' ' && normalized.endsWith(' ')) {
        i += 1;
        continue;
      }
      normalized += result[i];
      i += 1;
    }
    offsetMap[result.length] = normalized.length;
    for (const ref of noteRefs) {
      ref.offset = offsetMap[ref.offset];
    }
    result = normalized;
  }

  return { textFa: result, noteRefs };
}

const includedRawChapters = rawBook.chapters.filter((ch) => ch.id !== 'chapter-001');

const chapters = includedRawChapters.map((rawCh, chIndex) => {
  const chNumStr = rawCh.id.replace(/^chapter-0*/, '').padStart(2, '0');
  let titleFa = rawCh.title;
  if (CHAPTER_TITLE_FIXES[rawCh.id] && CHAPTER_TITLE_FIXES[rawCh.id] !== rawCh.title) {
    stats.chapterTitlesCleaned.push({
      id: rawCh.id,
      before: rawCh.title,
      after: CHAPTER_TITLE_FIXES[rawCh.id],
    });
    titleFa = CHAPTER_TITLE_FIXES[rawCh.id];
  } else {
    titleFa = cleanEditorialText(titleFa);
  }

  const intermediateBlocks = [];

  if (rawCh.id === 'chapter-054') {
    intermediateBlocks.push({
      type: 'bullets',
      textFa: '',
      listStyle: 'ordered',
      startNumber: 1,
      numberingSystem: 'persian',
      items: notes.map((note) => ({
        id: `en-item-${note.number}`,
        textFa: note.paragraphsFa[0],
      })),
    });
  } else {
    for (const rawBlock of rawCh.blocks) {
      // Omit third-party-watermarked (nbookcity.com) front-matter scanned page images on public release
      if (rawBlock.src && typeof rawBlock.src === 'string') {
        stats.watermarkedImagesOmitted += 1;
        continue;
      }

      const rawText = rawBlock.text ?? '';
      // Split decorative *** separators cleanly without losing any prose
      if (rawText.includes('***')) {
        const parts = rawText.split(/\s*\*\*\*\s*/);
        for (let pIdx = 0; pIdx < parts.length; pIdx++) {
          const piece = parts[pIdx].trim();
          if (piece.length > 0) {
            const cleaned = cleanEditorialText(piece);
            if (rawBlock.type === 'heading') {
              intermediateBlocks.push({
                type: 'heading',
                level: rawBlock.level === 2 || rawBlock.level === 3 || rawBlock.level === 4 ? rawBlock.level : 2,
                textFa: cleaned,
              });
            } else if (rawBlock.type === 'quote') {
              intermediateBlocks.push({ type: 'quote', textFa: cleaned });
            } else {
              intermediateBlocks.push({ type: 'paragraph', textFa: cleaned });
            }
          }
          if (pIdx < parts.length - 1) {
            const prev = intermediateBlocks[intermediateBlocks.length - 1];
            if (prev && prev.type === 'separator') {
              stats.consecutiveSeparatorsDeduped += 1;
            } else {
              intermediateBlocks.push({
                type: 'separator',
                variant: 'asterism',
                textFa: '',
              });
              stats.separatorsCreated += 1;
            }
          }
        }
        continue;
      }

      const cleaned = cleanEditorialText(rawText).trim();
      if (!cleaned) continue;

      if (rawBlock.type === 'heading') {
        intermediateBlocks.push({
          type: 'heading',
          level: rawBlock.level === 2 || rawBlock.level === 3 || rawBlock.level === 4 ? rawBlock.level : 2,
          textFa: cleaned,
        });
      } else if (rawBlock.type === 'quote') {
        // Check if this is a clean short attribution for the preceding quote (with no inline endnote ref)
        const prev = intermediateBlocks[intermediateBlocks.length - 1];
        if (
          prev &&
          prev.type === 'quote' &&
          !prev.attributionFa &&
          isShortAttribution(cleaned) &&
          !hasEndnoteMarker(cleaned)
        ) {
          prev.attributionFa = cleaned;
          stats.quoteAttributionsMerged += 1;
        } else {
          intermediateBlocks.push({ type: 'quote', textFa: cleaned });
        }
      } else {
        intermediateBlocks.push({ type: 'paragraph', textFa: cleaned });
      }
    }
  }

  // Trim any leading/trailing standalone separator from chapter edges
  while (intermediateBlocks.length > 0 && intermediateBlocks[0].type === 'separator') {
    intermediateBlocks.shift();
    stats.consecutiveSeparatorsDeduped += 1;
  }
  while (
    intermediateBlocks.length > 0 &&
    intermediateBlocks[intermediateBlocks.length - 1].type === 'separator'
  ) {
    intermediateBlocks.pop();
    stats.consecutiveSeparatorsDeduped += 1;
  }

  // Assign globally unique IDs and extract structured inline noteRefs
  let chWordCount = 0;
  const finalBlocks = intermediateBlocks.map((blk, bIdx) => {
    const blockId = `law48-c${chNumStr}-b${String(bIdx + 1).padStart(3, '0')}`;
    const out = { id: blockId, ...blk };

    if (rawCh.id !== 'chapter-054' && out.textFa && out.type !== 'separator' && out.type !== 'image') {
      const extracted = extractSequentialNoteRefs(out.textFa, rawCh.id);
      out.textFa = extracted.textFa;
      if (extracted.noteRefs.length > 0) {
        out.noteRefs = extracted.noteRefs;
      }
    }

    if (out.textFa) chWordCount += countWords(out.textFa);
    if (out.attributionFa) chWordCount += countWords(out.attributionFa);
    if (out.items) {
      for (const item of out.items) chWordCount += countWords(item.textFa);
    }

    stats.blocksByType[out.type] = (stats.blocksByType[out.type] || 0) + 1;
    return out;
  });

  stats.totalWords += chWordCount;
  const readingMinutes = Math.max(1, Math.round(chWordCount / 180));

  const chapterObj = {
    id: rawCh.id,
    index: chIndex,
    ...(CHAPTER_BADGES[rawCh.id] ? { badgeFa: CHAPTER_BADGES[rawCh.id] } : {}),
    titleFa,
    subtitleFa: CHAPTER_SUBTITLES[rawCh.id] ?? '',
    readingMinutes,
    isSample: true,
    blocks: finalBlocks,
  };

  return chapterObj;
});

// Strict assertions before writing output
if (stats.endnoteRefsExtracted !== 184) {
  throw new Error(`Expected exactly 184 extracted endnote refs, got ${stats.endnoteRefsExtracted}`);
}
if (seenNoteIds.size !== 184) {
  throw new Error(`Expected 184 unique noteIds referenced, got ${seenNoteIds.size}`);
}

const manuscript = {
  bookId: '48-laws-of-power',
  schemaVersion: '2.0',
  revision: '2026.12.28-v2-published-r2',
  totalSampleChapters: chapters.filter((c) => c.isSample).length,
  pdfUrl: '/assets/books/48-laws-of-power/pdf/48-laws-of-power.pdf',
  notes,
  chapters,
};

// Verify zero residual artifacts across entire serialized output
const serialized = JSON.stringify(manuscript);
const residualChecks = {
  arabicYeh: (serialized.match(/\u064a/g) || []).length,
  arabicKaf: (serialized.match(/\u0643/g) || []).length,
  alefMaksura: (serialized.match(/\u0649/g) || []).length,
  spaceBeforeCloseQuote: (serialized.match(/ »/g) || []).length,
  spaceBeforePunct: (serialized.match(/ [،؛؟!]/g) || []).length,
  rawStars: (serialized.match(/\*\*\*/g) || []).length,
  rawMarkdownImg: (serialized.match(/!\[[^\]]*\]\(images\//g) || []).length,
};
for (const [k, v] of Object.entries(residualChecks)) {
  if (v !== 0) {
    throw new Error(`Residual editorial artifact check failed: ${k} = ${v}`);
  }
}

fs.mkdirSync(OUTPUT_DIR, { recursive: true });
const tsContent = `import type { BookManuscript } from '../../../utils/reader';

/**
 * Generated deterministically from archive/production-packages/48-laws-of-power-v2/book_c37ea308.json
 * via scripts/integrate-48-laws-of-power.mjs (Level Up | Farsi Book Integration Contract v2.0).
 * Uses JSON.parse fast path for minimal TypeScript check time and ~8 ms V8 runtime parse.
 */
const MANUSCRIPT_JSON = ${JSON.stringify(serialized)};

export const manuscript: BookManuscript = JSON.parse(MANUSCRIPT_JSON) as BookManuscript;
`;

fs.writeFileSync(OUTPUT_TS, tsContent, 'utf8');

console.log('=== 48 LAWS OF POWER — STAGE C CONVERSION COMPLETE ===');
console.log('Output:', OUTPUT_TS, `(${(Buffer.byteLength(tsContent, 'utf8') / 1024).toFixed(1)} KB)`);
console.log('Stats:', JSON.stringify(stats, null, 2));
console.log('Residual checks:', residualChecks);
