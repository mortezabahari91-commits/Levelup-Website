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
