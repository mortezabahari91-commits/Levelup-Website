import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CLIPS,
  PRODUCTS,
  SPEAKERS,
  getProductById,
  getSpeakerById,
  getSpeakerBySlug,
  type ClipItem,
  type Product,
  type ProductFormat,
} from './data/catalog';
import {
  addToCart,
  calculateCartCount,
  parseSpeakerHash,
  removeFromCart,
  sanitizeStoredCart,
  sanitizeStoredOrders,
  updateCartQty,
  type AccessFilter,
  type CartItem,
  type CatalogFilterState,
  type OrderRecord,
} from './utils/catalog';
import { TopBar } from './components/TopBar';
import { OpeningHero } from './components/OpeningHero';
import { SpeakerShowcase } from './components/SpeakerShowcase';
import { CatalogHub } from './components/CatalogHub';
import { ClipsSection } from './components/ClipsSection';
import { ClosingLeadScene } from './components/ClosingLeadScene';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { ClipModal } from './components/ClipModal';
import { MobileBottomNav } from './components/MobileBottomNav';
import { LibraryDrawer } from './components/LibraryDrawer';
import { QuickSearchModal } from './components/QuickSearchModal';
import { BookReaderModal } from './components/reader/BookReaderModal';
import { READABLE_BOOK_IDS } from './data/books';
import {
  DEFAULT_READER_PREFS,
  sanitizeReaderAnnotations,
  sanitizeReaderPrefs,
  sanitizeReaderProgress,
  type BookProgressRecord,
  type ReaderAnnotationsStore,
  type ReaderBookmark,
  type ReaderHighlight,
  type ReaderPreferences,
} from './utils/reader';

const CART_STORAGE_KEY = 'lu_cart';
const ORDERS_STORAGE_KEY = 'lu_orders';
const READER_PREFS_KEY = 'lu_reader_prefs';
const READER_PROGRESS_KEY = 'lu_reader_progress';
const READER_ANNOTATIONS_KEY = 'lu_reader_annotations';

const DEFAULT_FILTER: CatalogFilterState = {
  speakerId: 'all',
  format: 'all',
  access: 'all',
  query: '',
  sortBy: 'featured',
};

function readInitialReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  const queryRm = /[?&]rm=1(?:&|$)/.test(window.location.search);
  const mediaRm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  return queryRm || mediaRm;
}

function readInitialSpeakerId(): string {
  if (typeof window === 'undefined') return SPEAKERS[0].id;
  const slug = parseSpeakerHash(window.location.hash);
  if (slug) {
    const found = getSpeakerBySlug(slug);
    if (found) return found.id;
  }
  return SPEAKERS[0].id;
}

const VALID_PRODUCT_IDS = new Set(PRODUCTS.map((p) => p.id));

function readStoredCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeStoredCart(JSON.parse(raw), VALID_PRODUCT_IDS);
  } catch {
    return [];
  }
}

function readStoredOrders(): OrderRecord[] {
  try {
    const raw = window.localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeStoredOrders(JSON.parse(raw));
  } catch {
    return [];
  }
}

function readStoredReaderPrefs(): ReaderPreferences {
  try {
    const raw = window.localStorage.getItem(READER_PREFS_KEY);
    if (!raw) {
      const isMobileViewport =
        typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767px)').matches;
      if (isMobileViewport) {
        return {
          ...DEFAULT_READER_PREFS,
          layoutMode: 'paged',
          themePreset: 'sepia',
        };
      }
      return DEFAULT_READER_PREFS;
    }
    return sanitizeReaderPrefs(JSON.parse(raw));
  } catch {
    return DEFAULT_READER_PREFS;
  }
}

function readStoredReaderProgress(): Record<string, BookProgressRecord> {
  try {
    const raw = window.localStorage.getItem(READER_PROGRESS_KEY);
    if (!raw) return {};
    return sanitizeReaderProgress(JSON.parse(raw), READABLE_BOOK_IDS);
  } catch {
    return {};
  }
}

function readStoredReaderAnnotations(): ReaderAnnotationsStore {
  try {
    const raw = window.localStorage.getItem(READER_ANNOTATIONS_KEY);
    if (!raw) return { bookmarks: [], highlights: [] };
    return sanitizeReaderAnnotations(JSON.parse(raw), READABLE_BOOK_IDS);
  } catch {
    return { bookmarks: [], highlights: [] };
  }
}

export function App() {
  const [reducedMotion] = useState<boolean>(readInitialReducedMotion);
  const [activeSpeakerId, setActiveSpeakerId] = useState<string>(readInitialSpeakerId);
  const [catalogFilter, setCatalogFilter] = useState<CatalogFilterState>(DEFAULT_FILTER);
  const [cart, setCart] = useState<CartItem[]>(readStoredCart);
  const [orders, setOrders] = useState<OrderRecord[]>(readStoredOrders);
  const [readerPrefs, setReaderPrefs] = useState<ReaderPreferences>(readStoredReaderPrefs);
  const [readerProgress, setReaderProgress] =
    useState<Record<string, BookProgressRecord>>(readStoredReaderProgress);
  const [readerAnnotations, setReaderAnnotations] =
    useState<ReaderAnnotationsStore>(readStoredReaderAnnotations);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedClip, setSelectedClip] = useState<ClipItem | null>(null);
  const [activeReaderBook, setActiveReaderBook] = useState<Product | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<string>('opening');

  // Sync reduced motion class on <html>
  useEffect(() => {
    if (reducedMotion) {
      document.documentElement.classList.add('rm');
    } else {
      document.documentElement.classList.remove('rm');
    }
  }, [reducedMotion]);

  // Persist cart, orders, and reader data to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      /* ignore storage errors */
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
    } catch {
      /* ignore storage errors */
    }
  }, [orders]);

  useEffect(() => {
    try {
      window.localStorage.setItem(READER_PREFS_KEY, JSON.stringify(readerPrefs));
    } catch {
      /* ignore storage errors */
    }
  }, [readerPrefs]);

  useEffect(() => {
    try {
      window.localStorage.setItem(READER_PROGRESS_KEY, JSON.stringify(readerProgress));
    } catch {
      /* ignore storage errors */
    }
  }, [readerProgress]);

  useEffect(() => {
    try {
      window.localStorage.setItem(READER_ANNOTATIONS_KEY, JSON.stringify(readerAnnotations));
    } catch {
      /* ignore storage errors */
    }
  }, [readerAnnotations]);

  // Deep-link scroll on initial #speaker/<slug> load and hash navigation
  useEffect(() => {
    const scrollToSpeakersStage = () => {
      const el = document.getElementById('speakers');
      if (el) {
        setActiveSection('speakers');
        el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
      }
    };

    const initialSlug = parseSpeakerHash(window.location.hash);
    if (initialSlug && getSpeakerBySlug(initialSlug)) {
      const rafId = window.requestAnimationFrame(scrollToSpeakersStage);
      return () => window.cancelAnimationFrame(rafId);
    }
  }, [reducedMotion]);

  useEffect(() => {
    const onHashChange = () => {
      const slug = parseSpeakerHash(window.location.hash);
      if (!slug) return;
      const found = getSpeakerBySlug(slug);
      if (found) {
        setActiveSpeakerId(found.id);
        const el = document.getElementById('speakers');
        if (el) {
          setActiveSection('speakers');
          el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
        }
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [reducedMotion]);

  // Global Escape & Quick Search shortcuts (Ctrl+K / Cmd+K / '/')
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeReaderBook) return;
        if (quickSearchOpen) setQuickSearchOpen(false);
        else if (cartOpen) setCartOpen(false);
        else if (libraryOpen) setLibraryOpen(false);
        else if (selectedProduct) setSelectedProduct(null);
        else if (selectedClip) setSelectedClip(null);
        return;
      }

      if (activeReaderBook) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickSearchOpen((prev) => !prev);
      } else if (e.key === '/' && !isTyping && !cartOpen && !libraryOpen && !selectedProduct && !selectedClip) {
        e.preventDefault();
        setQuickSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeReaderBook, quickSearchOpen, cartOpen, libraryOpen, selectedProduct, selectedClip]);

  // Lock background page scroll while any modal or slide-over drawer is open
  const hasOverlayOpen =
    cartOpen ||
    libraryOpen ||
    quickSearchOpen ||
    Boolean(selectedProduct) ||
    Boolean(selectedClip) ||
    Boolean(activeReaderBook);
  useEffect(() => {
    if (!hasOverlayOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [hasOverlayOpen]);

  // Track active section in viewport for mobile bottom navigation highlight
  useEffect(() => {
    const ids = ['opening', 'speakers', 'catalog', 'clips', 'closing'];
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0 || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: [0, 0.25, 0.5] }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const activeSpeaker = useMemo(
    () => getSpeakerById(activeSpeakerId) ?? SPEAKERS[0],
    [activeSpeakerId]
  );

  const unlockedBookIds = useMemo(() => {
    const ids = new Set<string>();
    for (const prod of PRODUCTS) {
      if (prod.format === 'book' && prod.priceToman === 0 && READABLE_BOOK_IDS.has(prod.id)) {
        ids.add(prod.id);
      }
    }
    for (const order of orders) {
      for (const item of order.items) {
        if (READABLE_BOOK_IDS.has(item.productId)) {
          ids.add(item.productId);
        }
      }
    }
    return ids;
  }, [orders]);

  const featuredHeroBooks = useMemo(() => {
    const preferredIds = [
      '48-laws-of-power',
      'eat-that-frog',
      'financial-independence',
      'business-leadership',
      'tracy-12-step-goal-setting',
    ];
    const picked: Product[] = [];
    for (const id of preferredIds) {
      const prod = getProductById(id);
      if (prod && READABLE_BOOK_IDS.has(prod.id)) {
        picked.push(prod);
      }
    }
    if (picked.length === 0) {
      return PRODUCTS.filter(
        (p) => p.format === 'book' && p.priceToman === 0 && READABLE_BOOK_IDS.has(p.id)
      );
    }
    return picked;
  }, []);

  const formatCounts = useMemo(
    () => ({
      book: PRODUCTS.filter((p) => p.format === 'book').length,
      course: PRODUCTS.filter((p) => p.format === 'course').length,
      audio: PRODUCTS.filter((p) => p.format === 'audio').length,
      freeBooks: PRODUCTS.filter(
        (p) => p.format === 'book' && p.priceToman === 0 && READABLE_BOOK_IDS.has(p.id)
      ).length,
    }),
    []
  );

  const lastReadEntry = useMemo(() => {
    const entries = Object.values(readerProgress).filter((rec) => {
      const prod = getProductById(rec.bookId);
      return Boolean(prod && READABLE_BOOK_IDS.has(rec.bookId));
    });
    if (entries.length === 0) return null;
    entries.sort((a, b) => (b.lastReadAt > a.lastReadAt ? 1 : -1));
    const latest = entries[0];
    const book = getProductById(latest.bookId);
    return book ? { book, progress: latest } : null;
  }, [readerProgress]);

  const inProgressCount = useMemo(
    () => Object.keys(readerProgress).filter((id) => READABLE_BOOK_IDS.has(id)).length,
    [readerProgress]
  );

  const cartCount = useMemo(() => calculateCartCount(cart), [cart]);

  const scrollToSection = useCallback(
    (sectionId: string) => {
      setActiveSection(sectionId);
      const el = document.getElementById(sectionId);
      if (!el) return;
      el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    },
    [reducedMotion]
  );

  const handleSelectSpeaker = useCallback((speakerId: string) => {
    setActiveSpeakerId(speakerId);
    const sp = getSpeakerById(speakerId);
    if (sp && typeof window !== 'undefined') {
      const nextHash = `#speaker/${sp.slug}`;
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, '', nextHash);
      }
    }
  }, []);

  const handleFilterCatalogBySpeaker = useCallback(
    (speakerId: string) => {
      setCatalogFilter((prev) => ({
        ...prev,
        speakerId,
        format: 'all',
        access: 'all',
        query: '',
      }));
      scrollToSection('catalog');
    },
    [scrollToSection]
  );

  const handleSelectCategory = useCallback(
    (format: ProductFormat | 'all', access: AccessFilter = 'all') => {
      setCatalogFilter({
        speakerId: 'all',
        format,
        access,
        query: '',
        sortBy: 'featured',
      });
      scrollToSection('catalog');
    },
    [scrollToSection]
  );

  const handleOpenCart = useCallback(() => {
    setToastMsg(null);
    setLibraryOpen(false);
    setCartOpen(true);
  }, []);

  const handleOpenLibrary = useCallback(() => {
    setToastMsg(null);
    setCartOpen(false);
    setLibraryOpen(true);
  }, []);

  const handleOpenReader = useCallback((book: Product) => {
    if (!READABLE_BOOK_IDS.has(book.id)) return;
    setToastMsg(null);
    setSelectedProduct(null);
    setLibraryOpen(false);
    setCartOpen(false);
    setActiveReaderBook(book);
  }, []);

  const handleAddToCart = useCallback((product: Product) => {
    setCart((prev) => addToCart(prev, product.id));
    setToastMsg(`«${product.titleFa}» به سبد خرید اضافه شد.`);
  }, []);

  const handleUnlockCheckout = useCallback((book: Product) => {
    setCart((prev) => {
      const exists = prev.some((item) => item.productId === book.id);
      return exists ? prev : addToCart(prev, book.id);
    });
    setActiveReaderBook(null);
    setCartOpen(true);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  const handleUpdateQty = useCallback((productId: string, delta: number) => {
    setCart((prev) => updateCartQty(prev, productId, delta));
  }, []);

  const handleRemoveItem = useCallback((productId: string) => {
    setCart((prev) => removeFromCart(prev, productId));
  }, []);

  const handleCompleteOrder = useCallback((order: OrderRecord) => {
    setOrders((prev) => [order, ...prev]);
    setCart([]);
  }, []);

  const handleSaveBookProgress = useCallback((record: BookProgressRecord) => {
    setReaderProgress((prev) => ({
      ...prev,
      [record.bookId]: record,
    }));
  }, []);

  const handleAddBookmark = useCallback((bm: Omit<ReaderBookmark, 'id' | 'createdAt'>) => {
    const newBookmark: ReaderBookmark = {
      ...bm,
      id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    setReaderAnnotations((prev) => ({
      ...prev,
      bookmarks: [newBookmark, ...prev.bookmarks],
    }));
  }, []);

  const handleRemoveBookmark = useCallback((bookmarkId: string) => {
    setReaderAnnotations((prev) => ({
      ...prev,
      bookmarks: prev.bookmarks.filter((b) => b.id !== bookmarkId),
    }));
  }, []);

  const handleAddHighlight = useCallback((hl: Omit<ReaderHighlight, 'id' | 'createdAt'>) => {
    const newHighlight: ReaderHighlight = {
      ...hl,
      id: `hl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    setReaderAnnotations((prev) => ({
      ...prev,
      highlights: [newHighlight, ...prev.highlights],
    }));
  }, []);

  const handleUpdateHighlight = useCallback(
    (highlightId: string, patch: Partial<Pick<ReaderHighlight, 'color' | 'noteFa'>>) => {
      setReaderAnnotations((prev) => ({
        ...prev,
        highlights: prev.highlights.map((h) => (h.id === highlightId ? { ...h, ...patch } : h)),
      }));
    },
    []
  );

  const handleRemoveHighlight = useCallback((highlightId: string) => {
    setReaderAnnotations((prev) => ({
      ...prev,
      highlights: prev.highlights.filter((h) => h.id !== highlightId),
    }));
  }, []);

  return (
    <div className="min-h-svh bg-[#080808] text-[#ecebe6]">
      <div className="film-grain" aria-hidden="true" />

      <TopBar
        cartCount={cartCount}
        activeSection={activeSection}
        inProgressCount={inProgressCount}
        onOpenCart={handleOpenCart}
        onOpenLibrary={handleOpenLibrary}
        onOpenQuickSearch={() => setQuickSearchOpen(true)}
        onNavigate={scrollToSection}
      />

      <main id="page">
        <OpeningHero
          speakerCount={SPEAKERS.length}
          productCount={PRODUCTS.length}
          reducedMotion={reducedMotion}
          featuredBooks={featuredHeroBooks}
          speakers={SPEAKERS}
          formatCounts={formatCounts}
          lastReadBook={lastReadEntry?.book}
          lastReadProgress={lastReadEntry?.progress}
          onSelectCategory={handleSelectCategory}
          onOpenProduct={setSelectedProduct}
          onOpenReader={handleOpenReader}
          onExploreSpeakers={() => scrollToSection('speakers')}
          onExploreCatalog={() => scrollToSection('catalog')}
        />

        <SpeakerShowcase
          speakers={SPEAKERS}
          products={PRODUCTS}
          activeSpeaker={activeSpeaker}
          unlockedBookIds={unlockedBookIds}
          reducedMotion={reducedMotion}
          onSelectSpeaker={handleSelectSpeaker}
          onFilterCatalogBySpeaker={handleFilterCatalogBySpeaker}
          onOpenProduct={setSelectedProduct}
          onOpenReader={handleOpenReader}
        />

        <CatalogHub
          speakers={SPEAKERS}
          products={PRODUCTS}
          filter={catalogFilter}
          unlockedBookIds={unlockedBookIds}
          progressMap={readerProgress}
          reducedMotion={reducedMotion}
          onChangeFilter={setCatalogFilter}
          onResetFilter={() => setCatalogFilter(DEFAULT_FILTER)}
          onOpenProduct={setSelectedProduct}
          onOpenReader={handleOpenReader}
          onAddToCart={handleAddToCart}
        />

        <ClipsSection
          clips={CLIPS}
          speakers={SPEAKERS}
          activeSpeaker={activeSpeaker}
          onOpenClip={setSelectedClip}
        />

        <ClosingLeadScene
          onGoToCatalog={() => scrollToSection('catalog')}
          onGoToSpeakers={() => scrollToSection('speakers')}
          onBackToTop={() => scrollToSection('opening')}
        />
      </main>

      {/* Proper contentinfo landmark outside <main> */}
      <footer
        aria-label="فوتر سایت"
        className="border-t border-[rgba(236,235,230,0.1)] bg-[#080808] px-5 pt-12 pb-24 text-center md:px-10 md:py-12"
      >
        <div className="mx-auto flex max-w-[1360px] flex-col items-center gap-6">
          <div className="font-en flex items-baseline gap-2.5 text-2xl tracking-[0.06em] text-[#ecebe6]">
            <span>LEVEL UP</span>
            <span className="text-xs tracking-[0.28em] text-[#9a9890]">| FARSI</span>
          </div>

          <nav
            aria-label="پیوندهای فوتر"
            className="flex flex-wrap items-center justify-center gap-2 text-sm text-[#9a9890] sm:gap-4"
          >
            <a
              href="#opening"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('opening');
              }}
              className="inline-flex min-h-[44px] items-center px-2.5 transition-colors hover:text-[#ecebe6]"
            >
              خانه
            </a>
            <a
              href="#speakers"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('speakers');
              }}
              className="inline-flex min-h-[44px] items-center px-2.5 transition-colors hover:text-[#ecebe6]"
            >
              سخنرانان
            </a>
            <a
              href="#catalog"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('catalog');
              }}
              className="inline-flex min-h-[44px] items-center px-2.5 transition-colors hover:text-[#ecebe6]"
            >
              کاتالوگ
            </a>
            <a
              href="#clips"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('clips');
              }}
              className="inline-flex min-h-[44px] items-center px-2.5 transition-colors hover:text-[#ecebe6]"
            >
              کلیپ‌ها
            </a>
            <a
              href="https://instagram.com/levelup.farsi"
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono-ltr inline-flex min-h-[44px] items-center px-2.5 text-xs transition-colors hover:text-[#FFD400]"
            >
              @levelup.farsi
            </a>
          </nav>

          <p className="font-mono-ltr text-xs tracking-[0.12em] text-[#9a9890]/70">
            © 2026 LEVEL UP | FARSI — ALL RIGHTS RESERVED
          </p>
        </div>
      </footer>

      {/* Modals, Library Drawer, Book Reader & Slide-Over Shopping Bag */}
      <ProductDetailModal
        product={selectedProduct}
        speaker={selectedProduct ? getSpeakerById(selectedProduct.speakerId) : undefined}
        unlocked={selectedProduct ? unlockedBookIds.has(selectedProduct.id) : false}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
        onOpenReader={handleOpenReader}
      />

      <ClipModal
        clip={selectedClip}
        speaker={selectedClip ? getSpeakerById(selectedClip.speakerId) : undefined}
        relatedProduct={selectedClip ? getProductById(selectedClip.relatedProductId) : undefined}
        onClose={() => setSelectedClip(null)}
        onOpenRelatedProduct={setSelectedProduct}
      />

      <LibraryDrawer
        open={libraryOpen}
        products={PRODUCTS}
        speakers={SPEAKERS}
        unlockedBookIds={unlockedBookIds}
        progressMap={readerProgress}
        annotations={readerAnnotations}
        onOpenReader={handleOpenReader}
        onClose={() => setLibraryOpen(false)}
      />

      <BookReaderModal
        book={activeReaderBook}
        speaker={activeReaderBook ? getSpeakerById(activeReaderBook.speakerId) : undefined}
        unlocked={activeReaderBook ? unlockedBookIds.has(activeReaderBook.id) : false}
        prefs={readerPrefs}
        progress={activeReaderBook ? readerProgress[activeReaderBook.id] : undefined}
        bookmarks={
          activeReaderBook
            ? readerAnnotations.bookmarks.filter((b) => b.bookId === activeReaderBook.id)
            : []
        }
        highlights={
          activeReaderBook
            ? readerAnnotations.highlights.filter((h) => h.bookId === activeReaderBook.id)
            : []
        }
        onChangePrefs={setReaderPrefs}
        onSaveProgress={handleSaveBookProgress}
        onAddBookmark={handleAddBookmark}
        onRemoveBookmark={handleRemoveBookmark}
        onAddHighlight={handleAddHighlight}
        onUpdateHighlight={handleUpdateHighlight}
        onRemoveHighlight={handleRemoveHighlight}
        onUnlockCheckout={handleUnlockCheckout}
        onClose={() => setActiveReaderBook(null)}
      />

      <CartDrawer
        open={cartOpen}
        cart={cart}
        products={PRODUCTS}
        speakers={SPEAKERS}
        orders={orders}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onCompleteOrder={handleCompleteOrder}
        onExploreCatalog={() => scrollToSection('catalog')}
        onOpenReader={handleOpenReader}
      />

      <MobileBottomNav
        activeSection={activeSection}
        onNavigate={scrollToSection}
        onOpenLibrary={handleOpenLibrary}
      />

      <QuickSearchModal
        open={quickSearchOpen}
        products={PRODUCTS}
        speakers={SPEAKERS}
        clips={CLIPS}
        unlockedBookIds={unlockedBookIds}
        onClose={() => setQuickSearchOpen(false)}
        onOpenProduct={setSelectedProduct}
        onOpenReader={handleOpenReader}
        onSelectSpeaker={handleSelectSpeaker}
        onOpenClip={setSelectedClip}
        onSelectCategory={handleSelectCategory}
      />

      {/* Non-intrusive live toast on cart add (suppressed when cart drawer or reader is open) */}
      {toastMsg && !cartOpen && !activeReaderBook && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-x-4 bottom-20 z-50 flex items-center justify-between gap-3 rounded-xl border border-[#FFD400]/55 bg-[#121210]/90 px-4 py-1 text-xs font-bold text-[#ecebe6] shadow-xl backdrop-blur-md md:inset-x-auto md:right-5 md:bottom-5 md:justify-start md:px-5"
        >
          <span className="truncate py-2">{toastMsg}</span>
          <button
            type="button"
            onClick={handleOpenCart}
            className="inline-flex min-h-[44px] shrink-0 items-center px-1.5 text-[#FFD400] underline underline-offset-4 hover:text-[#ffe040]"
          >
            مشاهده سبد
          </button>
        </div>
      )}
    </div>
  );
}
export default App;
