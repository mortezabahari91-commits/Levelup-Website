import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookMarked,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  CornerUpRight,
  Download,
  List,
  Loader2,
  Lock,
  RotateCcw,
  Search,
  Settings,
  ShoppingBag,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import type { Product, Speaker } from '../../data/catalog';
import { getCachedBookManuscript, loadBookManuscript } from '../../data/books';
import { formatToman, toPersianDigits } from '../../utils/catalog';
import {
  ChapterPaginationCache,
  HIGHLIGHT_COLORS,
  MEASURE_WIDTH_PX,
  buildNoteBacklinkIndex,
  buildNoteIndex,
  calculateBookPercent,
  extractReadingAnchorFromPage,
  formatChapterBadgeFa,
  formatNoteMarkerLabel,
  getFontCssFamily,
  resolveAnchorPageIndex,
  resolveReaderTheme,
  splitMixedDirectionRuns,
  type BookContentBlock,
  type BookManuscript,
  type BookProgressRecord,
  type HighlightColorId,
  type PagedChapterSlice,
  type ReaderBookmark,
  type ReaderHighlight,
  type ReaderPreferences,
  type ReadingAnchor,
} from '../../utils/reader';
import { AnnotatedProseBlock } from './AnnotatedProseBlock';
import { ReaderAppearancePanel } from './ReaderAppearancePanel';
import { ReaderStudyDrawer, type StudyDrawerTab } from './ReaderStudyDrawer';

interface PendingAnnotation {
  chapterId: string;
  blockId: string;
  startOffset: number;
  endOffset: number;
  quoteFa: string;
}

interface ActiveNotePopoverState {
  noteId: string;
  originChapterId: string;
  originBlockId: string;
  originPageIndex: number;
  originScrollRatio: number;
}

interface NoteReturnOriginState {
  chapterId: string;
  blockId: string;
  pageIndex: number;
  scrollRatio: number;
  noteLabelFa: string;
}

interface BookReaderModalProps {
  book: Product | null;
  speaker?: Speaker;
  unlocked: boolean;
  prefs: ReaderPreferences;
  progress?: BookProgressRecord;
  bookmarks: ReaderBookmark[];
  highlights: ReaderHighlight[];
  onChangePrefs: (next: ReaderPreferences) => void;
  onSaveProgress: (record: BookProgressRecord) => void;
  onAddBookmark: (bookmark: Omit<ReaderBookmark, 'id' | 'createdAt'>) => void;
  onRemoveBookmark: (bookmarkId: string) => void;
  onAddHighlight: (highlight: Omit<ReaderHighlight, 'id' | 'createdAt'>) => void;
  onUpdateHighlight: (
    highlightId: string,
    patch: Partial<Pick<ReaderHighlight, 'color' | 'noteFa'>>
  ) => void;
  onRemoveHighlight: (highlightId: string) => void;
  onUnlockCheckout: (book: Product) => void;
  onClose: () => void;
}

const SWATCH_ORDER: HighlightColorId[] = ['gold', 'sage', 'sky', 'rose'];
const EMPTY_PAGES: PagedChapterSlice[] = [];
const LAYOUT_DEBOUNCE_MS = 120;
const SCROLL_PERSIST_THROTTLE_MS = 300;

export function BookReaderModal({
  book,
  speaker,
  unlocked,
  prefs,
  progress,
  bookmarks,
  highlights,
  onChangePrefs,
  onSaveProgress,
  onAddBookmark,
  onRemoveBookmark,
  onAddHighlight,
  onUpdateHighlight,
  onRemoveHighlight,
  onUnlockCheckout,
  onClose,
}: BookReaderModalProps) {
  const [loadedManuscript, setLoadedManuscript] = useState<BookManuscript | undefined>(() =>
    book ? getCachedBookManuscript(book.id) : undefined
  );
  const [loadState, setLoadState] = useState<'idle' | 'loading' | 'ready' | 'error'>(() =>
    !book ? 'idle' : getCachedBookManuscript(book.id) ? 'ready' : 'loading'
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const manuscript = book && loadedManuscript?.bookId === book.id ? loadedManuscript : undefined;
  const chapters = manuscript?.chapters ?? [];

  const [activeChapterId, setActiveChapterId] = useState<string>('');
  const [pageIndex, setPageIndex] = useState<number>(0);
  const [scrollRatio, setScrollRatio] = useState<number>(0);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [studyDrawerOpen, setStudyDrawerOpen] = useState(false);
  const [studyInitialTab, setStudyInitialTab] = useState<StudyDrawerTab>('toc');
  const [searchQuery, setSearchQuery] = useState('');
  const [flashedBlockId, setFlashedBlockId] = useState<string | null>(null);
  const [pendingAnnotation, setPendingAnnotation] = useState<PendingAnnotation | null>(null);
  const [pendingColor, setPendingColor] = useState<HighlightColorId>('gold');
  const [pendingNote, setPendingNote] = useState('');
  const [activeHighlight, setActiveHighlight] = useState<ReaderHighlight | null>(null);
  const [activeHighlightNoteDraft, setActiveHighlightNoteDraft] = useState('');
  const [activeNotePopover, setActiveNotePopover] = useState<ActiveNotePopoverState | null>(null);
  const [noteReturnOrigin, setNoteReturnOrigin] = useState<NoteReturnOriginState | null>(null);
  const [focusedEndnoteId, setFocusedEndnoteId] = useState<string | null>(null);
  const [readerToast, setReaderToast] = useState<string | null>(null);
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 820,
  }));
  const [stageSize, setStageSize] = useState<{ width: number; height: number } | null>(null);
  const [fontsLoadedTick, setFontsLoadedTick] = useState(0);
  const [debouncedLayout, setDebouncedLayout] = useState(() => ({
    viewportWidth: typeof window !== 'undefined' ? window.innerWidth : 1280,
    viewportHeight: typeof window !== 'undefined' ? window.innerHeight : 820,
    stageWidth: undefined as number | undefined,
    stageHeight: undefined as number | undefined,
    fontSizePx: prefs.fontSizePx,
  }));

  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const lastOpenedBookRef = useRef<string | null>(null);
  const pendingScrollRestoreRef = useRef<number | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const paginationCacheRef = useRef<ChapterPaginationCache>(new ChapterPaginationCache(32));
  const readingAnchorRef = useRef<ReadingAnchor | null>(null);
  const prevPaginationRef = useRef<{ chapterId: string; pages: PagedChapterSlice[] } | null>(null);
  const pendingJumpToLastPageRef = useRef<boolean>(false);
  const pendingJumpBlockIdRef = useRef<string | null>(null);
  const prevLayoutModeRef = useRef(prefs.layoutMode);
  const scrollPersistTimerRef = useRef<number | null>(null);
  const pendingScrollProgressRef = useRef<{
    chapId: string;
    chapIdx: number;
    ratio: number;
    pageIdx: number;
  } | null>(null);

  // Load manuscript on demand when a book opens (uses in-memory cache + deduplication)
  useEffect(() => {
    if (!book) {
      setLoadedManuscript(undefined);
      setLoadState('idle');
      setLoadError(null);
      return;
    }

    const cached = getCachedBookManuscript(book.id);
    if (cached) {
      setLoadedManuscript(cached);
      setLoadState('ready');
      setLoadError(null);
      return;
    }

    let cancelled = false;
    setLoadedManuscript(undefined);
    setLoadState('loading');
    setLoadError(null);

    loadBookManuscript(book.id)
      .then((loaded) => {
        if (cancelled) return;
        setLoadedManuscript(loaded);
        setLoadState('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'خطا در بارگذاری متن کتاب');
        setLoadState('error');
      });

    return () => {
      cancelled = true;
    };
  }, [book, reloadNonce]);

  // Sync viewport & live reading stage dimensions for pixel-accurate pagination
  useEffect(() => {
    const onResize = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', onResize);

    let active = true;
    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready.then(() => {
        if (active) setFontsLoadedTick((t) => t + 1);
      });
    }

    return () => {
      active = false;
      window.removeEventListener('resize', onResize);
    };
  }, []);

  const hasManuscript = Boolean(manuscript);
  useEffect(() => {
    if (!book || !hasManuscript) return;
    const el = scrollAreaRef.current;
    if (!el) return;

    const update = () => {
      const w = Math.round(el.clientWidth);
      const h = Math.round(el.clientHeight);
      if (w > 0 && h > 0) {
        setStageSize((prev) =>
          prev && prev.width === w && prev.height === h ? prev : { width: w, height: h }
        );
      }
    };

    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [book, hasManuscript]);

  // Debounce expensive layout recalculation triggers (resize & font-size slider/buttons)
  useEffect(() => {
    const nextStageW = stageSize?.width;
    const nextStageH = stageSize?.height;

    if (
      debouncedLayout.viewportWidth === viewport.width &&
      debouncedLayout.viewportHeight === viewport.height &&
      debouncedLayout.stageWidth === nextStageW &&
      debouncedLayout.stageHeight === nextStageH &&
      debouncedLayout.fontSizePx === prefs.fontSizePx
    ) {
      return;
    }

    // Apply initial stage measurement immediately so first paged render has zero flicker
    if (debouncedLayout.stageWidth === undefined && nextStageW !== undefined) {
      setDebouncedLayout({
        viewportWidth: viewport.width,
        viewportHeight: viewport.height,
        stageWidth: nextStageW,
        stageHeight: nextStageH,
        fontSizePx: prefs.fontSizePx,
      });
      return;
    }

    const timer = window.setTimeout(() => {
      setDebouncedLayout({
        viewportWidth: viewport.width,
        viewportHeight: viewport.height,
        stageWidth: nextStageW,
        stageHeight: nextStageH,
        fontSizePx: prefs.fontSizePx,
      });
    }, LAYOUT_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [
    debouncedLayout.fontSizePx,
    debouncedLayout.stageHeight,
    debouncedLayout.stageWidth,
    debouncedLayout.viewportHeight,
    debouncedLayout.viewportWidth,
    prefs.fontSizePx,
    stageSize?.height,
    stageSize?.width,
    viewport.height,
    viewport.width,
  ]);

  // Initialize chapter & saved position whenever a book opens
  useEffect(() => {
    if (!book || !manuscript) {
      lastOpenedBookRef.current = null;
      return;
    }
    if (lastOpenedBookRef.current === book.id) return;
    lastOpenedBookRef.current = book.id;

    const savedChapter = progress
      ? manuscript.chapters.find((c) => c.id === progress.chapterId)
      : undefined;
    const initialChapter = savedChapter ?? manuscript.chapters[0];
    setActiveChapterId(initialChapter.id);
    setPageIndex(progress?.pageIndex ?? 0);
    setScrollRatio(progress?.scrollRatio ?? 0);
    pendingScrollRestoreRef.current = progress?.scrollRatio ?? 0;
    readingAnchorRef.current = null;
    prevPaginationRef.current = null;
    pendingJumpToLastPageRef.current = false;
    pendingJumpBlockIdRef.current = null;
    setAppearanceOpen(false);
    setStudyDrawerOpen(false);
    setPendingAnnotation(null);
    setActiveHighlight(null);
    setActiveNotePopover(null);
    setNoteReturnOrigin(null);
    setFocusedEndnoteId(null);
    setSearchQuery('');
  }, [book, manuscript, progress]);

  // Auto-dismiss reader toast
  useEffect(() => {
    if (!readerToast) return;
    const id = window.setTimeout(() => setReaderToast(null), 2200);
    return () => window.clearTimeout(id);
  }, [readerToast]);

  const theme = useMemo(() => resolveReaderTheme(prefs), [prefs]);
  const fontCss = useMemo(() => getFontCssFamily(prefs.fontFamily), [prefs.fontFamily]);
  const measurePx = MEASURE_WIDTH_PX[prefs.measure];

  const activeChapterIdx = useMemo(() => {
    const idx = chapters.findIndex((c) => c.id === activeChapterId);
    return idx >= 0 ? idx : 0;
  }, [chapters, activeChapterId]);

  const activeChapter = chapters[activeChapterIdx];
  const isChapterLocked = Boolean(activeChapter && !unlocked && !activeChapter.isSample);

  const bookNotes = useMemo(() => manuscript?.notes ?? [], [manuscript?.notes]);
  const notesById = useMemo(() => buildNoteIndex(bookNotes), [bookNotes]);
  const noteBacklinks = useMemo(() => buildNoteBacklinkIndex(chapters), [chapters]);
  const actualSampleCount = useMemo(
    () => chapters.filter((c) => c.isSample).length,
    [chapters]
  );

  // Active-chapter-only pagination with LRU cache; completely skipped in scroll mode
  const chapterPages = useMemo(() => {
    if (prefs.layoutMode !== 'paged' || !activeChapter || isChapterLocked) {
      return EMPTY_PAGES;
    }
    return paginationCacheRef.current.getOrPaginate(
      activeChapter,
      {
        viewportWidth: debouncedLayout.viewportWidth,
        viewportHeight: debouncedLayout.viewportHeight,
        stageWidth: debouncedLayout.stageWidth,
        stageHeight: debouncedLayout.stageHeight,
        fontSizePx: debouncedLayout.fontSizePx,
        lineHeight: prefs.lineHeight,
        measurePx,
        fontCss,
      },
      fontsLoadedTick,
      undefined,
      {
        bookId: manuscript?.bookId,
        revision: manuscript?.revision,
      }
    );
  }, [
    prefs.layoutMode,
    activeChapter,
    isChapterLocked,
    manuscript?.bookId,
    manuscript?.revision,
    debouncedLayout.viewportWidth,
    debouncedLayout.viewportHeight,
    debouncedLayout.stageWidth,
    debouncedLayout.stageHeight,
    debouncedLayout.fontSizePx,
    prefs.lineHeight,
    measurePx,
    fontCss,
    fontsLoadedTick,
  ]);

  const totalChapterPages = Math.max(1, chapterPages.length);

  // Keep pageIndex clamped to the active chapter's paginated slices
  const clampedPageIndex = Math.min(Math.max(0, pageIndex), Math.max(0, chapterPages.length - 1));

  // Persist reading progress cleanly
  const persistProgress = useCallback(
    (
      chapId: string,
      chapIdx: number,
      nextScrollRatio: number,
      nextPageIndex: number,
      chapterPageCount?: number
    ) => {
      if (!book || chapters.length === 0) return;
      const denom = Math.max(1, chapterPageCount ?? chapterPages.length);
      const ratioInChapter =
        prefs.layoutMode === 'paged' ? (nextPageIndex + 1) / denom : nextScrollRatio;
      onSaveProgress({
        bookId: book.id,
        chapterId: chapId,
        scrollRatio: Number(nextScrollRatio.toFixed(3)),
        pageIndex: nextPageIndex,
        percentComplete: calculateBookPercent(chapIdx, chapters.length, ratioInChapter),
        lastReadAt: new Date().toISOString(),
      });
    },
    [book, chapters.length, chapterPages.length, onSaveProgress, prefs.layoutMode]
  );

  const flushPendingScrollProgress = useCallback(() => {
    if (scrollPersistTimerRef.current !== null) {
      window.clearTimeout(scrollPersistTimerRef.current);
      scrollPersistTimerRef.current = null;
    }
    const pending = pendingScrollProgressRef.current;
    if (pending) {
      pendingScrollProgressRef.current = null;
      persistProgress(pending.chapId, pending.chapIdx, pending.ratio, pending.pageIdx);
    }
  }, [persistProgress]);

  const flushPendingScrollRef = useRef(flushPendingScrollProgress);
  flushPendingScrollRef.current = flushPendingScrollProgress;

  useEffect(() => {
    return () => {
      flushPendingScrollRef.current();
    };
  }, [book?.id]);

  // Preserve reading position when switching between scroll and paged modes
  useEffect(() => {
    const prevMode = prevLayoutModeRef.current;
    prevLayoutModeRef.current = prefs.layoutMode;
    if (!activeChapter || prevMode === prefs.layoutMode) return;

    if (prevMode === 'scroll' && prefs.layoutMode === 'paged') {
      const approxIdx = Math.min(
        Math.max(0, activeChapter.blocks.length - 1),
        Math.floor(scrollRatio * activeChapter.blocks.length)
      );
      const anchorBlock = activeChapter.blocks[approxIdx];
      if (anchorBlock) {
        readingAnchorRef.current = {
          chapterId: activeChapter.id,
          blockId: anchorBlock.id,
          offset: 0,
          fallbackRatio: scrollRatio,
        };
      }
      prevPaginationRef.current = { chapterId: activeChapter.id, pages: EMPTY_PAGES };
    } else if (prevMode === 'paged' && prefs.layoutMode === 'scroll') {
      pendingScrollRestoreRef.current = scrollRatio;
    }
  }, [activeChapter, prefs.layoutMode, scrollRatio]);

  // Synchronize pageIndex on pending cross-chapter jumps or same-chapter re-pagination
  useEffect(() => {
    if (prefs.layoutMode !== 'paged' || !activeChapter || chapterPages.length === 0) {
      return;
    }

    if (pendingJumpToLastPageRef.current) {
      pendingJumpToLastPageRef.current = false;
      const lastIdx = Math.max(0, chapterPages.length - 1);
      setPageIndex(lastIdx);
      setScrollRatio(1);
      readingAnchorRef.current = extractReadingAnchorFromPage(
        activeChapter.id,
        chapterPages,
        lastIdx
      );
      prevPaginationRef.current = { chapterId: activeChapter.id, pages: chapterPages };
      persistProgress(activeChapter.id, activeChapterIdx, 1, lastIdx, chapterPages.length);
      return;
    }

    if (pendingJumpBlockIdRef.current) {
      const targetBlockId = pendingJumpBlockIdRef.current;
      pendingJumpBlockIdRef.current = null;
      const foundPage = chapterPages.findIndex((p) =>
        p.blocks.some((b) => b.id === targetBlockId)
      );
      const targetIdx = foundPage >= 0 ? foundPage : 0;
      const nextRatio = targetIdx / Math.max(1, chapterPages.length - 1);
      setPageIndex(targetIdx);
      setScrollRatio(nextRatio);
      readingAnchorRef.current = extractReadingAnchorFromPage(
        activeChapter.id,
        chapterPages,
        targetIdx
      );
      prevPaginationRef.current = { chapterId: activeChapter.id, pages: chapterPages };
      persistProgress(
        activeChapter.id,
        activeChapterIdx,
        nextRatio,
        targetIdx,
        chapterPages.length
      );
      return;
    }

    const prev = prevPaginationRef.current;
    if (prev && prev.chapterId === activeChapter.id && prev.pages !== chapterPages) {
      const resolvedIdx = resolveAnchorPageIndex(chapterPages, readingAnchorRef.current);
      if (resolvedIdx !== pageIndex) {
        setPageIndex(resolvedIdx);
      }
      readingAnchorRef.current = extractReadingAnchorFromPage(
        activeChapter.id,
        chapterPages,
        resolvedIdx
      );
      prevPaginationRef.current = { chapterId: activeChapter.id, pages: chapterPages };
      return;
    }

    const bounded = Math.min(Math.max(0, pageIndex), chapterPages.length - 1);
    if (bounded !== pageIndex) {
      setPageIndex(bounded);
    }
    readingAnchorRef.current = extractReadingAnchorFromPage(
      activeChapter.id,
      chapterPages,
      bounded
    );
    prevPaginationRef.current = { chapterId: activeChapter.id, pages: chapterPages };
  }, [activeChapter, activeChapterIdx, chapterPages, pageIndex, persistProgress, prefs.layoutMode]);

  // Restore scroll offset when opening a book in continuous scroll mode
  useEffect(() => {
    if (!book || !hasManuscript || prefs.layoutMode !== 'scroll' || pendingScrollRestoreRef.current === null) {
      return;
    }
    const ratio = pendingScrollRestoreRef.current;
    pendingScrollRestoreRef.current = null;
    const raf = window.requestAnimationFrame(() => {
      const el = scrollAreaRef.current;
      if (!el) return;
      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      el.scrollTop = Math.round(maxScroll * ratio);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [book, hasManuscript, activeChapterId, prefs.layoutMode]);

  const navigateToChapter = useCallback(
    (nextChapterId: string, targetPageIndex = 0, options?: { deferPersist?: boolean }) => {
      const idx = chapters.findIndex((c) => c.id === nextChapterId);
      if (idx < 0) return;
      flushPendingScrollProgress();
      setActiveChapterId(nextChapterId);
      setPageIndex(targetPageIndex);
      setScrollRatio(0);
      readingAnchorRef.current = null;
      prevPaginationRef.current = null;
      setPendingAnnotation(null);
      setActiveHighlight(null);
      setActiveNotePopover(null);
      if (scrollAreaRef.current) {
        scrollAreaRef.current.scrollTop = 0;
      }
      if (!options?.deferPersist) {
        persistProgress(nextChapterId, idx, 0, targetPageIndex);
      }
    },
    [chapters, flushPendingScrollProgress, persistProgress]
  );

  const handleNextPageOrChapter = useCallback(() => {
    if (!activeChapter) return;
    if (clampedPageIndex < chapterPages.length - 1) {
      const nextIdx = clampedPageIndex + 1;
      setPageIndex(nextIdx);
      const nextRatio = nextIdx / Math.max(1, chapterPages.length - 1);
      setScrollRatio(nextRatio);
      readingAnchorRef.current = extractReadingAnchorFromPage(
        activeChapter.id,
        chapterPages,
        nextIdx
      );
      persistProgress(activeChapter.id, activeChapterIdx, nextRatio, nextIdx);
    } else if (activeChapterIdx < chapters.length - 1) {
      navigateToChapter(chapters[activeChapterIdx + 1].id, 0);
    }
  }, [
    activeChapter,
    activeChapterIdx,
    chapterPages,
    chapters,
    clampedPageIndex,
    navigateToChapter,
    persistProgress,
  ]);

  const handlePrevPageOrChapter = useCallback(() => {
    if (!activeChapter) return;
    if (clampedPageIndex > 0) {
      const prevIdx = clampedPageIndex - 1;
      setPageIndex(prevIdx);
      const prevRatio = prevIdx / Math.max(1, chapterPages.length - 1);
      setScrollRatio(prevRatio);
      readingAnchorRef.current = extractReadingAnchorFromPage(
        activeChapter.id,
        chapterPages,
        prevIdx
      );
      persistProgress(activeChapter.id, activeChapterIdx, prevRatio, prevIdx);
    } else if (activeChapterIdx > 0) {
      pendingJumpToLastPageRef.current = true;
      navigateToChapter(chapters[activeChapterIdx - 1].id, 0, { deferPersist: true });
    }
  }, [
    activeChapter,
    activeChapterIdx,
    chapterPages,
    chapters,
    clampedPageIndex,
    navigateToChapter,
    persistProgress,
  ]);

  const handleJumpToChapterPage = useCallback(
    (targetPageOneBased: number) => {
      if (!activeChapter || chapterPages.length === 0) return;
      const targetIdx = Math.max(0, Math.min(chapterPages.length - 1, targetPageOneBased - 1));
      setPageIndex(targetIdx);
      const nextRatio = targetIdx / Math.max(1, chapterPages.length - 1);
      setScrollRatio(nextRatio);
      readingAnchorRef.current = extractReadingAnchorFromPage(
        activeChapter.id,
        chapterPages,
        targetIdx
      );
      persistProgress(activeChapter.id, activeChapterIdx, nextRatio, targetIdx);
    },
    [activeChapter, activeChapterIdx, chapterPages, persistProgress]
  );

  // Keyboard shortcuts: Escape closes popovers/reader; RTL Left = Next page, Right = Prev page in Paged Mode
  useEffect(() => {
    if (!book) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA';

      if (e.key === 'Escape') {
        e.stopPropagation();
        if (activeNotePopover) setActiveNotePopover(null);
        else if (pendingAnnotation) setPendingAnnotation(null);
        else if (activeHighlight) setActiveHighlight(null);
        else if (appearanceOpen) setAppearanceOpen(false);
        else if (studyDrawerOpen) setStudyDrawerOpen(false);
        else onClose();
        return;
      }

      if (
        isTyping ||
        activeNotePopover ||
        appearanceOpen ||
        studyDrawerOpen ||
        prefs.layoutMode !== 'paged' ||
        isChapterLocked
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleNextPageOrChapter();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handlePrevPageOrChapter();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    book,
    activeNotePopover,
    pendingAnnotation,
    activeHighlight,
    appearanceOpen,
    studyDrawerOpen,
    prefs.layoutMode,
    isChapterLocked,
    handleNextPageOrChapter,
    handlePrevPageOrChapter,
    onClose,
  ]);

  // Continuous scroll listener with throttled localStorage progress writes
  const handleScroll = useCallback(() => {
    if (!activeChapter || prefs.layoutMode !== 'scroll' || isChapterLocked) return;
    const el = scrollAreaRef.current;
    if (!el) return;
    const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
    const ratio = Math.max(0, Math.min(1, el.scrollTop / maxScroll));
    setScrollRatio(ratio);
    pendingScrollProgressRef.current = {
      chapId: activeChapter.id,
      chapIdx: activeChapterIdx,
      ratio,
      pageIdx: clampedPageIndex,
    };
    if (scrollPersistTimerRef.current === null) {
      scrollPersistTimerRef.current = window.setTimeout(() => {
        scrollPersistTimerRef.current = null;
        const pending = pendingScrollProgressRef.current;
        if (pending) {
          pendingScrollProgressRef.current = null;
          persistProgress(pending.chapId, pending.chapIdx, pending.ratio, pending.pageIdx);
        }
      }, SCROLL_PERSIST_THROTTLE_MS);
    }
  }, [
    activeChapter,
    activeChapterIdx,
    clampedPageIndex,
    isChapterLocked,
    persistProgress,
    prefs.layoutMode,
  ]);

  // Jump to exact block from TOC, Search, Bookmark, or Highlight
  const handleJumpToPassage = useCallback(
    (chapterId: string, blockId: string, highlightQuery?: string) => {
      const targetChapter = chapters.find((c) => c.id === chapterId);
      if (!targetChapter) return;
      if (highlightQuery !== undefined) {
        setSearchQuery(highlightQuery);
      }

      if (prefs.layoutMode === 'paged') {
        if (chapterId === activeChapter?.id && chapterPages.length > 0) {
          const foundPage = chapterPages.findIndex((p) => p.blocks.some((b) => b.id === blockId));
          handleJumpToChapterPage(foundPage >= 0 ? foundPage + 1 : 1);
        } else {
          pendingJumpBlockIdRef.current = blockId;
          navigateToChapter(chapterId, 0, { deferPersist: true });
        }
      } else {
        setActiveChapterId(chapterId);
        window.requestAnimationFrame(() => {
          const el = document.getElementById(`reader-block-${blockId}`);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        });
      }

      setFlashedBlockId(blockId);
      window.setTimeout(() => {
        setFlashedBlockId((curr) => (curr === blockId ? null : curr));
      }, 1700);
    },
    [activeChapter?.id, chapterPages, chapters, handleJumpToChapterPage, navigateToChapter, prefs.layoutMode]
  );

  // Open accessible footnote popover and capture exact reading position for return navigation
  const handleSelectNoteRef = useCallback(
    (noteId: string, originBlockId: string) => {
      if (!activeChapter || !notesById.has(noteId)) return;
      const el = scrollAreaRef.current;
      const liveScrollRatio =
        prefs.layoutMode === 'scroll' && el
          ? Math.max(0, Math.min(1, el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight)))
          : scrollRatio;
      setPendingAnnotation(null);
      setActiveHighlight(null);
      setActiveNotePopover({
        noteId,
        originChapterId: activeChapter.id,
        originBlockId,
        originPageIndex: clampedPageIndex,
        originScrollRatio: liveScrollRatio,
      });
    },
    [activeChapter, clampedPageIndex, notesById, prefs.layoutMode, scrollRatio]
  );

  // Jump from footnote popover to full endnotes (dedicated endnotes chapter if present, else Study Drawer endnotes tab)
  const handleOpenFullEndnote = useCallback(() => {
    if (!activeNotePopover) return;
    const note = notesById.get(activeNotePopover.noteId);
    if (!note) return;

    const noteLabelFa = formatNoteMarkerLabel(note);
    const savedOrigin: NoteReturnOriginState = {
      chapterId: activeNotePopover.originChapterId,
      blockId: activeNotePopover.originBlockId,
      pageIndex: activeNotePopover.originPageIndex,
      scrollRatio: activeNotePopover.originScrollRatio,
      noteLabelFa,
    };

    setNoteReturnOrigin(savedOrigin);
    setFocusedEndnoteId(note.id);
    setActiveNotePopover(null);

    if (note.chapterId) {
      const targetChap = chapters.find((c) => c.id === note.chapterId);
      if (targetChap && (unlocked || targetChap.isSample)) {
        const targetBlockId = note.blockId ?? targetChap.blocks[0]?.id;
        if (targetBlockId) {
          handleJumpToPassage(targetChap.id, targetBlockId);
        } else {
          navigateToChapter(targetChap.id, 0);
        }
        return;
      }
    }

    setAppearanceOpen(false);
    setStudyInitialTab('endnotes');
    setStudyDrawerOpen(true);
  }, [activeNotePopover, chapters, handleJumpToPassage, navigateToChapter, notesById, unlocked]);

  // Restore reader to the exact sentence/page/scroll offset captured before visiting endnotes
  const handleReturnToNoteOrigin = useCallback(() => {
    if (!noteReturnOrigin) return;
    const origin = noteReturnOrigin;
    setNoteReturnOrigin(null);
    setFocusedEndnoteId(null);

    if (prefs.layoutMode === 'paged') {
      if (origin.chapterId === activeChapter?.id && chapterPages.length > 0) {
        const foundPage = chapterPages.findIndex((p) =>
          p.blocks.some((b) => b.id === origin.blockId)
        );
        const targetOneBased =
          foundPage >= 0 ? foundPage + 1 : Math.min(chapterPages.length, origin.pageIndex + 1);
        handleJumpToChapterPage(targetOneBased);
      } else {
        pendingJumpBlockIdRef.current = origin.blockId;
        navigateToChapter(origin.chapterId, origin.pageIndex, { deferPersist: true });
      }
    } else {
      pendingScrollRestoreRef.current = origin.scrollRatio;
      setActiveChapterId(origin.chapterId);
      window.requestAnimationFrame(() => {
        const blockEl = document.getElementById(`reader-block-${origin.blockId}`);
        if (blockEl) {
          blockEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else if (scrollAreaRef.current) {
          const maxScroll = Math.max(
            0,
            scrollAreaRef.current.scrollHeight - scrollAreaRef.current.clientHeight
          );
          scrollAreaRef.current.scrollTop = Math.round(maxScroll * origin.scrollRatio);
        }
      });
    }

    setFlashedBlockId(origin.blockId);
    window.setTimeout(() => {
      setFlashedBlockId((curr) => (curr === origin.blockId ? null : curr));
    }, 1700);
  }, [
    activeChapter?.id,
    chapterPages,
    handleJumpToChapterPage,
    navigateToChapter,
    noteReturnOrigin,
    prefs.layoutMode,
  ]);

  // Detect native text selection inside a single prose block
  const handleTextSelectionCapture = useCallback(() => {
    if (!activeChapter || isChapterLocked) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;

    const selectedText = sel.toString().trim();
    if (selectedText.length < 3) return;

    const anchorEl =
      sel.anchorNode instanceof HTMLElement
        ? sel.anchorNode
        : sel.anchorNode?.parentElement;
    const focusEl =
      sel.focusNode instanceof HTMLElement
        ? sel.focusNode
        : sel.focusNode?.parentElement;

    const startBlockEl = anchorEl?.closest<HTMLElement>('[data-block-id]');
    const endBlockEl = focusEl?.closest<HTMLElement>('[data-block-id]');
    if (!startBlockEl || !endBlockEl || startBlockEl !== endBlockEl) return;

    const blockId = startBlockEl.dataset.blockId;
    if (!blockId) return;
    const block = activeChapter.blocks.find((b) => b.id === blockId);
    if (!block) return;

    const sliceOffset = Number(startBlockEl.dataset.blockOffset ?? '0') || 0;
    const foundAtSlice = block.textFa.indexOf(selectedText, sliceOffset);
    const startOffset = foundAtSlice >= 0 ? foundAtSlice : block.textFa.indexOf(selectedText);
    if (startOffset < 0) return;

    setActiveHighlight(null);
    setPendingAnnotation({
      chapterId: activeChapter.id,
      blockId: block.id,
      startOffset,
      endOffset: startOffset + selectedText.length,
      quoteFa: selectedText.slice(0, 320),
    });
    setPendingNote('');
  }, [activeChapter, isChapterLocked]);

  // Quick touch/click annotation for a full block (mobile-friendly fallback)
  const handleQuickAnnotateBlock = useCallback(
    (block: BookContentBlock) => {
      if (!activeChapter) return;
      const excerptLen = Math.min(block.textFa.length, 160);
      setActiveHighlight(null);
      setPendingAnnotation({
        chapterId: activeChapter.id,
        blockId: block.id,
        startOffset: 0,
        endOffset: excerptLen,
        quoteFa: block.textFa.slice(0, excerptLen),
      });
      setPendingNote('');
    },
    [activeChapter]
  );

  const handleSavePendingAnnotation = (chosenColor: HighlightColorId) => {
    if (!book || !pendingAnnotation) return;
    onAddHighlight({
      bookId: book.id,
      chapterId: pendingAnnotation.chapterId,
      blockId: pendingAnnotation.blockId,
      startOffset: pendingAnnotation.startOffset,
      endOffset: pendingAnnotation.endOffset,
      quoteFa: pendingAnnotation.quoteFa,
      color: chosenColor,
      noteFa: pendingNote.trim(),
    });
    window.getSelection()?.removeAllRanges();
    setPendingAnnotation(null);
    setPendingNote('');
    setReaderToast(pendingNote.trim() ? 'هایلایت و یادداشت ذخیره شد.' : 'هایلایت ذخیره شد.');
  };

  // Current chapter bookmark detection & toggle
  const currentVisibleBlock = useMemo(() => {
    if (!activeChapter || isChapterLocked) return undefined;
    if (prefs.layoutMode === 'paged') {
      return chapterPages[clampedPageIndex]?.blocks[0] ?? activeChapter.blocks[0];
    }
    const approxIdx = Math.min(
      activeChapter.blocks.length - 1,
      Math.floor(scrollRatio * activeChapter.blocks.length)
    );
    return activeChapter.blocks[approxIdx] ?? activeChapter.blocks[0];
  }, [activeChapter, chapterPages, clampedPageIndex, isChapterLocked, prefs.layoutMode, scrollRatio]);

  const activeChapterBookmark = useMemo(
    () =>
      activeChapter
        ? bookmarks.find(
            (b) =>
              b.chapterId === activeChapter.id &&
              (!currentVisibleBlock || b.blockId === currentVisibleBlock.id)
          ) ?? bookmarks.find((b) => b.chapterId === activeChapter.id)
        : undefined,
    [activeChapter, bookmarks, currentVisibleBlock]
  );

  const handleToggleBookmark = () => {
    if (!book || !activeChapter || isChapterLocked || !currentVisibleBlock) return;
    if (activeChapterBookmark) {
      onRemoveBookmark(activeChapterBookmark.id);
      setReaderToast('نشانک حذف شد.');
    } else {
      onAddBookmark({
        bookId: book.id,
        chapterId: activeChapter.id,
        blockId: currentVisibleBlock.id,
        excerptFa: currentVisibleBlock.textFa.slice(0, 140),
        labelFa: activeChapter.titleFa,
      });
      setReaderToast('این بخش به نشانک‌هایت اضافه شد.');
    }
  };

  if (!book) return null;

  const scopedVars: CSSProperties = {
    ['--r-bg' as string]: theme.bg,
    ['--r-ink' as string]: theme.ink,
    ['--r-accent' as string]: theme.accent,
    ['--r-accent-soft' as string]: theme.accentSoft,
    ['--r-font' as string]: fontCss,
    ['--r-size' as string]: `${prefs.fontSizePx}px`,
    ['--r-lh' as string]: String(prefs.lineHeight),
    ['--r-align' as string]: prefs.textAlign,
    ['--r-brightness' as string]: String(prefs.brightness),
  };

  if (!manuscript || !activeChapter) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`کتابخوان آنلاین — ${book.titleFa}`}
        style={scopedVars}
        className="reader-stage fixed inset-0 z-50 flex flex-col overflow-hidden"
      >
        <header
          className="relative z-20 flex h-14 shrink-0 items-center justify-between border-b px-4 md:px-6"
          style={{
            backgroundColor: theme.surface,
            borderColor: theme.border,
            color: theme.ink,
          }}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="خروج از کتابخوان"
            className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-bold whitespace-nowrap transition-opacity hover:opacity-80"
            style={{ borderColor: theme.border, color: theme.ink }}
          >
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>بازگشت</span>
          </button>
          <p className="truncate px-3 text-sm font-black">{book.titleFa}</p>
          <span className="w-16 shrink-0" aria-hidden="true" />
        </header>

        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          {loadState === 'error' ? (
            <div
              className="w-full max-w-md rounded-2xl border p-6 md:p-8"
              style={{
                borderColor: theme.border,
                backgroundColor: theme.surface,
              }}
            >
              <div
                className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border"
                style={{ borderColor: theme.border, color: theme.accent }}
              >
                <AlertCircle className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-lg font-black" style={{ color: theme.ink }}>
                خطا در بارگذاری متن کتاب
              </h2>
              <p className="mt-2 text-xs leading-6" style={{ color: theme.muted }}>
                متن «{book.titleFa}» در حال حاضر بارگذاری نشد. اتصال اینترنت را بررسی کن و دوباره
                تلاش کن.
              </p>
              {loadError && (
                <p className="sr-only">{loadError}</p>
              )}
              <div className="mt-5 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setReloadNonce((n) => n + 1)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full px-5 text-xs font-black transition-opacity hover:opacity-90 sm:w-auto"
                  style={{ backgroundColor: theme.accent, color: theme.accentInk }}
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>تلاش مجدد</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full border px-5 text-xs font-bold transition-opacity hover:opacity-80 sm:w-auto"
                  style={{ borderColor: theme.border, color: theme.ink }}
                >
                  بازگشت به کاتالوگ
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3" role="status" aria-live="polite">
              <Loader2
                className="h-7 w-7 animate-spin"
                style={{ color: theme.accent }}
                aria-hidden="true"
              />
              <p className="text-sm font-bold" style={{ color: theme.ink }}>
                در حال بارگذاری متن کتاب…
              </p>
              <p className="text-xs" style={{ color: theme.muted }}>
                {book.titleFa}
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  const currentHighlightsByBlock = new Map<string, ReaderHighlight[]>();
  for (const hl of highlights) {
    if (hl.chapterId !== activeChapter.id) continue;
    const list = currentHighlightsByBlock.get(hl.blockId) ?? [];
    list.push(hl);
    currentHighlightsByBlock.set(hl.blockId, list);
  }

  const chapterProgressRatio =
    isChapterLocked
      ? 0
      : prefs.layoutMode === 'paged'
        ? (clampedPageIndex + 1) / Math.max(1, chapterPages.length)
        : scrollRatio;

  const overallPercent = calculateBookPercent(
    activeChapterIdx,
    chapters.length,
    chapterProgressRatio
  );

  const activePageSlice = chapterPages[clampedPageIndex];
  const visibleBlocks =
    prefs.layoutMode === 'paged' ? (activePageSlice?.blocks ?? []) : activeChapter.blocks;
  const showChapterHeader =
    prefs.layoutMode === 'scroll' || (activePageSlice?.showChapterHeader ?? true);

  const studyCount = bookmarks.length + highlights.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`کتابخوان آنلاین — ${book.titleFa}`}
      style={scopedVars}
      className="reader-stage fixed inset-0 z-50 flex flex-col overflow-hidden"
    >
      {/* MOBILE MINIMAL HEADER (Seamless single-canvas Persian e-reader chrome) */}
      <header
        className="relative z-20 flex h-14 shrink-0 items-center justify-between px-4 md:hidden"
        style={{
          backgroundColor: theme.bg,
          color: theme.ink,
          paddingTop: 'env(safe-area-inset-top)',
        }}
      >
        {/* Right (RTL start): TOC / Study Drawer Icon */}
        <button
          type="button"
          onClick={() => {
            setAppearanceOpen(false);
            setStudyInitialTab('toc');
            setStudyDrawerOpen(true);
          }}
          aria-label="فهرست فصل‌ها، جستجو و یادداشت‌ها"
          className="flex h-11 w-11 items-center justify-center rounded-full transition-opacity active:opacity-60"
          style={{ color: theme.ink }}
        >
          <List className="h-[22px] w-[22px] stroke-[1.75]" aria-hidden="true" />
        </button>

        {/* Center: Quiet Muted Book Title */}
        <p
          className="max-w-[52%] truncate text-center text-[15px] font-medium"
          style={{ color: theme.muted }}
        >
          {book.titleFa}
        </p>

        {/* Left (RTL end): Appearance Settings Icon + Back Arrow */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => {
              setStudyDrawerOpen(false);
              setAppearanceOpen((prev) => !prev);
            }}
            aria-label="تنظیمات فونت، اندازه و رنگ صفحه"
            aria-expanded={appearanceOpen}
            className="flex h-11 w-11 items-center justify-center rounded-full transition-opacity active:opacity-60"
            style={{ color: appearanceOpen ? theme.accent : theme.ink }}
          >
            <Settings className="h-[21px] w-[21px] stroke-[1.75]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="خروج از کتابخوان"
            className="flex h-11 w-11 items-center justify-center rounded-full transition-opacity active:opacity-60"
            style={{ color: theme.ink }}
          >
            <ArrowLeft className="h-[22px] w-[22px] stroke-[1.85]" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* DESKTOP READER TOP UTILITY BAR */}
      <header
        className="relative z-20 hidden h-14 shrink-0 items-center justify-between gap-2 border-b px-6 md:flex"
        style={{
          backgroundColor: theme.surface,
          borderColor: theme.border,
          color: theme.ink,
        }}
      >
        {/* Right Zone (RTL start): Back + Book Title */}
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            aria-label="خروج از کتابخوان"
            className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-bold whitespace-nowrap transition-opacity hover:opacity-80"
            style={{ borderColor: theme.border, color: theme.ink }}
          >
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>بازگشت</span>
          </button>

          <div className="min-w-0">
            <p className="truncate text-sm font-black">{book.titleFa}</p>
            <p className="tabular-fa truncate text-[11px]" style={{ color: theme.muted }}>
              {(() => {
                const badge = formatChapterBadgeFa(activeChapter);
                if (/^(فصل|قانون|بخش)\s/.test(badge)) {
                  const numberedTotal = chapters.filter((c) => c.index > 0).length || chapters.length;
                  return `${badge} از ${toPersianDigits(numberedTotal)}`;
                }
                return badge;
              })()}{' '}
              · {unlocked ? 'نسخهٔ کامل' : activeChapter.isSample ? 'نمونه رایگان' : 'قفل‌شده'}
              {book.publicationStatus === 'staging' ? ' · پیش‌نمایش داخلی' : ''}
            </p>
          </div>
        </div>

        {/* Left Zone (RTL end): Optional PDF (gated on unlocked), Bookmark, Search, TOC/Study, Appearance */}
        <div className="flex shrink-0 items-center gap-1.5">
          {manuscript.pdfUrl && unlocked && (
            <a
              href={manuscript.pdfUrl}
              download={`${book.titleFa}.pdf`}
              aria-label="دانلود نسخه PDF کتاب"
              title="دانلود نسخه PDF کتاب"
              className="flex h-10 w-10 items-center justify-center rounded-full border transition-opacity hover:opacity-80"
              style={{ borderColor: theme.border, color: theme.ink }}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
            </a>
          )}
          <button
            type="button"
            onClick={handleToggleBookmark}
            disabled={isChapterLocked}
            aria-label={activeChapterBookmark ? 'حذف نشانک این صفحه' : 'نشانک‌گذاری این صفحه'}
            aria-pressed={Boolean(activeChapterBookmark)}
            className="flex h-10 w-10 items-center justify-center rounded-full border transition-colors disabled:opacity-35"
            style={{
              borderColor: activeChapterBookmark ? theme.accent : theme.border,
              backgroundColor: activeChapterBookmark ? theme.accentSoft : 'transparent',
              color: activeChapterBookmark ? theme.accent : theme.ink,
            }}
          >
            <Bookmark
              className={`h-4 w-4 ${activeChapterBookmark ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => {
              setAppearanceOpen(false);
              setStudyInitialTab('search');
              setStudyDrawerOpen(true);
            }}
            aria-label="جستجو در متن کتاب"
            className="flex h-10 w-10 items-center justify-center rounded-full border transition-opacity hover:opacity-80"
            style={{ borderColor: theme.border, color: theme.ink }}
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              setAppearanceOpen(false);
              setStudyInitialTab('toc');
              setStudyDrawerOpen(true);
            }}
            aria-label="فهرست فصل‌ها و یادداشت‌ها"
            className="relative inline-flex h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-bold whitespace-nowrap transition-opacity hover:opacity-80"
            style={{ borderColor: theme.border, color: theme.ink }}
          >
            <List className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>فهرست</span>
            {studyCount > 0 && (
              <span
                className="tabular-fa inline-flex min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-black"
                style={{ backgroundColor: theme.accent, color: theme.accentInk }}
              >
                {toPersianDigits(studyCount)}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setStudyDrawerOpen(false);
              setAppearanceOpen((prev) => !prev);
            }}
            aria-label="تنظیمات فونت، اندازه و رنگ صفحه"
            aria-expanded={appearanceOpen}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-black whitespace-nowrap transition-colors"
            style={{
              borderColor: appearanceOpen ? theme.accent : theme.border,
              backgroundColor: appearanceOpen ? theme.accent : theme.surfaceElevated,
              color: appearanceOpen ? theme.accentInk : theme.ink,
            }}
          >
            <Type className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>ظاهر متن</span>
          </button>
        </div>

        {/* Hairline Reading Depth Bar (Desktop) */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[2px]"
          style={{ backgroundColor: theme.border }}
        >
          <div
            className="h-full transition-[width] duration-150"
            style={{
              width: `${overallPercent}%`,
              backgroundColor: theme.accent,
            }}
          />
        </div>
      </header>

      {/* Main Reading Stage */}
      <div
        ref={scrollAreaRef}
        onScroll={handleScroll}
        onMouseUp={handleTextSelectionCapture}
        onTouchStart={(e) => {
          const touch = e.touches[0];
          if (touch) touchStartRef.current = { x: touch.clientX, y: touch.clientY };
        }}
        onTouchEnd={(e) => {
          handleTextSelectionCapture();
          if (prefs.layoutMode === 'paged' && !isChapterLocked && touchStartRef.current) {
            const touch = e.changedTouches[0];
            if (touch) {
              const dx = touch.clientX - touchStartRef.current.x;
              const dy = touch.clientY - touchStartRef.current.y;
              // Horizontal swipe threshold (RTL: swipe right->left or left->right turns pages)
              if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.4) {
                if (dx > 0) handleNextPageOrChapter();
                else handlePrevPageOrChapter();
              }
            }
          }
          touchStartRef.current = null;
        }}
        className={`relative flex-1 ${
          prefs.layoutMode === 'scroll' ? 'overflow-y-auto' : 'overflow-y-auto md:overflow-hidden'
        } overscroll-contain`}
      >
        <article
          className={`mx-auto w-full ${
            prefs.layoutMode === 'paged'
              ? 'px-7 pt-2 pb-3 md:px-10 md:py-8'
              : 'px-7 pt-4 pb-8 md:px-10 md:py-12'
          }`}
          style={{ maxWidth: `${measurePx + 80}px` }}
        >
          {/* Chapter Editorial Heading */}
          {showChapterHeader && (
            <header
              className="mb-4 pb-3 md:mb-7 md:border-b md:pb-5"
              style={{ borderColor: theme.border }}
            >
              <p className="tabular-fa hidden text-xs font-medium md:block" style={{ color: theme.muted }}>
                {formatChapterBadgeFa(activeChapter)} · {speaker?.nameFa ?? 'لول‌آپ فارسی'} · زمان مطالعه:{' '}
                {toPersianDigits(activeChapter.readingMinutes)} دقیقه
                {!unlocked && (
                  <>
                    {' '}
                    ·{' '}
                    <span style={{ color: activeChapter.isSample ? theme.accent : theme.muted }}>
                      {activeChapter.isSample ? 'نمونه رایگان' : 'نیاز به خرید نسخه کامل'}
                    </span>
                  </>
                )}
              </p>
              <h2
                className="font-disp mt-1 text-2xl leading-[1.25] text-balance md:mt-2.5 md:text-4xl"
                style={{ color: theme.ink }}
              >
                {activeChapter.titleFa}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed md:mt-2 md:text-sm" style={{ color: theme.muted }}>
                {activeChapter.subtitleFa}
              </p>
            </header>
          )}

          {/* LOCKED CHAPTER PAYWALL CARD */}
          {isChapterLocked ? (
            <div
              className="my-6 rounded-2xl border p-6 text-center md:p-10"
              style={{
                borderColor: theme.border,
                backgroundColor: theme.surface,
              }}
            >
              <div
                className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border"
                style={{ borderColor: theme.border, color: theme.accent }}
              >
                <Lock className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="font-disp mt-4 text-3xl leading-snug" style={{ color: theme.ink }}>
                ادامهٔ کتاب در نسخهٔ کامل در دسترس است.
              </h3>
              <p
                className="mx-auto mt-2.5 max-w-md text-sm leading-7"
                style={{ color: theme.muted }}
              >
                {actualSampleCount === 1
                  ? 'فصل اول به عنوان نمونه رایگان در اختیارت قرار گرفته است.'
                  : actualSampleCount > 1
                    ? `${toPersianDigits(actualSampleCount)} فصل اول به عنوان نمونه رایگان در اختیارت قرار گرفته‌اند.`
                    : 'بخش نمونه رایگان در اختیارت قرار گرفته است.'}{' '}
                با تکمیل سفارش، تمام {toPersianDigits(chapters.length)} فصل «{book.titleFa}» همراه با
                تمرین‌های اجرایی و قابلیت یادداشت‌گذاری دائمی بلافاصله همین‌جا باز می‌شوند.
              </p>

              <div
                className="mx-auto mt-6 flex max-w-sm items-center justify-between rounded-xl border px-4 py-3 text-xs"
                style={{ borderColor: theme.border, backgroundColor: theme.bg }}
              >
                <span style={{ color: theme.muted }}>نسخهٔ کامل کتابخوان</span>
                <span className="tabular-fa text-base font-black" style={{ color: theme.ink }}>
                  {formatToman(book.priceToman)} تومان
                </span>
              </div>

              <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => onUnlockCheckout(book)}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-6 text-sm font-black transition-opacity hover:opacity-90 sm:w-auto"
                  style={{ backgroundColor: theme.accent, color: theme.accentInk }}
                >
                  <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>افزودن به سبد و باز کردن کتاب کامل</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigateToChapter(chapters[0].id, 0)}
                  className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full border px-5 text-xs font-bold transition-opacity hover:opacity-80 sm:w-auto"
                  style={{ borderColor: theme.border, color: theme.ink }}
                >
                  بازگشت به فصل‌های نمونه
                </button>
              </div>
            </div>
          ) : (
            /* UNLOCKED PROSE CONTENT (SCROLL OR CURRENT PAGE) */
            <div className="reader-prose">
              {visibleBlocks.map((block) => (
                <AnnotatedProseBlock
                  key={block.sliceKey ?? block.id}
                  block={block}
                  highlights={currentHighlightsByBlock.get(block.id) ?? []}
                  theme={theme}
                  searchQuery={searchQuery}
                  isFlashed={flashedBlockId === block.id}
                  notesById={notesById}
                  activeNoteId={activeNotePopover?.noteId ?? null}
                  onSelectNoteRef={handleSelectNoteRef}
                  onClickHighlight={(hl) => {
                    setActiveNotePopover(null);
                    setPendingAnnotation(null);
                    setActiveHighlight(hl);
                    setActiveHighlightNoteDraft(hl.noteFa);
                  }}
                  onQuickAnnotateBlock={handleQuickAnnotateBlock}
                />
              ))}

              {/* Continuous Scroll Chapter Navigation Footer (Desktop + end of chapter) */}
              {prefs.layoutMode === 'scroll' && (
                <nav
                  aria-label="ناوبری فصل‌های کتاب"
                  className="mt-10 flex flex-col gap-3 border-t pt-6 sm:flex-row sm:items-center sm:justify-between"
                  style={{ borderColor: theme.border }}
                >
                  <button
                    type="button"
                    disabled={activeChapterIdx === 0}
                    onClick={() =>
                      activeChapterIdx > 0 &&
                      navigateToChapter(chapters[activeChapterIdx - 1].id, 0)
                    }
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border px-5 text-xs font-bold transition-opacity disabled:opacity-30"
                    style={{ borderColor: theme.border, color: theme.ink }}
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {activeChapterIdx > 0
                        ? `فصل قبل: ${chapters[activeChapterIdx - 1].titleFa}`
                        : 'ابتدای کتاب'}
                    </span>
                  </button>

                  {activeChapterIdx < chapters.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => navigateToChapter(chapters[activeChapterIdx + 1].id, 0)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-5 text-xs font-black transition-opacity hover:opacity-90"
                      style={{ backgroundColor: theme.accent, color: theme.accentInk }}
                    >
                      <span>
                        فصل بعد: {chapters[activeChapterIdx + 1].titleFa}
                        {!unlocked && !chapters[activeChapterIdx + 1].isSample ? ' (نسخه کامل)' : ''}
                      </span>
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : (
                    <span className="text-center text-xs font-bold" style={{ color: theme.muted }}>
                      پایان کتاب · تبریک برای اتمام مطالعه
                    </span>
                  )}
                </nav>
              )}
            </div>
          )}
        </article>
      </div>

      {/* MOBILE MINIMAL FOOTER (Thin progress line + hanging crimson bookmark ribbon + < ۳ از ۲۴ >) */}
      <footer
        className="relative z-20 shrink-0 px-7 pt-2 md:hidden"
        style={{
          backgroundColor: theme.bg,
          color: theme.ink,
          paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        }}
      >
        {/* Hairline Progress Track + Hanging Bookmark Ribbon */}
        <div className="relative pt-1 pb-2">
          <div
            className="relative h-[2px] w-full rounded-full"
            style={{ backgroundColor: theme.border }}
          >
            <div
              className="absolute top-0 right-0 h-full rounded-full transition-[width] duration-200"
              style={{
                width: `${Math.max(2, overallPercent)}%`,
                backgroundColor: theme.isDark ? theme.accent : '#8C857B',
              }}
            />
          </div>

          {/* Interactive Range Scrubber overlaid seamlessly on track (Paged mode — active chapter pages) */}
          {prefs.layoutMode === 'paged' && totalChapterPages > 1 && (
            <input
              type="range"
              min={1}
              max={totalChapterPages}
              step={1}
              value={clampedPageIndex + 1}
              aria-label="جست‌وجوی سریع صفحه در این فصل"
              onChange={(e) => handleJumpToChapterPage(Number(e.target.value))}
              className="absolute inset-x-0 -top-2 h-6 w-full cursor-pointer opacity-0"
            />
          )}

          {/* Crisp Hanging Bookmark Ribbon at Reading Anchor */}
          <button
            type="button"
            onClick={handleToggleBookmark}
            disabled={isChapterLocked}
            aria-label={activeChapterBookmark ? 'حذف نشانک این صفحه' : 'نشانک‌گذاری این صفحه'}
            aria-pressed={Boolean(activeChapterBookmark)}
            className="absolute top-[3px] flex h-10 w-10 items-start justify-center pt-0.5 transition-transform active:scale-90 disabled:opacity-35"
            style={{
              right: `${Math.min(
                94,
                Math.max(2, overallPercent * 0.92)
              )}%`,
              transform: 'translateX(50%)',
            }}
          >
            <svg
              viewBox="0 0 14 20"
              className="h-4 w-3 drop-shadow-xs"
              aria-hidden="true"
            >
              <path
                d="M1 0h12v19l-6-4.5L1 19V0z"
                fill="#D92D20"
                fillOpacity={activeChapterBookmark ? 1 : 0.85}
              />
            </svg>
          </button>
        </div>

        {/* Centered Minimal Page / Chapter Counter with Chevrons: › ۳ از ۲۴ ‹ */}
        <div className="mt-1 flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => {
              if (prefs.layoutMode === 'paged') {
                handlePrevPageOrChapter();
              } else if (activeChapterIdx > 0) {
                navigateToChapter(chapters[activeChapterIdx - 1].id, 0);
              }
            }}
            disabled={
              prefs.layoutMode === 'paged'
                ? activeChapterIdx === 0 && clampedPageIndex === 0
                : activeChapterIdx === 0
            }
            aria-label={prefs.layoutMode === 'paged' ? 'صفحه قبلی' : 'فصل قبلی'}
            className="flex h-11 w-11 items-center justify-center rounded-full transition-opacity active:opacity-60 disabled:opacity-25"
            style={{ color: theme.ink }}
          >
            <ChevronRight className="h-[18px] w-[18px] stroke-[2]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              setAppearanceOpen(false);
              setStudyInitialTab('toc');
              setStudyDrawerOpen(true);
            }}
            className="tabular-fa min-h-[44px] min-w-[84px] text-center text-[15px] font-medium tracking-tight"
            style={{ color: theme.ink }}
          >
            {prefs.layoutMode === 'paged' ? (
              <>
                {toPersianDigits(clampedPageIndex + 1)} از {toPersianDigits(totalChapterPages)}
              </>
            ) : (
              <>
                {toPersianDigits(activeChapterIdx + 1)} از {toPersianDigits(chapters.length)}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (prefs.layoutMode === 'paged') {
                handleNextPageOrChapter();
              } else if (activeChapterIdx < chapters.length - 1) {
                navigateToChapter(chapters[activeChapterIdx + 1].id, 0);
              }
            }}
            disabled={
              prefs.layoutMode === 'paged'
                ? activeChapterIdx === chapters.length - 1 &&
                  clampedPageIndex >= chapterPages.length - 1
                : activeChapterIdx === chapters.length - 1
            }
            aria-label={prefs.layoutMode === 'paged' ? 'صفحه بعدی' : 'فصل بعدی'}
            className="flex h-11 w-11 items-center justify-center rounded-full transition-opacity active:opacity-60 disabled:opacity-25"
            style={{ color: theme.ink }}
          >
            <ChevronLeft className="h-[18px] w-[18px] stroke-[2]" aria-hidden="true" />
          </button>
        </div>
      </footer>

      {/* DESKTOP BOTTOM BAR: Paged Navigation Controls OR Compact Scroll Status */}
      <footer
        className="relative z-20 hidden shrink-0 border-t px-6 py-2.5 md:block"
        style={{
          backgroundColor: theme.surface,
          borderColor: theme.border,
          color: theme.ink,
        }}
      >
        {prefs.layoutMode === 'paged' && !isChapterLocked ? (
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
            <button
              type="button"
              onClick={handlePrevPageOrChapter}
              disabled={activeChapterIdx === 0 && clampedPageIndex === 0}
              aria-label="صفحه قبلی"
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1 rounded-full border px-3.5 text-xs font-bold transition-opacity disabled:opacity-30"
              style={{ borderColor: theme.border, color: theme.ink }}
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
              <span>صفحه قبل</span>
            </button>

            <div className="flex flex-1 flex-col items-center gap-1">
              <div
                className="tabular-fa flex items-center gap-2 text-xs font-bold"
                style={{ color: theme.muted }}
              >
                <span>
                  صفحه {toPersianDigits(clampedPageIndex + 1)} از {toPersianDigits(totalChapterPages)}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  فصل {toPersianDigits(activeChapterIdx + 1)} از {toPersianDigits(chapters.length)}
                </span>
                <span aria-hidden="true">·</span>
                <span>کل کتاب {toPersianDigits(overallPercent)}٪</span>
              </div>
              {totalChapterPages > 1 && (
                <input
                  type="range"
                  min={1}
                  max={totalChapterPages}
                  step={1}
                  value={clampedPageIndex + 1}
                  aria-label="جست‌وجوی سریع صفحه در این فصل"
                  onChange={(e) => handleJumpToChapterPage(Number(e.target.value))}
                  className="h-1.5 w-full max-w-[260px] cursor-pointer"
                  style={{ accentColor: theme.accent }}
                />
              )}
            </div>

            <button
              type="button"
              onClick={handleNextPageOrChapter}
              disabled={
                activeChapterIdx === chapters.length - 1 &&
                clampedPageIndex >= chapterPages.length - 1
              }
              aria-label="صفحه بعدی"
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1 rounded-full px-3.5 text-xs font-black transition-opacity disabled:opacity-30"
              style={{ backgroundColor: theme.accent, color: theme.accentInk }}
            >
              <span>صفحه بعد</span>
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div
            className="mx-auto flex max-w-3xl items-center justify-between gap-3 text-xs"
            style={{ color: theme.muted }}
          >
            <span className="tabular-fa font-bold">
              پیشرفت کل کتاب: {toPersianDigits(overallPercent)}٪
            </span>
            <button
              type="button"
              onClick={() =>
                onChangePrefs({
                  ...prefs,
                  layoutMode: prefs.layoutMode === 'scroll' ? 'paged' : 'scroll',
                })
              }
              className="inline-flex min-h-[36px] items-center gap-1.5 font-bold underline underline-offset-4 transition-opacity hover:opacity-80"
              style={{ color: theme.ink }}
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {prefs.layoutMode === 'scroll' ? 'تغییر به صفحه‌بندی کتابی' : 'تغییر به اسکرول پیوسته'}
              </span>
            </button>
          </div>
        )}
      </footer>

      {/* Floating Composer for New Highlight + Personal Note */}
      {pendingAnnotation && (
        <div
          role="dialog"
          aria-label="افزودن هایلایت و یادداشت"
          className="fixed inset-x-4 bottom-20 z-30 mx-auto max-w-lg rounded-2xl border p-4 shadow-2xl md:bottom-20"
          style={{
            backgroundColor: theme.surface,
            borderColor: theme.accent,
            color: theme.ink,
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="line-clamp-2 text-xs leading-relaxed" style={{ color: theme.muted }}>
              «{pendingAnnotation.quoteFa}»
            </p>
            <button
              type="button"
              onClick={() => setPendingAnnotation(null)}
              aria-label="بستن پنجره هایلایت"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
              style={{ color: theme.muted }}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* 4 Swatch Buttons */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {SWATCH_ORDER.map((colorId) => {
                const swatch = HIGHLIGHT_COLORS[colorId];
                const selected = pendingColor === colorId;
                return (
                  <button
                    key={colorId}
                    type="button"
                    onClick={() => setPendingColor(colorId)}
                    aria-label={`رنگ هایلایت ${swatch.labelFa}`}
                    aria-pressed={selected}
                    className="flex h-9 w-9 items-center justify-center rounded-full border-2 transition-transform active:scale-95"
                    style={{
                      backgroundColor: swatch.swatch,
                      borderColor: selected ? theme.ink : 'transparent',
                    }}
                  >
                    {selected && <Check className="h-4 w-4 text-[#080808]" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => handleSavePendingAnnotation(pendingColor)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-xs font-black"
              style={{ backgroundColor: theme.accent, color: theme.accentInk }}
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>ذخیره هایلایت</span>
            </button>
          </div>

          <textarea
            rows={2}
            value={pendingNote}
            onChange={(e) => setPendingNote(e.target.value)}
            placeholder="یادداشت شخصی روی این بخش (اختیاری)..."
            className="mt-3 w-full rounded-xl border p-2.5 text-xs leading-relaxed focus:outline-none"
            style={{
              backgroundColor: theme.bg,
              borderColor: theme.border,
              color: theme.ink,
            }}
          />
        </div>
      )}

      {/* Existing Highlight Inspector / Editor */}
      {activeHighlight && (
        <div
          role="dialog"
          aria-label="ویرایش هایلایت و یادداشت"
          className="fixed inset-x-4 bottom-20 z-30 mx-auto max-w-lg rounded-2xl border p-4 shadow-2xl"
          style={{
            backgroundColor: theme.surface,
            borderColor: theme.border,
            color: theme.ink,
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="line-clamp-2 text-xs leading-relaxed" style={{ color: theme.muted }}>
              «{activeHighlight.quoteFa}»
            </p>
            <button
              type="button"
              onClick={() => setActiveHighlight(null)}
              aria-label="بستن ویرایش هایلایت"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
              style={{ color: theme.muted }}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {SWATCH_ORDER.map((colorId) => {
                const swatch = HIGHLIGHT_COLORS[colorId];
                const selected = activeHighlight.color === colorId;
                return (
                  <button
                    key={colorId}
                    type="button"
                    onClick={() => {
                      onUpdateHighlight(activeHighlight.id, { color: colorId });
                      setActiveHighlight({ ...activeHighlight, color: colorId });
                    }}
                    aria-label={`تغییر رنگ به ${swatch.labelFa}`}
                    className="flex h-8 w-8 items-center justify-center rounded-full border-2"
                    style={{
                      backgroundColor: swatch.swatch,
                      borderColor: selected ? theme.ink : 'transparent',
                    }}
                  >
                    {selected && <Check className="h-3.5 w-3.5 text-[#080808]" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                onRemoveHighlight(activeHighlight.id);
                setActiveHighlight(null);
                setReaderToast('هایلایت حذف شد.');
              }}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-bold text-rose-400 hover:opacity-80"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>حذف</span>
            </button>
          </div>

          <textarea
            rows={2}
            value={activeHighlightNoteDraft}
            onChange={(e) => setActiveHighlightNoteDraft(e.target.value)}
            placeholder="یادداشت شخصی..."
            className="mt-3 w-full rounded-xl border p-2.5 text-xs leading-relaxed focus:outline-none"
            style={{
              backgroundColor: theme.bg,
              borderColor: theme.border,
              color: theme.ink,
            }}
          />

          <div className="mt-2.5 flex justify-end">
            <button
              type="button"
              onClick={() => {
                onUpdateHighlight(activeHighlight.id, {
                  noteFa: activeHighlightNoteDraft.trim(),
                });
                setActiveHighlight(null);
                setReaderToast('یادداشت به‌روزرسانی شد.');
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 text-xs font-black"
              style={{ backgroundColor: theme.accent, color: theme.accentInk }}
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>ذخیره تغییرات</span>
            </button>
          </div>
        </div>
      )}

      {/* Accessible Footnote / Endnote Popover */}
      {activeNotePopover && (() => {
        const activeNote = notesById.get(activeNotePopover.noteId);
        if (!activeNote) return null;
        const markerLabel = formatNoteMarkerLabel(activeNote);
        return (
          <div
            role="dialog"
            aria-modal="false"
            aria-label={`پانوشت ${markerLabel}`}
            className="fixed inset-x-4 bottom-20 z-30 mx-auto max-w-lg rounded-2xl border p-4 shadow-2xl md:bottom-16"
            style={{
              backgroundColor: theme.surface,
              borderColor: theme.accent,
              color: theme.ink,
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="inline-flex min-h-[26px] min-w-[26px] shrink-0 items-center justify-center rounded-lg px-2 text-xs font-black"
                  style={{ backgroundColor: theme.accent, color: theme.accentInk }}
                >
                  <bdi dir={activeNote.numberingSystem === 'latin' ? 'ltr' : 'rtl'}>
                    {markerLabel}
                  </bdi>
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold" style={{ color: theme.muted }}>
                    {activeNote.kind === 'endnote' ? 'پی‌نوشت' : 'پانوشت'}
                  </p>
                  {activeNote.titleFa && (
                    <h4 className="truncate text-xs font-black" style={{ color: theme.ink }}>
                      {activeNote.titleFa}
                    </h4>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveNotePopover(null)}
                aria-label="بستن پانوشت"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-opacity hover:opacity-80"
                style={{ borderColor: theme.border, color: theme.muted }}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div
              className="mt-3 max-h-[38vh] space-y-2.5 overflow-y-auto overscroll-contain text-xs leading-7 md:text-sm md:leading-7"
              style={{ color: theme.ink }}
            >
              {activeNote.paragraphsFa.map((para, pIdx) => (
                <p key={`${activeNote.id}-pop-${pIdx}`}>
                  {splitMixedDirectionRuns(para).map((run, rIdx) =>
                    run.isLtr ? (
                      <bdi
                        key={`${activeNote.id}-pop-${pIdx}-ltr-${rIdx}`}
                        dir="ltr"
                        className="font-en inline"
                        style={{ unicodeBidi: 'isolate' }}
                      >
                        {run.text}
                      </bdi>
                    ) : (
                      <Fragment key={`${activeNote.id}-pop-${pIdx}-rtl-${rIdx}`}>
                        {run.text}
                      </Fragment>
                    )
                  )}
                </p>
              ))}
            </div>

            <div
              className="mt-3.5 flex items-center justify-between gap-2 border-t pt-3"
              style={{ borderColor: theme.border }}
            >
              <button
                type="button"
                onClick={handleOpenFullEndnote}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-opacity hover:opacity-85"
                style={{
                  borderColor: theme.border,
                  backgroundColor: theme.surfaceElevated,
                  color: theme.ink,
                }}
              >
                <BookMarked className="h-3.5 w-3.5 shrink-0" style={{ color: theme.accent }} aria-hidden="true" />
                <span>مشاهده در بخش پانوشت‌ها</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveNotePopover(null)}
                className="inline-flex min-h-[38px] items-center rounded-full px-3.5 text-xs font-bold"
                style={{ color: theme.muted }}
              >
                بستن
              </button>
            </div>
          </div>
        );
      })()}

      {/* Floating Return-to-Original-Reading-Position Action (when navigated to an endnotes chapter) */}
      {noteReturnOrigin && !studyDrawerOpen && !activeNotePopover && activeChapter.id !== noteReturnOrigin.chapterId && (
        <div className="fixed bottom-16 left-1/2 z-30 -translate-x-1/2 md:bottom-14">
          <button
            type="button"
            onClick={handleReturnToNoteOrigin}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border px-4 text-xs font-black shadow-xl transition-transform hover:scale-[1.02]"
            style={{
              backgroundColor: theme.accent,
              borderColor: theme.accent,
              color: theme.accentInk,
            }}
          >
            <CornerUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>بازگشت به متن اصلی (پانوشت {noteReturnOrigin.noteLabelFa})</span>
          </button>
        </div>
      )}

      {/* Subtle Reader Status Toast */}
      {readerToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 left-1/2 z-30 -translate-x-1/2 rounded-full border px-4 py-2 text-xs font-bold shadow-lg"
          style={{
            backgroundColor: theme.surfaceElevated,
            borderColor: theme.accent,
            color: theme.ink,
          }}
        >
          {readerToast}
        </div>
      )}

      {/* Appearance Popover / Sheet */}
      <ReaderAppearancePanel
        open={appearanceOpen}
        prefs={prefs}
        theme={theme}
        onChangePrefs={onChangePrefs}
        onClose={() => setAppearanceOpen(false)}
      />

      {/* Study Drawer (TOC + Search + Bookmarks & Notes + Optional Structured Endnotes) */}
      <ReaderStudyDrawer
        key={`${studyDrawerOpen}-${studyInitialTab}-${focusedEndnoteId ?? ''}`}
        open={studyDrawerOpen}
        initialTab={studyInitialTab}
        bookTitleFa={book.titleFa}
        pdfUrl={manuscript.pdfUrl}
        chapters={chapters}
        activeChapterId={activeChapter.id}
        unlocked={unlocked}
        bookmarks={bookmarks}
        highlights={highlights}
        bookNotes={bookNotes}
        noteBacklinks={noteBacklinks}
        focusedNoteId={focusedEndnoteId}
        hasReturnOrigin={Boolean(noteReturnOrigin)}
        onReturnToOrigin={handleReturnToNoteOrigin}
        theme={theme}
        searchQuery={searchQuery}
        onChangeSearchQuery={setSearchQuery}
        onSelectChapter={(chapId) => navigateToChapter(chapId, 0)}
        onJumpToPassage={handleJumpToPassage}
        onRemoveBookmark={onRemoveBookmark}
        onUpdateHighlightNote={(hlId, noteFa) => onUpdateHighlight(hlId, { noteFa })}
        onRemoveHighlight={onRemoveHighlight}
        onClose={() => setStudyDrawerOpen(false)}
      />
    </div>
  );
}
