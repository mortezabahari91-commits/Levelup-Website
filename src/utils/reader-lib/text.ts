import { normalizeSearchText, toPersianDigits } from '../catalog';
import type {
  BookChapter,
  BookNote,
  ListItemNode,
  NoteNumberingSystem,
  ReaderHighlight,
} from './types';

export function formatNoteMarkerLabel(
  note: Pick<BookNote, 'number' | 'labelFa' | 'numberingSystem'>,
  refLabelOverride?: string
): string {
  const override = refLabelOverride?.trim();
  if (override) return override;
  const explicit = note.labelFa?.trim();
  if (explicit) return explicit;
  if (note.numberingSystem === 'latin') {
    return String(note.number);
  }
  return toPersianDigits(note.number);
}

export function formatListItemMarker(
  indexNumber: number,
  numberingSystem: NoteNumberingSystem = 'persian'
): string {
  return numberingSystem === 'latin' ? `${indexNumber}.` : `${toPersianDigits(indexNumber)}.`;
}

export function buildNoteIndex(notes?: BookNote[]): Map<string, BookNote> {
  const map = new Map<string, BookNote>();
  if (!notes || notes.length === 0) return map;
  for (const note of notes) {
    if (!note || typeof note.id !== 'string' || !note.id) continue;
    if (!map.has(note.id)) {
      map.set(note.id, note);
    }
  }
  return map;
}

export interface NoteBacklinkLocation {
  chapterId: string;
  blockId: string;
}

function collectListItemNoteIds(items: ListItemNode[] | undefined, target: string[]): void {
  if (!items || items.length === 0) return;
  for (const item of items) {
    if (item.noteRefs) {
      for (const ref of item.noteRefs) {
        if (ref.noteId) target.push(ref.noteId);
      }
    }
    if (item.children) {
      collectListItemNoteIds(item.children, target);
    }
  }
}

export function buildNoteBacklinkIndex(
  chapters: BookChapter[]
): Map<string, NoteBacklinkLocation> {
  const map = new Map<string, NoteBacklinkLocation>();
  for (const chapter of chapters) {
    for (const block of chapter.blocks) {
      if (block.noteRefs) {
        for (const ref of block.noteRefs) {
          if (ref.noteId && !map.has(ref.noteId)) {
            map.set(ref.noteId, { chapterId: chapter.id, blockId: block.id });
          }
        }
      }
      if (block.items) {
        const nestedIds: string[] = [];
        collectListItemNoteIds(block.items, nestedIds);
        for (const noteId of nestedIds) {
          if (!map.has(noteId)) {
            map.set(noteId, { chapterId: chapter.id, blockId: block.id });
          }
        }
      }
    }
  }
  return map;
}

export function formatChapterBadgeFa(
  chapter: Pick<BookChapter, 'index' | 'titleFa' | 'badgeFa'>
): string {
  if (chapter.badgeFa?.trim()) {
    return chapter.badgeFa.trim();
  }

  const title = (chapter.titleFa ?? '').trim();
  const normalized = normalizeSearchText(title);
  const boundary = '(?=$|[\\s:؛،—\\-–.(«])';

  if (new RegExp(`^(?:پیش\\s*گفتار|پیشگفتار)${boundary}`).test(normalized)) {
    return 'پیش‌گفتار';
  }
  if (new RegExp(`^مقدمه${boundary}`).test(normalized)) {
    return 'مقدمه';
  }
  if (new RegExp(`^دیباچه${boundary}`).test(normalized)) {
    return 'دیباچه';
  }
  if (new RegExp(`^(?:سرآغاز|سراغاز)${boundary}`).test(normalized)) {
    return 'سرآغاز';
  }
  if (new RegExp(`^(?:یادداشت|سخن)\\s+مترجم${boundary}`).test(normalized)) {
    return 'یادداشت مترجم';
  }
  if (/^(?:پانوشت|پی\s*نوشت|پانویس)/.test(normalized)) {
    return 'پانوشت‌ها';
  }
  if (new RegExp(`^(?:جمع\\s*بندی|جمعبندی)${boundary}`).test(normalized)) {
    return 'جمع‌بندی';
  }
  if (new RegExp(`^نتیجه\\s*گیری${boundary}`).test(normalized)) {
    return 'نتیجه‌گیری';
  }
  if (new RegExp(`^(?:مؤخره|موخره)${boundary}`).test(normalized)) {
    return 'مؤخره';
  }
  if (new RegExp(`^سخن\\s+پایانی${boundary}`).test(normalized)) {
    return 'سخن پایانی';
  }
  if (new RegExp(`^(?:منابع|کتاب\\s*نامه|کتابنامه)${boundary}`).test(normalized)) {
    return 'منابع';
  }

  const explicitNumberedChapter = normalized.match(new RegExp(`^(فصل|قانون|بخش)\\s+(\\d+)${boundary}`));
  if (explicitNumberedChapter) {
    return `${explicitNumberedChapter[1]} ${toPersianDigits(explicitNumberedChapter[2])}`;
  }

  if (chapter.index === 0) {
    return 'مقدمه';
  }
  return `فصل ${toPersianDigits(chapter.index)}`;
}

export interface DirectionRun {
  text: string;
  isLtr: boolean;
}

const LATIN_RUN_RE =
  /[A-Za-z][A-Za-z0-9_+&@#/%'’.:-]*(?:\s+[A-Za-z0-9][A-Za-z0-9_+&@#/%'’.:-]*)*/g;
const TRAILING_SENTENCE_PUNCT_RE = /[.,:;!?)}\]]+$/;

/**
 * Purely visual BiDi segmentation: isolates embedded Latin/LTR runs inside Persian prose
 * for `<bdi dir="ltr">` rendering without modifying a single character of the original text.
 */
export function splitMixedDirectionRuns(text: string): DirectionRun[] {
  if (!text) return [];
  if (!/[A-Za-z]/.test(text)) {
    return [{ text, isLtr: false }];
  }

  const runs: DirectionRun[] = [];
  let cursor = 0;
  LATIN_RUN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = LATIN_RUN_RE.exec(text)) !== null) {
    const start = match.index;
    let rawRun = match[0];
    const trailingPunct = rawRun.match(TRAILING_SENTENCE_PUNCT_RE);
    if (trailingPunct) {
      rawRun = rawRun.slice(0, rawRun.length - trailingPunct[0].length);
    }
    if (!rawRun || !/[A-Za-z]/.test(rawRun)) {
      continue;
    }

    if (start > cursor) {
      runs.push({ text: text.slice(cursor, start), isLtr: false });
    }
    runs.push({ text: rawRun, isLtr: true });
    cursor = start + rawRun.length;
  }

  if (cursor < text.length) {
    runs.push({ text: text.slice(cursor), isLtr: false });
  }

  return runs;
}

const DIGIT_TO_ASCII: Record<string, string> = {
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
};

const DIACRITIC_OR_TATWEEL_RE = /[\u064B-\u065F\u0670\u0640]/;

function normalizeSingleSearchChar(ch: string): string {
  const lower = ch.toLowerCase();
  if (lower === 'ي' || lower === 'ى') return 'ی';
  if (lower === 'ك') return 'ک';
  if (lower === 'ة' || lower === 'ۀ') return 'ه';
  if (lower === 'أ' || lower === 'إ' || lower === 'آ') return 'ا';
  return DIGIT_TO_ASCII[lower] ?? lower;
}

export interface TextRange {
  start: number;
  end: number;
}

/**
 * Finds exact original-string `[start, end)` match ranges using the same Persian
 * normalization rules as `normalizeSearchText` (Arabic/Persian variants, diacritics,
 * ZWNJ/space equivalence, and Persian/Arabic-Indic/ASCII digits).
 */
export function findNormalizedMatchRanges(text: string, rawQuery: string): TextRange[] {
  const normalizedQuery = normalizeSearchText(rawQuery);
  if (normalizedQuery.length < 2 || !text) return [];

  const normChars: string[] = [];
  const origStarts: number[] = [];
  const origEnds: number[] = [];

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (DIACRITIC_OR_TATWEEL_RE.test(ch)) {
      if (origEnds.length > 0) {
        origEnds[origEnds.length - 1] = i + 1;
      }
      continue;
    }

    if (ch === '\u200c' || /\s/.test(ch)) {
      if (normChars.length === 0) continue;
      if (normChars[normChars.length - 1] === ' ') {
        origEnds[origEnds.length - 1] = i + 1;
      } else {
        normChars.push(' ');
        origStarts.push(i);
        origEnds.push(i + 1);
      }
      continue;
    }

    normChars.push(normalizeSingleSearchChar(ch));
    origStarts.push(i);
    origEnds.push(i + 1);
  }

  while (normChars.length > 0 && normChars[normChars.length - 1] === ' ') {
    normChars.pop();
    origStarts.pop();
    origEnds.pop();
  }

  if (normChars.length < normalizedQuery.length) return [];

  const normStr = normChars.join('');
  const ranges: TextRange[] = [];
  let searchFrom = 0;

  while (searchFrom <= normStr.length - normalizedQuery.length) {
    const foundIdx = normStr.indexOf(normalizedQuery, searchFrom);
    if (foundIdx === -1) break;
    const endNormIdx = foundIdx + normalizedQuery.length - 1;
    const start = origStarts[foundIdx];
    const end = origEnds[endNormIdx];
    if (end > start) {
      ranges.push({ start, end });
    }
    searchFrom = foundIdx + normalizedQuery.length;
  }

  return ranges;
}

function flattenListItemTexts(items: ListItemNode[] | undefined, acc: string[]): void {
  if (!items || items.length === 0) return;
  for (const item of items) {
    if (item.textFa) acc.push(item.textFa);
    if (item.children) flattenListItemTexts(item.children, acc);
  }
}

export interface SearchHit {
  chapterId: string;
  chapterIndex: number;
  chapterTitleFa: string;
  chapterBadgeFa?: string;
  blockId: string;
  snippetFa: string;
  matchText: string;
}

export function searchBookChapters(
  chapters: BookChapter[],
  rawQuery: string,
  unlocked: boolean
): SearchHit[] {
  const normalizedQuery = normalizeSearchText(rawQuery);
  if (normalizedQuery.length < 2) return [];

  const hits: SearchHit[] = [];
  for (const chapter of chapters) {
    if (!unlocked && !chapter.isSample) continue;
    for (const block of chapter.blocks) {
      if (block.type === 'separator') continue;
      const nestedItemTexts: string[] = [];
      if (block.items) {
        flattenListItemTexts(block.items, nestedItemTexts);
      }
      const searchableSource = [
        block.titleFa ?? '',
        block.textFa,
        block.attributionFa ?? '',
        block.captionFa ?? '',
        ...(block.itemsFa ?? []),
        ...nestedItemTexts,
      ]
        .filter(Boolean)
        .join(' — ');
      if (!searchableSource) continue;

      const normalizedBlock = normalizeSearchText(searchableSource);
      if (!normalizedBlock.includes(normalizedQuery)) continue;

      const matchRanges = findNormalizedMatchRanges(searchableSource, rawQuery);
      const firstMatch = matchRanges[0];
      if (!firstMatch) continue;
      const snippetStart = Math.max(0, firstMatch.start - 45);
      const snippetEnd = Math.min(searchableSource.length, firstMatch.end + 75);
      const prefix = snippetStart > 0 ? '…' : '';
      const suffix = snippetEnd < searchableSource.length ? '…' : '';

      hits.push({
        chapterId: chapter.id,
        chapterIndex: chapter.index,
        chapterTitleFa: chapter.titleFa,
        ...(chapter.badgeFa ? { chapterBadgeFa: chapter.badgeFa } : {}),
        blockId: block.id,
        snippetFa: `${prefix}${searchableSource.slice(snippetStart, snippetEnd).trim()}${suffix}`,
        matchText: rawQuery.trim(),
      });
      if (hits.length >= 40) return hits;
    }
  }
  return hits;
}

export interface TextSegment {
  text: string;
  start: number;
  end: number;
  highlight?: ReaderHighlight;
  isSearchMatch?: boolean;
}

export function buildTextSegments(
  text: string,
  highlights: ReaderHighlight[],
  searchQuery?: string
): TextSegment[] {
  const len = text.length;
  if (len === 0) return [];

  // Sort highlights by startOffset and resolve overlaps by earliest start
  const sorted = [...highlights]
    .filter((h) => h.startOffset < len && h.endOffset > 0)
    .sort((a, b) => a.startOffset - b.startOffset);

  const nonOverlapping: ReaderHighlight[] = [];
  let cursor = 0;
  for (const h of sorted) {
    const start = Math.max(cursor, h.startOffset);
    const end = Math.min(len, h.endOffset);
    if (end > start) {
      nonOverlapping.push({ ...h, startOffset: start, endOffset: end });
      cursor = end;
    }
  }

  // Split raw text into highlight vs plain spans
  const baseSegments: TextSegment[] = [];
  let pos = 0;
  for (const h of nonOverlapping) {
    if (h.startOffset > pos) {
      baseSegments.push({ text: text.slice(pos, h.startOffset), start: pos, end: h.startOffset });
    }
    baseSegments.push({
      text: text.slice(h.startOffset, h.endOffset),
      start: h.startOffset,
      end: h.endOffset,
      highlight: h,
    });
    pos = h.endOffset;
  }
  if (pos < len) {
    baseSegments.push({ text: text.slice(pos, len), start: pos, end: len });
  }

  const trimmedQuery = searchQuery?.trim() ?? '';
  if (trimmedQuery.length < 2) return baseSegments;

  // Apply Persian-normalized match ranges across the full string, preserving highlight spans
  const matchRanges = findNormalizedMatchRanges(text, trimmedQuery);
  if (matchRanges.length === 0) return baseSegments;

  const finalSegments: TextSegment[] = [];
  let rangeIdx = 0;

  for (const seg of baseSegments) {
    let segCursor = seg.start;

    while (rangeIdx < matchRanges.length && matchRanges[rangeIdx].end <= seg.start) {
      rangeIdx += 1;
    }

    let localRangeIdx = rangeIdx;
    while (localRangeIdx < matchRanges.length && matchRanges[localRangeIdx].start < seg.end) {
      const mStart = Math.max(segCursor, matchRanges[localRangeIdx].start);
      const mEnd = Math.min(seg.end, matchRanges[localRangeIdx].end);

      if (mStart > segCursor) {
        finalSegments.push({
          text: text.slice(segCursor, mStart),
          start: segCursor,
          end: mStart,
          highlight: seg.highlight,
        });
      }
      if (mEnd > mStart) {
        finalSegments.push({
          text: text.slice(mStart, mEnd),
          start: mStart,
          end: mEnd,
          highlight: seg.highlight,
          isSearchMatch: true,
        });
        segCursor = mEnd;
      }

      if (matchRanges[localRangeIdx].end <= seg.end) {
        localRangeIdx += 1;
      } else {
        break;
      }
    }

    if (segCursor < seg.end) {
      finalSegments.push({
        text: text.slice(segCursor, seg.end),
        start: segCursor,
        end: seg.end,
        highlight: seg.highlight,
      });
    }
  }

  return finalSegments;
}
