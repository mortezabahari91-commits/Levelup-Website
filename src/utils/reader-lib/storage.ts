import { DEFAULT_READER_PREFS, isValidHexColor } from './theme';
import type {
  BookProgressRecord,
  CustomThemeColors,
  HighlightColorId,
  ReaderAnnotationsStore,
  ReaderBookmark,
  ReaderFontId,
  ReaderHighlight,
  ReaderLayoutMode,
  ReaderMeasure,
  ReaderPreferences,
  ReaderTextAlign,
  ReaderThemePreset,
} from './types';

export function sanitizeReaderPrefs(raw: unknown): ReaderPreferences {
  if (!raw || typeof raw !== 'object') return DEFAULT_READER_PREFS;
  const rec = raw as Record<string, unknown>;

  const validFonts = new Set<ReaderFontId>(['vazirmatn', 'amiri', 'noto-naskh', 'rubik']);
  const validMeasures = new Set<ReaderMeasure>(['narrow', 'standard', 'wide']);
  const validAligns = new Set<ReaderTextAlign>(['right', 'justify']);
  const validLayouts = new Set<ReaderLayoutMode>(['scroll', 'paged']);
  const validThemes = new Set<ReaderThemePreset>(['obsidian', 'sepia', 'paper', 'slate', 'custom']);

  const fontFamily = validFonts.has(rec.fontFamily as ReaderFontId)
    ? (rec.fontFamily as ReaderFontId)
    : DEFAULT_READER_PREFS.fontFamily;

  const fontSizePx =
    typeof rec.fontSizePx === 'number' && Number.isFinite(rec.fontSizePx)
      ? Math.max(14, Math.min(28, Math.round(rec.fontSizePx)))
      : DEFAULT_READER_PREFS.fontSizePx;

  const lineHeight =
    typeof rec.lineHeight === 'number' && Number.isFinite(rec.lineHeight)
      ? Math.max(1.5, Math.min(2.3, Number(rec.lineHeight.toFixed(2))))
      : DEFAULT_READER_PREFS.lineHeight;

  const measure = validMeasures.has(rec.measure as ReaderMeasure)
    ? (rec.measure as ReaderMeasure)
    : DEFAULT_READER_PREFS.measure;

  const textAlign = validAligns.has(rec.textAlign as ReaderTextAlign)
    ? (rec.textAlign as ReaderTextAlign)
    : DEFAULT_READER_PREFS.textAlign;

  const layoutMode = validLayouts.has(rec.layoutMode as ReaderLayoutMode)
    ? (rec.layoutMode as ReaderLayoutMode)
    : DEFAULT_READER_PREFS.layoutMode;

  const themePreset = validThemes.has(rec.themePreset as ReaderThemePreset)
    ? (rec.themePreset as ReaderThemePreset)
    : DEFAULT_READER_PREFS.themePreset;

  const brightness =
    typeof rec.brightness === 'number' && Number.isFinite(rec.brightness)
      ? Math.max(0.7, Math.min(1, Number(rec.brightness.toFixed(2))))
      : DEFAULT_READER_PREFS.brightness;

  const rawCustom =
    rec.customColors && typeof rec.customColors === 'object'
      ? (rec.customColors as Record<string, unknown>)
      : {};

  const customColors: CustomThemeColors = {
    background:
      typeof rawCustom.background === 'string' && isValidHexColor(rawCustom.background)
        ? rawCustom.background
        : DEFAULT_READER_PREFS.customColors.background,
    text:
      typeof rawCustom.text === 'string' && isValidHexColor(rawCustom.text)
        ? rawCustom.text
        : DEFAULT_READER_PREFS.customColors.text,
    accent:
      typeof rawCustom.accent === 'string' && isValidHexColor(rawCustom.accent)
        ? rawCustom.accent
        : DEFAULT_READER_PREFS.customColors.accent,
  };

  return {
    fontFamily,
    fontSizePx,
    lineHeight,
    measure,
    textAlign,
    layoutMode,
    themePreset,
    customColors,
    brightness,
  };
}

export function sanitizeReaderProgress(
  raw: unknown,
  validBookIds: ReadonlySet<string>
): Record<string, BookProgressRecord> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, BookProgressRecord> = {};
  for (const [key, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (!validBookIds.has(key) || !entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    if (typeof rec.chapterId !== 'string' || !rec.chapterId) continue;
    const scrollRatio =
      typeof rec.scrollRatio === 'number' && Number.isFinite(rec.scrollRatio)
        ? Math.max(0, Math.min(1, rec.scrollRatio))
        : 0;
    const pageIndex =
      typeof rec.pageIndex === 'number' && Number.isInteger(rec.pageIndex) && rec.pageIndex >= 0
        ? rec.pageIndex
        : 0;
    const percentComplete =
      typeof rec.percentComplete === 'number' && Number.isFinite(rec.percentComplete)
        ? Math.max(0, Math.min(100, Math.round(rec.percentComplete)))
        : 0;
    const lastReadAt =
      typeof rec.lastReadAt === 'string' ? rec.lastReadAt : new Date().toISOString();
    result[key] = {
      bookId: key,
      chapterId: rec.chapterId,
      scrollRatio,
      pageIndex,
      percentComplete,
      lastReadAt,
    };
  }
  return result;
}

export function sanitizeReaderAnnotations(
  raw: unknown,
  validBookIds: ReadonlySet<string>
): ReaderAnnotationsStore {
  const empty: ReaderAnnotationsStore = { bookmarks: [], highlights: [] };
  if (!raw || typeof raw !== 'object') return empty;
  const rec = raw as Record<string, unknown>;

  const validColors = new Set<HighlightColorId>(['gold', 'sage', 'sky', 'rose']);

  const bookmarks: ReaderBookmark[] = [];
  if (Array.isArray(rec.bookmarks)) {
    for (const item of rec.bookmarks) {
      if (!item || typeof item !== 'object') continue;
      const b = item as Record<string, unknown>;
      if (
        typeof b.id === 'string' &&
        typeof b.bookId === 'string' &&
        validBookIds.has(b.bookId) &&
        typeof b.chapterId === 'string' &&
        typeof b.blockId === 'string' &&
        typeof b.excerptFa === 'string'
      ) {
        bookmarks.push({
          id: b.id,
          bookId: b.bookId,
          chapterId: b.chapterId,
          blockId: b.blockId,
          excerptFa: b.excerptFa.slice(0, 180),
          labelFa: typeof b.labelFa === 'string' ? b.labelFa.slice(0, 80) : '',
          createdAt: typeof b.createdAt === 'string' ? b.createdAt : new Date().toISOString(),
        });
      }
      if (bookmarks.length >= 200) break;
    }
  }

  const highlights: ReaderHighlight[] = [];
  if (Array.isArray(rec.highlights)) {
    for (const item of rec.highlights) {
      if (!item || typeof item !== 'object') continue;
      const h = item as Record<string, unknown>;
      if (
        typeof h.id === 'string' &&
        typeof h.bookId === 'string' &&
        validBookIds.has(h.bookId) &&
        typeof h.chapterId === 'string' &&
        typeof h.blockId === 'string' &&
        typeof h.startOffset === 'number' &&
        typeof h.endOffset === 'number' &&
        h.startOffset >= 0 &&
        h.endOffset > h.startOffset &&
        typeof h.quoteFa === 'string'
      ) {
        highlights.push({
          id: h.id,
          bookId: h.bookId,
          chapterId: h.chapterId,
          blockId: h.blockId,
          startOffset: Math.trunc(h.startOffset),
          endOffset: Math.trunc(h.endOffset),
          quoteFa: h.quoteFa.slice(0, 500),
          color: validColors.has(h.color as HighlightColorId)
            ? (h.color as HighlightColorId)
            : 'gold',
          noteFa: typeof h.noteFa === 'string' ? h.noteFa.slice(0, 1000) : '',
          createdAt: typeof h.createdAt === 'string' ? h.createdAt : new Date().toISOString(),
        });
      }
      if (highlights.length >= 400) break;
    }
  }

  return { bookmarks, highlights };
}
