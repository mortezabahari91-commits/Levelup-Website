import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Product, Speaker } from '../../data/catalog';
import { getCachedBookManuscript, loadBookManuscript } from '../../data/books';
import { toPersianDigits } from '../../utils/catalog';
import {
  ChapterPaginationCache,
  MEASURE_WIDTH_PX,
  buildNoteBacklinkIndex,
  buildNoteIndex,
  calculateBookPercent,
  ensureReaderFontsLoaded,
  extractReadingAnchorFromPage,
  formatChapterBadgeFa,
  formatNoteMarkerLabel,
  getFontCssFamily,
  resolveAnchorPageIndex,
  resolveReaderTheme,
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
import { ReaderLoadingStates } from './ReaderLoadingStates';
import { ReaderHeaderBars } from './ReaderHeaderBars';
import { ReaderFooterBars } from './ReaderFooterBars';
import { ReaderPaywallCard } from './ReaderPaywallCard';
import {
  ReaderAnnotationOverlays,
  type ActiveNotePopoverState,
  type NoteReturnOriginState,
  type PendingAnnotation,
} from './ReaderAnnotationOverlays';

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

    ensureReaderFontsLoaded();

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
      <ReaderLoadingStates
        bookTitleFa={book.titleFa}
        loadState={loadState}
        loadError={loadError}
        theme={theme}
        scopedVars={scopedVars}
        onRetry={() => setReloadNonce((n) => n + 1)}
        onClose={onClose}
      />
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
      <ReaderHeaderBars
        book={book}
        chapters={chapters}
        activeChapter={activeChapter}
        unlocked={unlocked}
        isChapterLocked={isChapterLocked}
        hasActiveBookmark={Boolean(activeChapterBookmark)}
        pdfUrl={manuscript.pdfUrl}
        overallPercent={overallPercent}
        studyCount={studyCount}
        appearanceOpen={appearanceOpen}
        theme={theme}
        onOpenStudyDrawer={(tab) => {
          setAppearanceOpen(false);
          setStudyInitialTab(tab);
          setStudyDrawerOpen(true);
        }}
        onToggleAppearance={() => {
          setStudyDrawerOpen(false);
          setAppearanceOpen((prev) => !prev);
        }}
        onToggleBookmark={handleToggleBookmark}
        onClose={onClose}
      />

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
            <ReaderPaywallCard
              book={book}
              totalChapters={chapters.length}
              actualSampleCount={actualSampleCount}
              theme={theme}
              onUnlockCheckout={onUnlockCheckout}
              onBackToSample={() => navigateToChapter(chapters[0].id, 0)}
            />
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

      <ReaderFooterBars
        layoutMode={prefs.layoutMode}
        activeChapterIdx={activeChapterIdx}
        totalChapters={chapters.length}
        clampedPageIndex={clampedPageIndex}
        totalChapterPages={totalChapterPages}
        overallPercent={overallPercent}
        isChapterLocked={isChapterLocked}
        hasActiveBookmark={Boolean(activeChapterBookmark)}
        theme={theme}
        onPrevPageOrChapter={handlePrevPageOrChapter}
        onNextPageOrChapter={handleNextPageOrChapter}
        onNavigateRelativeChapter={(delta) => {
          const targetIdx = activeChapterIdx + delta;
          if (targetIdx >= 0 && targetIdx < chapters.length) {
            navigateToChapter(chapters[targetIdx].id, 0);
          }
        }}
        onJumpToChapterPage={handleJumpToChapterPage}
        onToggleBookmark={handleToggleBookmark}
        onOpenToc={() => {
          setAppearanceOpen(false);
          setStudyInitialTab('toc');
          setStudyDrawerOpen(true);
        }}
        onToggleLayoutMode={() =>
          onChangePrefs({
            ...prefs,
            layoutMode: prefs.layoutMode === 'scroll' ? 'paged' : 'scroll',
          })
        }
      />

      <ReaderAnnotationOverlays
        theme={theme}
        pendingAnnotation={pendingAnnotation}
        pendingColor={pendingColor}
        pendingNote={pendingNote}
        activeHighlight={activeHighlight}
        activeHighlightNoteDraft={activeHighlightNoteDraft}
        activeNotePopover={activeNotePopover}
        notesById={notesById}
        noteReturnOrigin={noteReturnOrigin}
        activeChapterId={activeChapter.id}
        studyDrawerOpen={studyDrawerOpen}
        readerToast={readerToast}
        onChangePendingColor={setPendingColor}
        onChangePendingNote={setPendingNote}
        onSavePendingAnnotation={handleSavePendingAnnotation}
        onClosePendingAnnotation={() => setPendingAnnotation(null)}
        onUpdateActiveHighlightColor={(colorId) => {
          if (!activeHighlight) return;
          onUpdateHighlight(activeHighlight.id, { color: colorId });
          setActiveHighlight({ ...activeHighlight, color: colorId });
        }}
        onChangeActiveHighlightNoteDraft={setActiveHighlightNoteDraft}
        onSaveActiveHighlightNote={() => {
          if (!activeHighlight) return;
          onUpdateHighlight(activeHighlight.id, {
            noteFa: activeHighlightNoteDraft.trim(),
          });
          setActiveHighlight(null);
          setReaderToast('یادداشت به‌روزرسانی شد.');
        }}
        onDeleteActiveHighlight={() => {
          if (!activeHighlight) return;
          onRemoveHighlight(activeHighlight.id);
          setActiveHighlight(null);
          setReaderToast('هایلایت حذف شد.');
        }}
        onCloseActiveHighlight={() => setActiveHighlight(null)}
        onOpenFullEndnote={handleOpenFullEndnote}
        onCloseNotePopover={() => setActiveNotePopover(null)}
        onReturnToNoteOrigin={handleReturnToNoteOrigin}
      />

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
