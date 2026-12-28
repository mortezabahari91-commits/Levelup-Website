import { normalizeSearchText, toPersianDigits } from './catalog';

export type ReaderFontId = 'vazirmatn' | 'amiri' | 'noto-naskh' | 'rubik';
export type ReaderThemePreset = 'obsidian' | 'sepia' | 'paper' | 'slate' | 'custom';
export type ReaderMeasure = 'narrow' | 'standard' | 'wide';
export type ReaderTextAlign = 'right' | 'justify';
export type ReaderLayoutMode = 'scroll' | 'paged';
export type HighlightColorId = 'gold' | 'sage' | 'sky' | 'rose';

export interface CustomThemeColors {
  background: string;
  text: string;
  accent: string;
}

export interface ReaderPreferences {
  fontFamily: ReaderFontId;
  fontSizePx: number;
  lineHeight: number;
  measure: ReaderMeasure;
  textAlign: ReaderTextAlign;
  layoutMode: ReaderLayoutMode;
  themePreset: ReaderThemePreset;
  customColors: CustomThemeColors;
  brightness: number;
}

export interface BookProgressRecord {
  bookId: string;
  chapterId: string;
  scrollRatio: number;
  pageIndex: number;
  percentComplete: number;
  lastReadAt: string;
}

export interface ReaderBookmark {
  id: string;
  bookId: string;
  chapterId: string;
  blockId: string;
  excerptFa: string;
  labelFa: string;
  createdAt: string;
}

export interface ReaderHighlight {
  id: string;
  bookId: string;
  chapterId: string;
  blockId: string;
  startOffset: number;
  endOffset: number;
  quoteFa: string;
  color: HighlightColorId;
  noteFa: string;
  createdAt: string;
}

export interface ReaderAnnotationsStore {
  bookmarks: ReaderBookmark[];
  highlights: ReaderHighlight[];
}

export type NoteNumberingSystem = 'persian' | 'latin';
export type HeadingLevel = 2 | 3 | 4;
export type SeparatorVariant = 'dots' | 'asterism' | 'line';

export interface NoteReference {
  /** Must match a BookNote.id in manuscript.notes */
  noteId: string;
  /** UTF-16 character offset within the hosting text string (0..text.length) where the inline marker appears */
  offset: number;
  /** Optional source-preserved override label for this reference marker */
  labelFa?: string;
}

export interface BookNote {
  /** Stable unique note identifier (e.g. "note-1", "en-184") */
  id: string;
  /** Source-preserved note number or label without automatic renumbering */
  number: number | string;
  /** Optional explicit display label (overrides automatic digit formatting of `number`) */
  labelFa?: string;
  /** Numbering system used when `labelFa` is omitted (defaults to 'persian') */
  numberingSystem?: NoteNumberingSystem;
  /** Optional distinction between footnote and endnote */
  kind?: 'footnote' | 'endnote';
  /** Optional short heading/subject for the note */
  titleFa?: string;
  /** One or more paragraphs of note body text */
  paragraphsFa: string[];
  /** Optional chapter ID if the manuscript also includes a full endnotes chapter */
  chapterId?: string;
  /** Optional block ID inside `chapterId` */
  blockId?: string;
}

export interface ListItemNode {
  /** Optional stable item identifier */
  id?: string;
  /** Item prose text */
  textFa: string;
  /** Optional inline structured footnote/endnote references within `textFa` */
  noteRefs?: NoteReference[];
  /** Optional nested child list items */
  children?: ListItemNode[];
  /** List style for `children` (defaults to 'unordered') */
  childListStyle?: 'unordered' | 'ordered';
  /** Starting number when `children` is ordered (defaults to 1) */
  childStartNumber?: number;
  /** Digit numbering system for `children` markers */
  childNumberingSystem?: NoteNumberingSystem;
}

export interface BookContentBlock {
  id: string;
  type:
    | 'heading'
    | 'paragraph'
    | 'quote'
    | 'exercise'
    | 'image'
    | 'summary'
    | 'bullets'
    | 'separator';
  textFa: string;
  titleFa?: string;
  itemsFa?: string[];
  /** Structured/nested list items for `bullets` blocks (takes precedence over `itemsFa` when present) */
  items?: ListItemNode[];
  /** List style for `bullets` blocks (defaults to 'unordered') */
  listStyle?: 'unordered' | 'ordered';
  /** Custom starting number for ordered `bullets` blocks (defaults to 1) */
  startNumber?: number;
  /** Digit numbering system for ordered `bullets` blocks (defaults to 'persian') */
  numberingSystem?: NoteNumberingSystem;
  /** Heading hierarchy level for `heading` blocks (defaults to 3) */
  level?: HeadingLevel;
  /** Attribution / source line for `quote` blocks */
  attributionFa?: string;
  /** Decorative style for `separator` blocks (defaults to 'asterism') */
  variant?: SeparatorVariant;
  /** Inline structured footnote/endnote references within `textFa` */
  noteRefs?: NoteReference[];
  imageUrl?: string;
  captionFa?: string;
  /** Accessible alt text for `image` blocks */
  altFa?: string;
  /** Optional CSS aspect ratio hint (e.g. '16/9' or '4/3') for `image` blocks */
  aspectRatio?: string;
  /** Image fit behavior (defaults to 'contain' to preserve aspect ratio without cropping) */
  fit?: 'contain' | 'cover';
  /** Offset in the original block.textFa when split across pages in Paged Mode */
  sourceStartOffset?: number;
  /** Stable React key for split slices */
  sliceKey?: string;
  /** Running ordered-list starting number when a list block is split across pages */
  sliceStartNumber?: number;
  /** True when this block slice continues onto the next page */
  continuesNext?: boolean;
  /** True when this block slice is a continuation from the previous page */
  isContinuation?: boolean;
}

export interface BookChapter {
  id: string;
  index: number;
  titleFa: string;
  subtitleFa: string;
  readingMinutes: number;
  isSample: boolean;
  /** Optional explicit chapter badge override (e.g. 'پیش‌گفتار', 'مقدمه', 'قانون ۱') */
  badgeFa?: string;
  blocks: BookContentBlock[];
}

export interface BookManuscript {
  bookId: string;
  schemaVersion?: '1.0' | '2.0';
  revision?: string;
  totalSampleChapters: number;
  pdfUrl?: string;
  notes?: BookNote[];
  chapters: BookChapter[];
}

export interface ResolvedThemeTokens {
  bg: string;
  surface: string;
  surfaceElevated: string;
  ink: string;
  muted: string;
  border: string;
  accent: string;
  accentInk: string;
  accentSoft: string;
  isDark: boolean;
  contrastRatio: number;
}

export const READER_FONT_OPTIONS: Array<{
  id: ReaderFontId;
  labelFa: string;
  subtitleFa: string;
  cssFamily: string;
}> = [
  {
    id: 'vazirmatn',
    labelFa: 'وزیرمتن',
    subtitleFa: 'مدرن و شفاف',
    cssFamily: "'Vazirmatn', 'Tahoma', system-ui, sans-serif",
  },
  {
    id: 'amiri',
    labelFa: 'امیری',
    subtitleFa: 'نسخ ادبی و کتابی',
    cssFamily: "'Amiri', 'Vazirmatn', Georgia, serif",
  },
  {
    id: 'noto-naskh',
    labelFa: 'نوتو نسخ',
    subtitleFa: 'چاپی و خوانا',
    cssFamily: "'Noto Naskh Arabic', 'Vazirmatn', serif",
  },
  {
    id: 'rubik',
    labelFa: 'روبیک',
    subtitleFa: 'نرم و معاصر',
    cssFamily: "'Rubik', 'Vazirmatn', system-ui, sans-serif",
  },
];

export const READER_THEME_PRESETS: Array<{
  id: Exclude<ReaderThemePreset, 'custom'>;
  labelFa: string;
  bg: string;
  surface: string;
  surfaceElevated: string;
  ink: string;
  muted: string;
  border: string;
  accent: string;
  accentInk: string;
  isDark: boolean;
}> = [
  {
    id: 'obsidian',
    labelFa: 'شبِ آبسیدین',
    bg: '#0B0B0A',
    surface: '#141412',
    surfaceElevated: '#1C1C19',
    ink: '#ECEBE6',
    muted: '#9A9890',
    border: 'rgba(236, 235, 230, 0.14)',
    accent: '#FFD400',
    accentInk: '#080808',
    isDark: true,
  },
  {
    id: 'sepia',
    labelFa: 'کاغذ گرم',
    bg: '#F5EFE2',
    surface: '#EBE3D2',
    surfaceElevated: '#E2D8C3',
    ink: '#2B241B',
    muted: '#6D604E',
    border: 'rgba(43, 36, 27, 0.14)',
    accent: '#9A6B16',
    accentInk: '#FBF9F5',
    isDark: false,
  },
  {
    id: 'paper',
    labelFa: 'روزِ روشن',
    bg: '#FBFBF9',
    surface: '#F2F1EC',
    surfaceElevated: '#E8E6DF',
    ink: '#171717',
    muted: '#666660',
    border: 'rgba(23, 23, 23, 0.12)',
    accent: '#A16207',
    accentInk: '#FFFFFF',
    isDark: false,
  },
  {
    id: 'slate',
    labelFa: 'سرمه‌ای آرام',
    bg: '#11161D',
    surface: '#18202A',
    surfaceElevated: '#212B38',
    ink: '#E2E8F0',
    muted: '#94A3B8',
    border: 'rgba(226, 232, 240, 0.14)',
    accent: '#F5B700',
    accentInk: '#0B1016',
    isDark: true,
  },
];

export const HIGHLIGHT_COLORS: Record<
  HighlightColorId,
  {
    labelFa: string;
    swatch: string;
    darkBg: string;
    lightBg: string;
    border: string;
  }
> = {
  gold: {
    labelFa: 'طلایی',
    swatch: '#FFD400',
    darkBg: 'rgba(255, 212, 0, 0.24)',
    lightBg: 'rgba(255, 212, 0, 0.36)',
    border: '#D9A700',
  },
  sage: {
    labelFa: 'سبز',
    swatch: '#34D399',
    darkBg: 'rgba(52, 211, 153, 0.22)',
    lightBg: 'rgba(52, 211, 153, 0.30)',
    border: '#10B981',
  },
  sky: {
    labelFa: 'آبی',
    swatch: '#60A5FA',
    darkBg: 'rgba(96, 165, 250, 0.24)',
    lightBg: 'rgba(96, 165, 250, 0.30)',
    border: '#3B82F6',
  },
  rose: {
    labelFa: 'مرجانی',
    swatch: '#FB7185',
    darkBg: 'rgba(251, 113, 133, 0.24)',
    lightBg: 'rgba(251, 113, 133, 0.30)',
    border: '#F43F5E',
  },
};

export const MEASURE_WIDTH_PX: Record<ReaderMeasure, number> = {
  narrow: 560,
  standard: 680,
  wide: 840,
};

export const DEFAULT_READER_PREFS: ReaderPreferences = {
  fontFamily: 'vazirmatn',
  fontSizePx: 18,
  lineHeight: 1.85,
  measure: 'standard',
  textAlign: 'right',
  layoutMode: 'scroll',
  themePreset: 'obsidian',
  customColors: {
    background: '#161412',
    text: '#F2ECE1',
    accent: '#FFD400',
  },
  brightness: 1,
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function isValidHexColor(hex: string): boolean {
  return HEX_COLOR_RE.test(hex);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = isValidHexColor(hex) ? hex.slice(1) : '000000';
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixHex(baseHex: string, mixWithHex: string, weight: number): string {
  const [r1, g1, b1] = hexToRgb(baseHex);
  const [r2, g2, b2] = hexToRgb(mixWithHex);
  const w = Math.max(0, Math.min(1, weight));
  return rgbToHex(r1 + (r2 - r1) * w, g1 + (g2 - g1) * w, b1 + (b2 - b1) * w);
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function computeContrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function getFontCssFamily(fontId: ReaderFontId): string {
  return (
    READER_FONT_OPTIONS.find((f) => f.id === fontId)?.cssFamily ??
    READER_FONT_OPTIONS[0].cssFamily
  );
}

export function resolveReaderTheme(prefs: ReaderPreferences): ResolvedThemeTokens {
  if (prefs.themePreset !== 'custom') {
    const preset =
      READER_THEME_PRESETS.find((t) => t.id === prefs.themePreset) ?? READER_THEME_PRESETS[0];
    const [ar, ag, ab] = hexToRgb(preset.accent);
    return {
      bg: preset.bg,
      surface: preset.surface,
      surfaceElevated: preset.surfaceElevated,
      ink: preset.ink,
      muted: preset.muted,
      border: preset.border,
      accent: preset.accent,
      accentInk: preset.accentInk,
      accentSoft: `rgba(${ar}, ${ag}, ${ab}, 0.16)`,
      isDark: preset.isDark,
      contrastRatio: computeContrastRatio(preset.bg, preset.ink),
    };
  }

  const bg = isValidHexColor(prefs.customColors.background)
    ? prefs.customColors.background
    : DEFAULT_READER_PREFS.customColors.background;
  const ink = isValidHexColor(prefs.customColors.text)
    ? prefs.customColors.text
    : DEFAULT_READER_PREFS.customColors.text;
  const accent = isValidHexColor(prefs.customColors.accent)
    ? prefs.customColors.accent
    : DEFAULT_READER_PREFS.customColors.accent;

  const isDark = relativeLuminance(bg) < 0.35;
  const surface = mixHex(bg, isDark ? '#FFFFFF' : '#000000', isDark ? 0.06 : 0.05);
  const surfaceElevated = mixHex(bg, isDark ? '#FFFFFF' : '#000000', isDark ? 0.11 : 0.09);
  const muted = mixHex(ink, bg, 0.38);
  const [ir, ig, ib] = hexToRgb(ink);
  const [ar, ag, ab] = hexToRgb(accent);
  const accentInk = relativeLuminance(accent) > 0.42 ? '#080808' : '#FFFFFF';

  return {
    bg,
    surface,
    surfaceElevated,
    ink,
    muted,
    border: `rgba(${ir}, ${ig}, ${ib}, 0.16)`,
    accent,
    accentInk,
    accentSoft: `rgba(${ar}, ${ag}, ${ab}, 0.18)`,
    isDark,
    contrastRatio: computeContrastRatio(bg, ink),
  };
}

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

export interface PagedChapterSlice {
  pageIndex: number;
  showChapterHeader: boolean;
  blocks: BookContentBlock[];
}

export interface PaginateOptions {
  viewportWidth: number;
  viewportHeight: number;
  stageWidth?: number;
  stageHeight?: number;
  fontSizePx: number;
  lineHeight: number;
  measurePx: number;
  fontCss?: string;
}

interface MeasuredLineSpan {
  start: number;
  end: number;
}

let cachedMeasureCtx: CanvasRenderingContext2D | null | undefined;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (cachedMeasureCtx !== undefined) return cachedMeasureCtx;
  if (typeof document === 'undefined') {
    cachedMeasureCtx = null;
    return null;
  }
  try {
    const canvas = document.createElement('canvas');
    cachedMeasureCtx = canvas.getContext('2d');
  } catch {
    cachedMeasureCtx = null;
  }
  return cachedMeasureCtx;
}

const NARROW_FA_CHARS = new Set([
  ' ',
  '‌',
  'ا',
  'آ',
  'أ',
  'إ',
  'ل',
  'د',
  'ذ',
  'ر',
  'ز',
  'ژ',
  'و',
  'ؤ',
  '۱',
  '.',
  '،',
  '؛',
  ':',
  '!',
  '(',
  ')',
  '«',
  '»',
]);

const WIDE_FA_CHARS = new Set(['ش', 'س', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ک', 'گ', 'م', 'ث']);

function estimateTextWidthPx(
  text: string,
  fontSizePx: number,
  fontCss?: string,
  fontWeight: string = '400'
): number {
  const ctx = getMeasureContext();
  if (ctx) {
    ctx.font = `${fontWeight} ${fontSizePx}px ${fontCss || "'Vazirmatn', sans-serif"}`;
    return ctx.measureText(text).width;
  }

  let units = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (NARROW_FA_CHARS.has(ch)) units += 0.34;
    else if (WIDE_FA_CHARS.has(ch)) units += 0.58;
    else units += 0.49;
  }
  const weightBoost = fontWeight === '800' || fontWeight === '700' ? 1.07 : 1;
  return units * fontSizePx * weightBoost;
}

function measureWrappedLines(
  text: string,
  maxWidthPx: number,
  fontSizePx: number,
  fontCss?: string,
  fontWeight: string = '400'
): MeasuredLineSpan[] {
  const trimmed = text.trimEnd();
  if (!trimmed) return [];

  const tokens: Array<{ start: number; end: number }> = [];
  const tokenRe = /\S+/g;
  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(trimmed)) !== null) {
    tokens.push({ start: match.index, end: match.index + match[0].length });
  }
  if (tokens.length === 0) return [];

  // 4% horizontal safety margin prevents unexpected extra wraps due to browser shaping/kerning
  const safeWidth = Math.max(120, maxWidthPx * 0.96);
  const lines: MeasuredLineSpan[] = [];
  let lineStart = tokens[0].start;
  let lineEnd = tokens[0].end;

  for (let i = 1; i < tokens.length; i++) {
    const nextToken = tokens[i];
    const candidate = trimmed.slice(lineStart, nextToken.end);
    const width = estimateTextWidthPx(candidate, fontSizePx, fontCss, fontWeight);
    if (width <= safeWidth) {
      lineEnd = nextToken.end;
    } else {
      lines.push({ start: lineStart, end: lineEnd });
      lineStart = nextToken.start;
      lineEnd = nextToken.end;
    }
  }
  lines.push({ start: lineStart, end: lineEnd });
  return lines;
}

const SENTENCE_ENDERS = new Set(['.', '؟', '!', '؛']);
const CLAUSE_BREAKERS = new Set(['،', '—', ':']);

/**
 * Finds a natural split offset within a paragraph so the current page fills as much
 * vertical space as possible while ending and starting cleanly (sentence -> clause -> word).
 */
function findNaturalSplitOffset(
  text: string,
  lines: MeasuredLineSpan[],
  maxLinesThatFit: number
): number | null {
  if (lines.length <= maxLinesThatFit) return null;
  if (maxLinesThatFit < 2) return 0;

  // Avoid leaving a 1-line widow on the next page when we can pull 1 line down cleanly
  let targetLines = Math.min(maxLinesThatFit, lines.length - 1);
  if (lines.length - targetLines === 1 && targetLines >= 3) {
    targetLines -= 1;
  }

  const hardEnd = lines[targetLines - 1].end;
  const remainingAfterHard = text.slice(hardEnd).trim();
  if (remainingAfterHard.length < 18) return null;

  // Priority 1: End on a complete sentence near the bottom of the page (keep >= 68% of available lines)
  const sentenceMinLineIdx = Math.max(1, Math.ceil(targetLines * 0.68) - 1);
  const sentenceMinOffset = lines[sentenceMinLineIdx].start;
  for (let idx = hardEnd - 1; idx >= sentenceMinOffset; idx--) {
    const ch = text[idx];
    const afterChar = text[idx + 1] ?? '';
    const isEndAfterPunct =
      SENTENCE_ENDERS.has(ch) &&
      (afterChar === '' || /\s/.test(afterChar) || afterChar === '»' || afterChar === ')');
    if (isEndAfterPunct) {
      let splitAt = idx + 1;
      if (text[splitAt] === '»' || text[splitAt] === ')') {
        splitAt += 1;
      }
      const tail = text.slice(splitAt).trim();
      if (tail.length >= 24) {
        return splitAt;
      }
    }
  }

  // Priority 2: End on a comma / clause boundary in the last ~1.5 lines
  const clauseMinLineIdx = Math.max(1, targetLines - 2);
  const clauseMinOffset = lines[clauseMinLineIdx].start;
  for (let idx = hardEnd - 1; idx >= clauseMinOffset; idx--) {
    const ch = text[idx];
    const afterChar = text[idx + 1] ?? '';
    if (CLAUSE_BREAKERS.has(ch) && (afterChar === '' || /\s/.test(afterChar))) {
      const splitAt = idx + 1;
      const tail = text.slice(splitAt).trim();
      if (tail.length >= 24) {
        return splitAt;
      }
    }
  }

  // Priority 3: Exact last fitting word boundary (fills the page completely with no mid-word split)
  return hardEnd;
}

function parseAspectRatioValue(aspectRatio?: string): number | null {
  if (!aspectRatio) return null;
  const parts = aspectRatio.split('/').map((p) => Number(p.trim()));
  if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1]) && parts[0] > 0 && parts[1] > 0) {
    return parts[0] / parts[1];
  }
  const single = Number(aspectRatio.trim());
  if (Number.isFinite(single) && single > 0) return single;
  return null;
}

function getBlockListNodes(block: BookContentBlock): ListItemNode[] {
  if (block.items && block.items.length > 0) return block.items;
  return (block.itemsFa ?? []).map((textFa) => ({ textFa }));
}

function partitionNoteRefsForSplit(
  noteRefs: NoteReference[] | undefined,
  baseOffset: number,
  splitOffset: number,
  headLength: number
): { headNoteRefs?: NoteReference[]; tailNoteRefs?: NoteReference[] } {
  if (!noteRefs || noteRefs.length === 0) {
    return {};
  }
  const splitAbsolute = baseOffset + splitOffset;
  const headMaxAbsolute = baseOffset + headLength;
  const headNoteRefs: NoteReference[] = [];
  const tailNoteRefs: NoteReference[] = [];

  for (const ref of noteRefs) {
    if (ref.offset <= splitAbsolute) {
      headNoteRefs.push({
        ...ref,
        offset: Math.min(headMaxAbsolute, ref.offset),
      });
    } else {
      tailNoteRefs.push(ref);
    }
  }

  return {
    headNoteRefs: headNoteRefs.length > 0 ? headNoteRefs : undefined,
    tailNoteRefs: tailNoteRefs.length > 0 ? tailNoteRefs : undefined,
  };
}

/**
 * Dynamically paginates chapter blocks into balanced, full viewport pages using live
 * typography measurements, keep-with-next heading protection, and natural paragraph splitting.
 */
export function paginateChapterBlocks(
  blocks: BookContentBlock[],
  opts: PaginateOptions
): PagedChapterSlice[] {
  const isMobile = opts.viewportWidth < 768;
  const horizontalPadding = isMobile ? 56 : 80;
  const stageW = opts.stageWidth ?? opts.viewportWidth;
  const stageH =
    opts.stageHeight ?? Math.max(300, opts.viewportHeight - (isMobile ? 132 : 124));

  const effectiveWidth = Math.max(220, Math.min(opts.measurePx, stageW - horizontalPadding));
  const verticalPadding = isMobile ? 28 : 68;
  const pageHeightBudget = Math.max(260, stageH - verticalPadding);
  const linePx = opts.fontSizePx * opts.lineHeight;
  const headerCostPx = isMobile ? 88 : 132;

  const measureListNodesHeight = (
    items: ListItemNode[],
    baseWidth: number,
    itemFontSize: number,
    itemLinePx: number,
    itemGapPx: number,
    depth = 0
  ): number => {
    const indentPx = depth * 22;
    const width = Math.max(150, baseWidth - indentPx);
    let total = 0;
    for (const item of items) {
      const lines = measureWrappedLines(item.textFa, width, itemFontSize, opts.fontCss);
      total += Math.max(1, lines.length) * itemLinePx + itemGapPx;
      if (item.children && item.children.length > 0) {
        total +=
          6 +
          measureListNodesHeight(
            item.children,
            baseWidth,
            itemFontSize * 0.96,
            itemLinePx * 0.96,
            Math.max(4, itemGapPx - 2),
            depth + 1
          );
      }
    }
    return total;
  };

  const measureBlockHeight = (block: BookContentBlock, isTopOfPage: boolean): number => {
    if (block.type === 'separator') {
      return isTopOfPage ? 24 : 38;
    }

    if (block.type === 'image') {
      const maxImgH = isMobile ? 280 : 380;
      const ratio = parseAspectRatioValue(block.aspectRatio);
      const estimatedImgH = ratio ? Math.round(effectiveWidth / ratio) : Math.round(effectiveWidth * 0.62);
      const imgH = Math.max(140, Math.min(maxImgH, estimatedImgH));
      const captionLines = block.captionFa
        ? Math.max(1, measureWrappedLines(block.captionFa, effectiveWidth - 32, 12, opts.fontCss).length)
        : 0;
      const captionH = captionLines > 0 ? captionLines * 20 + 24 : 0;
      return imgH + captionH + (isTopOfPage ? 16 : 32);
    }

    if (block.type === 'heading') {
      const level = block.level ?? 3;
      const scale = level === 2 ? 1.28 : level === 4 ? 1.04 : 1.16;
      const headingSize = opts.fontSizePx * scale;
      const lines = measureWrappedLines(block.textFa, effectiveWidth, headingSize, opts.fontCss, '800');
      const lineCount = Math.max(1, lines.length);
      const topGap = level === 2 ? 42 : level === 4 ? 24 : 34;
      return lineCount * (headingSize * 1.38) + (isTopOfPage ? 14 : topGap);
    }

    if (block.type === 'bullets' || block.type === 'summary') {
      const isSummary = block.type === 'summary';
      const itemFontSize = isSummary ? opts.fontSizePx * 0.86 : opts.fontSizePx * 0.96;
      const itemLinePx = itemFontSize * (isSummary ? 1.68 : 1.78);
      const itemWidth = Math.max(180, effectiveWidth - (isSummary ? 44 : 28));
      const nodes = getBlockListNodes(block);
      const itemsHeight = measureListNodesHeight(
        nodes,
        itemWidth,
        itemFontSize,
        itemLinePx,
        isSummary ? 6 : 8,
        0
      );
      const leadInH =
        !isSummary && !block.isContinuation && block.textFa
          ? Math.max(1, measureWrappedLines(block.textFa, effectiveWidth, itemFontSize, opts.fontCss, '700').length) *
              itemLinePx +
            8
          : 0;
      const titleH = block.titleFa ? 24 : 0;
      const boxChrome = isSummary ? 34 : 14;
      return itemsHeight + leadInH + titleH + boxChrome + (isTopOfPage ? 4 : 16);
    }

    if (block.type === 'quote') {
      const qSize = opts.fontSizePx * 1.02;
      const lines = measureWrappedLines(block.textFa, effectiveWidth, qSize, opts.fontCss, '700');
      const attrH =
        !block.continuesNext && block.attributionFa
          ? Math.max(
              1,
              measureWrappedLines(block.attributionFa, effectiveWidth - 20, opts.fontSizePx * 0.85, opts.fontCss).length
            ) *
              (opts.fontSizePx * 0.85 * 1.5) +
            12
          : 0;
      return Math.max(1, lines.length) * (qSize * 1.7) + attrH + (isTopOfPage ? 32 : 46);
    }

    if (block.type === 'exercise') {
      const exSize = opts.fontSizePx * 0.95;
      const lines = measureWrappedLines(block.textFa, Math.max(180, effectiveWidth - 40), exSize, opts.fontCss);
      return Math.max(1, lines.length) * (exSize * 1.9) + (block.titleFa ? 96 : 74);
    }

    const lines = measureWrappedLines(block.textFa, effectiveWidth, opts.fontSizePx, opts.fontCss);
    return Math.max(1, lines.length) * linePx + 16;
  };

  const pages: PagedChapterSlice[] = [];
  let currentBlocks: BookContentBlock[] = [];
  let usedHeight = headerCostPx;
  let isFirstPage = true;

  const flushPage = () => {
    if (currentBlocks.length === 0 && !isFirstPage) return;
    pages.push({
      pageIndex: pages.length,
      showChapterHeader: isFirstPage,
      blocks: currentBlocks,
    });
    isFirstPage = false;
    currentBlocks = [];
    usedHeight = 0;
  };

  const queue: BookContentBlock[] = [...blocks];
  let qIdx = 0;

  while (qIdx < queue.length) {
    const block = queue[qIdx];
    const isTopOfPage = currentBlocks.length === 0 && !isFirstPage;

    // 1. HEADING: Never leave an orphaned heading at the bottom of a page
    if (block.type === 'heading') {
      const headingH = measureBlockHeight(block, isTopOfPage);
      const nextBlock = queue[qIdx + 1];
      let minCompanionH = 0;
      if (nextBlock) {
        if (nextBlock.type === 'paragraph') {
          const nextFullH = measureBlockHeight(nextBlock, false);
          minCompanionH = Math.min(nextFullH, Math.ceil(2.2 * linePx) + 16);
        } else {
          const nextFullH = measureBlockHeight(nextBlock, false);
          minCompanionH = Math.min(nextFullH, 160);
        }
      }

      if (currentBlocks.length > 0 && usedHeight + headingH + minCompanionH > pageHeightBudget) {
        flushPage();
        continue;
      }

      currentBlocks.push(block);
      usedHeight += headingH;
      qIdx += 1;
      continue;
    }

    // 2. PARAGRAPH: Fill the page as much as possible, splitting at sentence/clause/word boundaries
    if (block.type === 'paragraph') {
      const lines = measureWrappedLines(block.textFa, effectiveWidth, opts.fontSizePx, opts.fontCss);
      const paraHeight = Math.max(1, lines.length) * linePx + 16;

      if (usedHeight + paraHeight <= pageHeightBudget) {
        currentBlocks.push(block);
        usedHeight += paraHeight;
        qIdx += 1;
        continue;
      }

      const remainingPx = pageHeightBudget - usedHeight;
      const availLines = Math.floor((remainingPx - 6) / linePx);
      const onlyHasHeading =
        currentBlocks.length === 1 && currentBlocks[0].type === 'heading';

      // If fewer than 2 lines fit and we're not anchoring a heading on an empty page, move cleanly to next page
      if (availLines < 2 && currentBlocks.length > 0 && !onlyHasHeading) {
        flushPage();
        continue;
      }

      const maxLinesForSlice =
        currentBlocks.length === 0
          ? Math.max(2, Math.floor((pageHeightBudget - 8) / linePx))
          : Math.max(2, availLines);

      const splitOffset = findNaturalSplitOffset(block.textFa, lines, maxLinesForSlice);

      if (splitOffset === null) {
        // Entire paragraph fits on a fresh page (or barely overflows by <18 chars)
        if (currentBlocks.length > 0 && !onlyHasHeading && usedHeight + paraHeight > pageHeightBudget + 18) {
          flushPage();
          continue;
        }
        currentBlocks.push(block);
        usedHeight += paraHeight;
        qIdx += 1;
        continue;
      }

      if (splitOffset === 0) {
        if (currentBlocks.length > 0 && !onlyHasHeading) {
          flushPage();
          continue;
        }
        currentBlocks.push(block);
        usedHeight += paraHeight;
        qIdx += 1;
        continue;
      }

      const baseOffset = block.sourceStartOffset ?? 0;
      const headText = block.textFa.slice(0, splitOffset).trimEnd();
      let tailStart = splitOffset;
      while (tailStart < block.textFa.length && /\s/.test(block.textFa[tailStart])) {
        tailStart += 1;
      }
      const tailText = block.textFa.slice(tailStart);

      if (!tailText) {
        currentBlocks.push(block);
        usedHeight += paraHeight;
        qIdx += 1;
        continue;
      }

      const { headNoteRefs, tailNoteRefs } = partitionNoteRefsForSplit(
        block.noteRefs,
        baseOffset,
        splitOffset,
        headText.length
      );

      const headSlice: BookContentBlock = {
        ...block,
        textFa: headText,
        noteRefs: headNoteRefs,
        sourceStartOffset: baseOffset,
        sliceKey: `${block.id}@${baseOffset}`,
        continuesNext: true,
      };
      const tailSlice: BookContentBlock = {
        ...block,
        textFa: tailText,
        noteRefs: tailNoteRefs,
        sourceStartOffset: baseOffset + tailStart,
        sliceKey: `${block.id}@${baseOffset + tailStart}`,
        isContinuation: true,
      };

      currentBlocks.push(headSlice);
      flushPage();
      queue.splice(qIdx + 1, 0, tailSlice);
      qIdx += 1;
      continue;
    }

    // 3. BULLETS (ordered/unordered/nested): Split cleanly between top-level items while preserving ordered numbering
    if (block.type === 'bullets') {
      const hasStructuredItems = Boolean(block.items && block.items.length > 0);
      const listNodes = getBlockListNodes(block);
      if (listNodes.length >= 4) {
        const fullH = measureBlockHeight(block, isTopOfPage);
        if (usedHeight + fullH <= pageHeightBudget) {
          currentBlocks.push(block);
          usedHeight += fullH;
          qIdx += 1;
          continue;
        }

        const itemFontSize = opts.fontSizePx * 0.96;
        const itemLinePx = itemFontSize * 1.78;
        const itemWidth = Math.max(180, effectiveWidth - 28);
        const leadInH =
          !block.isContinuation && block.textFa
            ? Math.max(1, measureWrappedLines(block.textFa, effectiveWidth, itemFontSize, opts.fontCss, '700').length) *
                itemLinePx +
              8
            : 0;
        const remainingPx = pageHeightBudget - usedHeight - leadInH - (isTopOfPage ? 20 : 32);
        let accH = 0;
        let fitCount = 0;
        for (const node of listNodes) {
          const h = measureListNodesHeight([node], itemWidth, itemFontSize, itemLinePx, 8, 0);
          if (accH + h <= remainingPx) {
            accH += h;
            fitCount += 1;
          } else {
            break;
          }
        }

        const minHeadItems = currentBlocks.length === 0 ? 1 : 2;
        const minTailItems = currentBlocks.length === 0 ? 1 : 2;
        if (fitCount >= minHeadItems && listNodes.length - fitCount >= minTailItems) {
          const currentStartNum = block.sliceStartNumber ?? block.startNumber ?? 1;
          const nextStartNum = currentStartNum + fitCount;
          const headSlice: BookContentBlock = {
            ...block,
            ...(hasStructuredItems
              ? { items: block.items!.slice(0, fitCount) }
              : { itemsFa: block.itemsFa!.slice(0, fitCount) }),
            sliceStartNumber: currentStartNum,
            sliceKey: `${block.id}@items${currentStartNum}`,
            continuesNext: true,
          };
          const tailSlice: BookContentBlock = {
            ...block,
            ...(hasStructuredItems
              ? { items: block.items!.slice(fitCount) }
              : { itemsFa: block.itemsFa!.slice(fitCount) }),
            sliceStartNumber: nextStartNum,
            sliceKey: `${block.id}@items${nextStartNum}`,
            isContinuation: true,
          };
          currentBlocks.push(headSlice);
          flushPage();
          queue.splice(qIdx + 1, 0, tailSlice);
          qIdx += 1;
          continue;
        }
      }
    }

    // 3b. LONG QUOTE: If current page is still under half full, split long quotes cleanly rather than leaving a tiny stub page
    if (block.type === 'quote') {
      const qSize = opts.fontSizePx * 1.02;
      const qLinePx = qSize * 1.7;
      const qLines = measureWrappedLines(block.textFa, effectiveWidth, qSize, opts.fontCss, '700');
      const fullH = measureBlockHeight(block, isTopOfPage);

      if (usedHeight + fullH <= pageHeightBudget) {
        currentBlocks.push(block);
        usedHeight += fullH;
        qIdx += 1;
        continue;
      }

      if (currentBlocks.length > 0 && usedHeight < pageHeightBudget * 0.55) {
        const remainingPx = pageHeightBudget - usedHeight - 46;
        const availLines = Math.floor(remainingPx / qLinePx);
        if (availLines >= 2) {
          const splitOffset = findNaturalSplitOffset(block.textFa, qLines, availLines);
          if (splitOffset && splitOffset > 0) {
            const baseOffset = block.sourceStartOffset ?? 0;
            const headText = block.textFa.slice(0, splitOffset).trimEnd();
            let tailStart = splitOffset;
            while (tailStart < block.textFa.length && /\s/.test(block.textFa[tailStart])) {
              tailStart += 1;
            }
            const tailText = block.textFa.slice(tailStart);
            if (tailText) {
              const { headNoteRefs, tailNoteRefs } = partitionNoteRefsForSplit(
                block.noteRefs,
                baseOffset,
                splitOffset,
                headText.length
              );
              currentBlocks.push({
                ...block,
                textFa: headText,
                noteRefs: headNoteRefs,
                sourceStartOffset: baseOffset,
                sliceKey: `${block.id}@${baseOffset}`,
                continuesNext: true,
              });
              flushPage();
              queue.splice(qIdx + 1, 0, {
                ...block,
                textFa: tailText,
                noteRefs: tailNoteRefs,
                sourceStartOffset: baseOffset + tailStart,
                sliceKey: `${block.id}@${baseOffset + tailStart}`,
                isContinuation: true,
              });
              qIdx += 1;
              continue;
            }
          }
        }
      }
    }

    // 4. COHESIVE BLOCKS (image, summary, short quote, exercise, short bullets, separator)
    const blockH = measureBlockHeight(block, isTopOfPage);
    const onlyHasHeading =
      currentBlocks.length === 1 && currentBlocks[0].type === 'heading';

    if (currentBlocks.length > 0 && !onlyHasHeading && usedHeight + blockH > pageHeightBudget) {
      flushPage();
      continue;
    }

    currentBlocks.push(block);
    usedHeight += blockH;
    qIdx += 1;
  }

  if (currentBlocks.length > 0 || pages.length === 0) {
    pages.push({
      pageIndex: pages.length,
      showChapterHeader: isFirstPage,
      blocks: currentBlocks,
    });
  }

  return pages;
}

export interface ReadingAnchor {
  chapterId: string;
  blockId: string;
  offset: number;
  fallbackRatio: number;
}

export function extractReadingAnchorFromPage(
  chapterId: string,
  pages: PagedChapterSlice[],
  pageIndex: number
): ReadingAnchor | null {
  if (pages.length === 0) return null;
  const clampedIdx = Math.max(0, Math.min(pages.length - 1, pageIndex));
  const firstBlock = pages[clampedIdx]?.blocks[0];
  if (!firstBlock) return null;
  return {
    chapterId,
    blockId: firstBlock.id,
    offset: firstBlock.sourceStartOffset ?? 0,
    fallbackRatio: pages.length > 1 ? clampedIdx / (pages.length - 1) : 0,
  };
}

export function resolveAnchorPageIndex(
  pages: PagedChapterSlice[],
  anchor: ReadingAnchor | null
): number {
  if (pages.length === 0) return 0;
  if (!anchor) return 0;

  let bestBlockMatchIdx = -1;
  let bestOffsetDiff = Number.POSITIVE_INFINITY;

  for (let i = 0; i < pages.length; i++) {
    for (const block of pages[i].blocks) {
      if (block.id !== anchor.blockId) continue;
      const start = block.sourceStartOffset ?? 0;
      const end = start + block.textFa.length;
      if (anchor.offset >= start && anchor.offset <= end) {
        return i;
      }
      const diff = Math.abs(anchor.offset - start);
      if (diff < bestOffsetDiff) {
        bestOffsetDiff = diff;
        bestBlockMatchIdx = i;
      }
    }
  }

  if (bestBlockMatchIdx >= 0) {
    return bestBlockMatchIdx;
  }

  const clampedRatio = Math.max(0, Math.min(1, anchor.fallbackRatio));
  return Math.max(0, Math.min(pages.length - 1, Math.round(clampedRatio * (pages.length - 1))));
}

export interface PaginationCacheContext {
  bookId?: string;
  revision?: string;
}

function computeChapterContentFingerprint(chapter: Pick<BookChapter, 'id' | 'blocks'>): string {
  let hash = 2166136261;
  const mix = (n: number) => {
    hash ^= n;
    hash = Math.imul(hash, 16777619);
  };
  const mixStr = (s: string) => {
    for (let i = 0; i < s.length; i++) {
      mix(s.charCodeAt(i));
    }
  };

  mix(chapter.blocks.length);
  for (let i = 0; i < chapter.blocks.length; i++) {
    const b = chapter.blocks[i];
    mixStr(b.id);
    mixStr(b.type);
    mix(b.textFa.length);
    if (b.textFa.length > 0) {
      mix(b.textFa.charCodeAt(0));
      mix(b.textFa.charCodeAt(b.textFa.length - 1));
    }
    if (b.level) mix(b.level);
    if (b.startNumber) mix(b.startNumber);
    if (b.itemsFa) mix(b.itemsFa.length);
    if (b.items) mix(b.items.length);
    if (b.noteRefs) mix(b.noteRefs.length);
    if (b.attributionFa) mix(b.attributionFa.length);
  }
  return (hash >>> 0).toString(36);
}

export function buildPaginationCacheKey(
  chapter: Pick<BookChapter, 'id' | 'blocks'>,
  opts: PaginateOptions,
  fontsLoadedTick = 0,
  context?: PaginationCacheContext
): string {
  const stageW = opts.stageWidth ?? opts.viewportWidth;
  const stageH = opts.stageHeight ?? opts.viewportHeight;
  const contentFingerprint = context?.revision
    ? `rev:${context.revision}`
    : `fp:${computeChapterContentFingerprint(chapter)}`;
  return [
    context?.bookId ?? '',
    contentFingerprint,
    chapter.id,
    chapter.blocks.length,
    opts.viewportWidth,
    opts.viewportHeight,
    stageW,
    stageH,
    opts.fontSizePx,
    opts.lineHeight,
    opts.measurePx,
    opts.fontCss ?? '',
    fontsLoadedTick,
  ].join('|');
}

export interface PaginationCacheStats {
  hits: number;
  misses: number;
  size: number;
}

/**
 * Bounded LRU cache for active-chapter pagination results.
 * Keyed on bookId, manuscript revision / content fingerprint, chapter ID, and layout metrics
 * so theme/brightness/bookmark/highlight/search changes never trigger re-pagination while
 * cross-book or edited-manuscript collisions remain impossible.
 */
export class ChapterPaginationCache {
  private readonly maxEntries: number;
  private readonly cache = new Map<string, PagedChapterSlice[]>();
  private hitsCount = 0;
  private missesCount = 0;

  constructor(maxEntries = 32) {
    this.maxEntries = Math.max(1, maxEntries);
  }

  getOrPaginate(
    chapter: Pick<BookChapter, 'id' | 'blocks'>,
    opts: PaginateOptions,
    fontsLoadedTick = 0,
    paginator: (
      blocks: BookContentBlock[],
      options: PaginateOptions
    ) => PagedChapterSlice[] = paginateChapterBlocks,
    context?: PaginationCacheContext
  ): PagedChapterSlice[] {
    const key = buildPaginationCacheKey(chapter, opts, fontsLoadedTick, context);
    const existing = this.cache.get(key);
    if (existing) {
      this.cache.delete(key);
      this.cache.set(key, existing);
      this.hitsCount += 1;
      return existing;
    }

    const pages = paginator(chapter.blocks, opts);
    this.cache.set(key, pages);
    this.missesCount += 1;

    if (this.cache.size > this.maxEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) {
        this.cache.delete(oldestKey);
      }
    }

    return pages;
  }

  getStats(): PaginationCacheStats {
    return {
      hits: this.hitsCount,
      misses: this.missesCount,
      size: this.cache.size,
    };
  }

  clear(): void {
    this.cache.clear();
    this.hitsCount = 0;
    this.missesCount = 0;
  }
}

export function calculateBookPercent(
  chapterIndex: number,
  totalChapters: number,
  ratioInChapter: number
): number {
  if (totalChapters <= 0) return 0;
  const clampedRatio = Math.max(0, Math.min(1, ratioInChapter));
  const raw = ((chapterIndex + clampedRatio) / totalChapters) * 100;
  return Math.max(1, Math.min(100, Math.round(raw)));
}
