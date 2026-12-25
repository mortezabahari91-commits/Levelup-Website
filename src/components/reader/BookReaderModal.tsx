import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  List,
  Lock,
  Search,
  Settings,
  ShoppingBag,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import type { Product, Speaker } from '../../data/catalog';
import { getBookManuscript } from '../../data/books';
import { formatToman, toPersianDigits } from '../../utils/catalog';
import {
  HIGHLIGHT_COLORS,
  MEASURE_WIDTH_PX,
  calculateBookPercent,
  getFontCssFamily,
  paginateChapterBlocks,
  resolveReaderTheme,
  type BookContentBlock,
  type BookProgressRecord,
  type HighlightColorId,
  type ReaderBookmark,
  type ReaderHighlight,
  type ReaderPreferences,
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
  const manuscript = book ? getBookManuscript(book.id) : undefined;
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
  const [readerToast, setReaderToast] = useState<string | null>(null);
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 820,
  }));
  const [stageSize, setStageSize] = useState<{ width: number; height: number } | null>(null);
  const [fontsLoadedTick, setFontsLoadedTick] = useState(0);

  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const lastOpenedBookRef = useRef<string | null>(null);
  const pendingScrollRestoreRef = useRef<number | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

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

  useEffect(() => {
    if (!book) return;
    const el = scrollAreaRef.current;
    if (!el) return;

    const update = () => {
      const w = Math.round(el.clientWidth);
      const h = Math.round(el.clientHeight);
      if (w > 0 && h > 0) {
        setStageSize((prev) => (prev && prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    };

    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [book]);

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
    setAppearanceOpen(false);
    setStudyDrawerOpen(false);
    setPendingAnnotation(null);
    setActiveHighlight(null);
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

  const allChapterPages = useMemo(() => {
    // Reference fontsLoadedTick so pagination re-measures once webfonts finish loading
    void fontsLoadedTick;
    return chapters.map((ch) => {
      if (!unlocked && !ch.isSample) return [];
      return paginateChapterBlocks(ch.blocks, {
        viewportWidth: viewport.width,
        viewportHeight: viewport.height,
        stageWidth: stageSize?.width,
        stageHeight: stageSize?.height,
        fontSizePx: prefs.fontSizePx,
        lineHeight: prefs.lineHeight,
        measurePx,
        fontCss,
      });
    });
  }, [
    chapters,
    unlocked,
    viewport.width,
    viewport.height,
    stageSize?.width,
    stageSize?.height,
    prefs.fontSizePx,
    prefs.lineHeight,
    measurePx,
    fontCss,
    fontsLoadedTick,
  ]);

  const chapterPages = allChapterPages[activeChapterIdx] ?? [];

  const { currentGlobalPage, totalBookPages } = useMemo(() => {
    let total = 0;
    let beforeActive = 0;
    allChapterPages.forEach((pages, idx) => {
      const count = Math.max(1, pages.length);
      if (idx < activeChapterIdx) beforeActive += count;
      total += count;
    });
    const clampedIdx = Math.min(Math.max(0, pageIndex), Math.max(0, chapterPages.length - 1));
    return {
      currentGlobalPage: Math.min(total, beforeActive + clampedIdx + 1),
      totalBookPages: Math.max(1, total),
    };
  }, [allChapterPages, activeChapterIdx, chapterPages.length, pageIndex]);

  // Keep pageIndex clamped when font size / layout changes dynamically
  const clampedPageIndex = Math.min(
    Math.max(0, pageIndex),
    Math.max(0, chapterPages.length - 1)
  );

  useEffect(() => {
    if (pageIndex !== clampedPageIndex) {
      setPageIndex(clampedPageIndex);
    }
  }, [pageIndex, clampedPageIndex]);

  // Restore scroll offset when opening a book in continuous scroll mode
  useEffect(() => {
    if (!book || prefs.layoutMode !== 'scroll' || pendingScrollRestoreRef.current === null) return;
    const ratio = pendingScrollRestoreRef.current;
    pendingScrollRestoreRef.current = null;
    const raf = window.requestAnimationFrame(() => {
      const el = scrollAreaRef.current;
      if (!el) return;
      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      el.scrollTop = Math.round(maxScroll * ratio);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [book, activeChapterId, prefs.layoutMode]);

  // Persist reading progress cleanly
  const persistProgress = useCallback(
    (chapId: string, chapIdx: number, nextScrollRatio: number, nextPageIndex: number) => {
      if (!book || chapters.length === 0) return;
      const ratioInChapter =
        prefs.layoutMode === 'paged'
          ? (nextPageIndex + 1) / Math.max(1, chapterPages.length)
          : nextScrollRatio;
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

  const navigateToChapter = useCallback(
    (nextChapterId: string, targetPageIndex = 0) => {
      const idx = chapters.findIndex((c) => c.id === nextChapterId);
      if (idx < 0) return;
      setActiveChapterId(nextChapterId);
      setPageIndex(targetPageIndex);
      setScrollRatio(0);
      setPendingAnnotation(null);
      setActiveHighlight(null);
      if (scrollAreaRef.current) {
        scrollAreaRef.current.scrollTop = 0;
      }
      persistProgress(nextChapterId, idx, 0, targetPageIndex);
    },
    [chapters, persistProgress]
  );

  const handleNextPageOrChapter = useCallback(() => {
    if (!activeChapter) return;
    if (clampedPageIndex < chapterPages.length - 1) {
      const nextIdx = clampedPageIndex + 1;
      setPageIndex(nextIdx);
      const nextRatio = nextIdx / Math.max(1, chapterPages.length - 1);
      setScrollRatio(nextRatio);
      persistProgress(activeChapter.id, activeChapterIdx, nextRatio, nextIdx);
    } else if (activeChapterIdx < chapters.length - 1) {
      navigateToChapter(chapters[activeChapterIdx + 1].id, 0);
    }
  }, [
    activeChapter,
    activeChapterIdx,
    chapterPages.length,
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
      persistProgress(activeChapter.id, activeChapterIdx, prevRatio, prevIdx);
    } else if (activeChapterIdx > 0) {
      const prevChapPages = allChapterPages[activeChapterIdx - 1] ?? [];
      const lastPageOfPrev = Math.max(0, prevChapPages.length - 1);
      navigateToChapter(chapters[activeChapterIdx - 1].id, lastPageOfPrev);
    }
  }, [
    activeChapter,
    activeChapterIdx,
    allChapterPages,
    chapterPages.length,
    chapters,
    clampedPageIndex,
    navigateToChapter,
    persistProgress,
  ]);

  const handleJumpToGlobalPage = useCallback(
    (targetGlobalPage: number) => {
      const clampedTarget = Math.max(1, Math.min(totalBookPages, targetGlobalPage));
      let acc = 0;
      for (let i = 0; i < chapters.length; i++) {
        const count = Math.max(1, (allChapterPages[i] ?? []).length);
        if (clampedTarget <= acc + count) {
          const targetLocalPage = clampedTarget - acc - 1;
          navigateToChapter(chapters[i].id, Math.max(0, targetLocalPage));
          return;
        }
        acc += count;
      }
    },
    [allChapterPages, chapters, navigateToChapter, totalBookPages]
  );

  // Keyboard shortcuts: Escape closes popovers/reader; RTL Left = Next page, Right = Prev page in Paged Mode
  useEffect(() => {
    if (!book) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA';

      if (e.key === 'Escape') {
        e.stopPropagation();
        if (pendingAnnotation) setPendingAnnotation(null);
        else if (activeHighlight) setActiveHighlight(null);
        else if (appearanceOpen) setAppearanceOpen(false);
        else if (studyDrawerOpen) setStudyDrawerOpen(false);
        else onClose();
        return;
      }

      if (isTyping || appearanceOpen || studyDrawerOpen || prefs.layoutMode !== 'paged' || isChapterLocked) {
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

  // Continuous scroll listener
  const handleScroll = useCallback(() => {
    if (!activeChapter || prefs.layoutMode !== 'scroll' || isChapterLocked) return;
    const el = scrollAreaRef.current;
    if (!el) return;
    const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
    const ratio = Math.max(0, Math.min(1, el.scrollTop / maxScroll));
    setScrollRatio(ratio);
    persistProgress(activeChapter.id, activeChapterIdx, ratio, clampedPageIndex);
  }, [activeChapter, activeChapterIdx, clampedPageIndex, isChapterLocked, persistProgress, prefs.layoutMode]);

  // Jump to exact block from TOC, Search, Bookmark, or Highlight
  const handleJumpToPassage = useCallback(
    (chapterId: string, blockId: string, highlightQuery?: string) => {
      const targetChapter = chapters.find((c) => c.id === chapterId);
      if (!targetChapter) return;
      if (highlightQuery !== undefined) {
        setSearchQuery(highlightQuery);
      }

      if (prefs.layoutMode === 'paged') {
        const targetPages = paginateChapterBlocks(targetChapter.blocks, {
          viewportWidth: viewport.width,
          viewportHeight: viewport.height,
          stageWidth: stageSize?.width,
          stageHeight: stageSize?.height,
          fontSizePx: prefs.fontSizePx,
          lineHeight: prefs.lineHeight,
          measurePx,
          fontCss,
        });
        const foundPage = targetPages.findIndex((p) => p.blocks.some((b) => b.id === blockId));
        navigateToChapter(chapterId, foundPage >= 0 ? foundPage : 0);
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
    [
      chapters,
      fontCss,
      measurePx,
      navigateToChapter,
      prefs.fontSizePx,
      prefs.layoutMode,
      prefs.lineHeight,
      stageSize?.height,
      stageSize?.width,
      viewport.height,
      viewport.width,
    ]
  );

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

  if (!book || !manuscript || !activeChapter) return null;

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
                const numberedMatch = activeChapter.titleFa.match(/^فصل\s+([۰-۹0-9]+)/);
                const explicitNumberedCount = chapters.filter((c) =>
                  /^فصل\s+[۰-۹0-9]+/.test(c.titleFa)
                ).length;
                if (activeChapter.index === 0) return 'پیش‌گفتار';
                if (/^مقدمه/.test(activeChapter.titleFa)) return 'مقدمه';
                if (/^جمع‌بندی/.test(activeChapter.titleFa)) return 'جمع‌بندی';
                if (numberedMatch) {
                  return `فصل ${toPersianDigits(numberedMatch[1])} از ${toPersianDigits(
                    explicitNumberedCount || chapters.length
                  )}`;
                }
                return `فصل ${toPersianDigits(activeChapter.index)} از ${toPersianDigits(
                  chapters.filter((c) => c.index > 0).length || chapters.length
                )}`;
              })()}{' '}
              · {unlocked ? 'نسخهٔ کامل' : activeChapter.isSample ? 'نمونه رایگان' : 'قفل‌شده'}
            </p>
          </div>
        </div>

        {/* Left Zone (RTL end): Optional PDF, Bookmark, Search, TOC/Study, Appearance */}
        <div className="flex shrink-0 items-center gap-1.5">
          {manuscript.pdfUrl && (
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
                {(() => {
                  const numberedMatch = activeChapter.titleFa.match(/^فصل\s+([۰-۹0-9]+)/);
                  if (activeChapter.index === 0) return 'پیش‌گفتار';
                  if (/^مقدمه/.test(activeChapter.titleFa)) return 'مقدمه';
                  if (/^جمع‌بندی/.test(activeChapter.titleFa)) return 'جمع‌بندی';
                  if (numberedMatch) return `فصل ${toPersianDigits(numberedMatch[1])}`;
                  return `فصل ${toPersianDigits(String(activeChapter.index).padStart(2, '0'))}`;
                })()}{' '}
                · {speaker?.nameFa ?? 'لول‌آپ فارسی'} · زمان مطالعه:{' '}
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
                فصل‌های ۱ و ۲ به عنوان نمونه رایگان در اختیارت قرار گرفتند. با تکمیل سفارش، تمام{' '}
                {toPersianDigits(chapters.length)} فصل «{book.titleFa}» همراه با تمرین‌های اجرایی و
                قابلیت یادداشت‌گذاری دائمی بلافاصله همین‌جا باز می‌شوند.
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
                  onClickHighlight={(hl) => {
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
                width: `${
                  prefs.layoutMode === 'paged'
                    ? Math.max(2, Math.round((currentGlobalPage / totalBookPages) * 100))
                    : overallPercent
                }%`,
                backgroundColor: theme.isDark ? theme.accent : '#8C857B',
              }}
            />
          </div>

          {/* Interactive Range Scrubber overlaid seamlessly on track (Paged mode) */}
          {prefs.layoutMode === 'paged' && totalBookPages > 1 && (
            <input
              type="range"
              min={1}
              max={totalBookPages}
              step={1}
              value={currentGlobalPage}
              aria-label="جست‌وجوی سریع صفحه در کتاب"
              onChange={(e) => handleJumpToGlobalPage(Number(e.target.value))}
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
                Math.max(
                  2,
                  prefs.layoutMode === 'paged'
                    ? ((currentGlobalPage - 1) / Math.max(1, totalBookPages - 1)) * 92
                    : overallPercent * 0.92
                )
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
                {toPersianDigits(currentGlobalPage)} از {toPersianDigits(totalBookPages)}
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
                  صفحه {toPersianDigits(currentGlobalPage)} از {toPersianDigits(totalBookPages)}
                </span>
                <span aria-hidden="true">·</span>
                <span>کل کتاب {toPersianDigits(overallPercent)}٪</span>
              </div>
              {totalBookPages > 1 && (
                <input
                  type="range"
                  min={1}
                  max={totalBookPages}
                  step={1}
                  value={currentGlobalPage}
                  aria-label="جست‌وجوی سریع صفحه در کتاب"
                  onChange={(e) => handleJumpToGlobalPage(Number(e.target.value))}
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

      {/* Study Drawer (TOC + Search + Bookmarks & Notes) */}
      <ReaderStudyDrawer
        key={`${studyDrawerOpen}-${studyInitialTab}`}
        open={studyDrawerOpen}
        initialTab={studyInitialTab}
        bookTitleFa={book.titleFa}
        pdfUrl={manuscript.pdfUrl}
        chapters={chapters}
        activeChapterId={activeChapter.id}
        unlocked={unlocked}
        bookmarks={bookmarks}
        highlights={highlights}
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
