import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import {
  BookOpen,
  Check,
  LayoutGrid,
  List,
  RotateCcw,
  Search,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import {
  FORMAT_LABELS,
  type Product,
  type ProductFormat,
  type Speaker,
} from '../data/catalog';
import { READABLE_BOOK_IDS } from '../data/books';
import {
  filterProducts,
  formatToman,
  toPersianDigits,
  type AccessFilter,
  type CatalogFilterState,
  type SortMode,
} from '../utils/catalog';
import type { BookProgressRecord } from '../utils/reader';
import { ProductArtwork } from './ProductArtwork';

interface CatalogHubProps {
  speakers: Speaker[];
  products: Product[];
  filter: CatalogFilterState;
  unlockedBookIds: Set<string>;
  progressMap: Record<string, BookProgressRecord>;
  reducedMotion: boolean;
  onChangeFilter: (next: CatalogFilterState) => void;
  onResetFilter: () => void;
  onOpenProduct: (product: Product) => void;
  onOpenReader: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

const FORMAT_OPTIONS: Array<ProductFormat | 'all'> = ['all', 'book', 'course', 'audio'];
const ACCESS_OPTIONS: Array<{ id: AccessFilter; label: string }> = [
  { id: 'all', label: 'همه' },
  { id: 'free', label: 'رایگان و قابل مطالعه' },
  { id: 'paid', label: 'نسخه‌های ویژه' },
];

export function CatalogHub({
  speakers,
  products,
  filter,
  unlockedBookIds,
  progressMap,
  reducedMotion,
  onChangeFilter,
  onResetFilter,
  onOpenProduct,
  onOpenReader,
  onAddToCart,
}: CatalogHubProps) {
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const addedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (addedTimerRef.current !== null) {
        window.clearTimeout(addedTimerRef.current);
      }
    };
  }, []);

  const speakerMap = useMemo(
    () =>
      speakers.reduce<Record<string, Speaker>>((acc, sp) => {
        acc[sp.id] = sp;
        return acc;
      }, {}),
    [speakers]
  );

  const activeAccess: AccessFilter = filter.access ?? 'all';

  const filteredProducts = useMemo(
    () => filterProducts(products, filter, speakerMap),
    [products, filter, speakerMap]
  );

  // Live format counts reflecting currently selected speaker & access filter
  const formatCounts = useMemo(() => {
    const base = products.filter((p) => {
      if (filter.speakerId !== 'all' && p.speakerId !== filter.speakerId) return false;
      if (activeAccess === 'free' && p.priceToman !== 0) return false;
      if (activeAccess === 'paid' && p.priceToman === 0) return false;
      return true;
    });
    return {
      all: base.length,
      book: base.filter((p) => p.format === 'book').length,
      course: base.filter((p) => p.format === 'course').length,
      audio: base.filter((p) => p.format === 'audio').length,
    };
  }, [products, filter.speakerId, activeAccess]);

  const hasActiveFilters =
    filter.speakerId !== 'all' ||
    filter.format !== 'all' ||
    activeAccess !== 'all' ||
    filter.query.trim() !== '' ||
    filter.sortBy !== 'featured';

  const spotlightBook = useMemo(
    () => products.find((p) => p.id === '48-laws-of-power') ?? null,
    [products]
  );
  const spotlightSpeaker = spotlightBook ? speakerMap[spotlightBook.speakerId] : undefined;

  const handleQuickAdd = (product: Product) => {
    onAddToCart(product);
    setJustAddedId(product.id);
    if (addedTimerRef.current !== null) {
      window.clearTimeout(addedTimerRef.current);
    }
    addedTimerRef.current = window.setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
      addedTimerRef.current = null;
    }, 1500);
  };

  const handleCardMouseMove = (e: MouseEvent<HTMLElement>) => {
    if (reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  return (
    <section
      id="catalog"
      aria-label="کاتالوگ فارسی کتاب‌ها، سمینارها و کتاب‌های صوتی"
      className="scroll-mt-14 border-t border-[rgba(236,235,230,0.09)] py-12 md:scroll-mt-16 md:py-24"
    >
      <div className="mx-auto max-w-[1360px] px-5 md:px-10">
        {/* Section Header */}
        <div className="mb-8 flex flex-col justify-between gap-4 md:mb-10 md:flex-row md:items-end">
          <div>
            <p className="text-sm font-medium text-[#9a9890]">۰۲. کاتالوگ فارسی و فیلتر هوشمند</p>
            <h2 className="font-disp mt-1 text-4xl leading-[1.15] text-[#ecebe6] md:text-5xl">
              کتاب‌ها، سمینارها و صوتی‌ها<span className="text-[#FFD400]">.</span>
            </h2>
          </div>
          <p className="tabular-fa text-sm font-medium text-[#9a9890]">
            نمایش{' '}
            <strong className="font-black text-[#ecebe6]">
              {toPersianDigits(filteredProducts.length)}
            </strong>{' '}
            از {toPersianDigits(products.length)} اثر بومی‌سازی‌شده
          </p>
        </div>

        {/* Editorial Spotlight Banner (shown when browsing unfiltered catalog) */}
        {!hasActiveFilters && spotlightBook && (
          <div className="group mb-8 overflow-hidden rounded-2xl border border-[#FFD400]/28 bg-gradient-to-l from-[#14130f] via-[#10100f] to-[#0d0d0c] p-5 md:mb-10 md:p-7">
            <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-12 md:gap-8">
              <div className="md:col-span-4 lg:col-span-3">
                <ProductArtwork
                  product={spotlightBook}
                  speaker={spotlightSpeaker}
                  onOpen={() => onOpenReader(spotlightBook)}
                  className="!aspect-[4/3.6] rounded-xl border border-[rgba(236,235,230,0.08)]"
                />
              </div>
              <div className="flex flex-col gap-4 text-right md:col-span-8 lg:col-span-9">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFD400]/14 px-3 py-1 font-bold text-[#FFD400]">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>پیشنهاد سردبیر برای شروع</span>
                  </span>
                  <span className="text-[#9a9890]">
                    {spotlightSpeaker?.nameFa} · {spotlightBook.metaText}
                  </span>
                </div>

                <div>
                  <h3 className="font-disp text-3xl leading-[1.16] text-[#ecebe6] md:text-4xl">
                    {spotlightBook.titleFa}
                    <span className="text-[#FFD400]">.</span>
                  </h3>
                  <p className="mt-2 max-w-2xl text-sm leading-7 text-[#b0aea6]">
                    {spotlightBook.subtitleFa}
                  </p>
                </div>

                <ul className="grid grid-cols-1 gap-2 text-xs text-[#ecebe6]/85 sm:grid-cols-3">
                  {spotlightBook.highlightsFa.slice(0, 3).map((hl, i) => (
                    <li key={i} className="flex items-start gap-2 rounded-lg border border-[rgba(236,235,230,0.08)] bg-[#0b0b0a]/70 p-2.5">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FFD400]" aria-hidden="true" />
                      <span className="leading-relaxed">{hl}</span>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenReader(spotlightBook)}
                    className="btn-glass-gold inline-flex min-h-[46px] items-center justify-center gap-2 px-6 text-sm font-black"
                  >
                    <BookOpen className="h-4 w-4" aria-hidden="true" />
                    <span>شروع مطالعهٔ رایگان</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenProduct(spotlightBook)}
                    className="btn-glass inline-flex min-h-[46px] items-center justify-center px-5 text-xs font-bold"
                  >
                    <span>جزئیات و سرفصل‌ها</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Filter Control Surface */}
        <div className="mb-8 space-y-4 rounded-2xl border border-[rgba(236,235,230,0.12)] bg-[#10100f] p-4 md:p-6">
          {/* Row 1: Speaker Filter Bar */}
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => onChangeFilter({ ...filter, speakerId: 'all' })}
              aria-pressed={filter.speakerId === 'all'}
              className={`min-h-[42px] shrink-0 whitespace-nowrap px-4 py-1.5 text-xs font-bold sm:min-h-[38px] md:text-sm ${
                filter.speakerId === 'all' ? 'btn-glass-chip-active' : 'btn-glass-chip'
              }`}
            >
              همهٔ سخنرانان
            </button>
            {speakers.map((speaker) => {
              const active = filter.speakerId === speaker.id;
              return (
                <button
                  key={speaker.id}
                  type="button"
                  onClick={() => onChangeFilter({ ...filter, speakerId: speaker.id })}
                  aria-pressed={active}
                  className={`min-h-[42px] shrink-0 whitespace-nowrap px-4 py-1.5 text-xs font-bold sm:min-h-[38px] md:text-sm ${
                    active ? 'btn-glass-chip-active' : 'btn-glass-chip'
                  }`}
                >
                  {speaker.nameFa}
                </button>
              );
            })}
          </div>

          {/* Row 2: Format Tabs with Live Counts + Access Chips */}
          <div className="flex flex-col gap-3 border-t border-[rgba(236,235,230,0.08)] pt-4 xl:flex-row xl:items-center xl:justify-between">
            <div
              className="no-scrollbar -mx-1 flex flex-nowrap items-center gap-2 overflow-x-auto px-1 pb-0.5 md:mx-0 md:flex-wrap md:overflow-visible md:px-0 md:pb-0"
              role="group"
              aria-label="فیلتر فرمت"
            >
              {FORMAT_OPTIONS.map((fmt) => {
                const active = filter.format === fmt;
                const count = formatCounts[fmt];
                return (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => onChangeFilter({ ...filter, format: fmt })}
                    aria-pressed={active}
                    className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap px-3.5 py-1.5 text-xs font-bold sm:min-h-[38px] ${
                      active ? 'btn-glass-chip-active' : 'btn-glass-chip'
                    }`}
                  >
                    <span>{FORMAT_LABELS[fmt]}</span>
                    <span
                      className={`tabular-fa rounded-[5px] px-1.5 py-0.5 text-[10px] font-black ${
                        active
                          ? 'bg-[#080808]/18 text-[#080808]'
                          : 'bg-[rgba(236,235,230,0.08)] text-[#b0aea6]'
                      }`}
                    >
                      {toPersianDigits(count)}
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              className="no-scrollbar flex items-center gap-2 overflow-x-auto"
              role="group"
              aria-label="فیلتر قیمت و دسترسی"
            >
              {ACCESS_OPTIONS.map((opt) => {
                const active = activeAccess === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeFilter({ ...filter, access: opt.id })}
                    aria-pressed={active}
                    className={`min-h-[38px] shrink-0 whitespace-nowrap px-3.5 text-[11px] font-bold ${
                      active ? 'btn-glass-chip-active' : 'btn-glass-chip'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 3: Search + Sort + View Mode Toggle + Reset */}
          <div className="flex flex-col gap-2.5 border-t border-[rgba(236,235,230,0.08)] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-md">
              <Search
                className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#9a9890]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={filter.query}
                onChange={(e) => onChangeFilter({ ...filter, query: e.target.value })}
                placeholder="جستجو در عنوان، سخنران یا موضوع..."
                aria-label="جستجو در کاتالوگ"
                className="min-h-[44px] w-full rounded-lg border border-[rgba(236,235,230,0.16)] bg-[#0b0b0a] pr-10 pl-9 text-base text-[#ecebe6] placeholder:text-[#9a9890]/75 focus:border-[#FFD400] focus:outline-none sm:min-h-[40px] sm:text-sm"
              />
              {filter.query && (
                <button
                  type="button"
                  onClick={() => onChangeFilter({ ...filter, query: '' })}
                  aria-label="پاک کردن عبارت جستجو"
                  className="absolute top-1/2 left-1 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[#9a9890] hover:bg-[rgba(236,235,230,0.1)] hover:text-[#ecebe6]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="catalog-sort" className="sr-only">
                مرتب‌سازی
              </label>
              <select
                id="catalog-sort"
                value={filter.sortBy}
                onChange={(e) =>
                  onChangeFilter({ ...filter, sortBy: e.target.value as SortMode })
                }
                className="min-h-[42px] flex-1 rounded-lg border border-[rgba(236,235,230,0.16)] bg-[#0b0b0a] px-3.5 text-sm font-bold text-[#ecebe6] focus:border-[#FFD400] focus:outline-none sm:min-h-[40px] sm:flex-none sm:text-xs"
              >
                <option value="featured">مرتب‌سازی: پیشنهادی</option>
                <option value="price-asc">ارزان‌ترین</option>
                <option value="price-desc">گران‌ترین</option>
              </select>

              {/* Grid / List View Mode Toggle */}
              <div
                role="group"
                aria-label="نحوه نمایش آثار"
                className="inline-flex rounded-lg border border-[rgba(236,235,230,0.16)] bg-[#0b0b0a] p-0.5"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="نمایش شبکه‌ای"
                  aria-pressed={viewMode === 'grid'}
                  className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-[#FFD400] text-[#080808]'
                      : 'text-[#9a9890] hover:text-[#ecebe6]'
                  }`}
                >
                  <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-label="نمایش لیستی مقایسه‌ای"
                  aria-pressed={viewMode === 'list'}
                  className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
                    viewMode === 'list'
                      ? 'bg-[#FFD400] text-[#080808]'
                      : 'text-[#9a9890] hover:text-[#ecebe6]'
                  }`}
                >
                  <List className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={onResetFilter}
                  className="btn-glass inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap px-3 text-xs font-bold"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>بازنشانی</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Removable Active Filter Pills */}
        {hasActiveFilters && (
          <div className="mb-6 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[#9a9890]">فیلترهای فعال:</span>
            {filter.speakerId !== 'all' && (
              <button
                type="button"
                onClick={() => onChangeFilter({ ...filter, speakerId: 'all' })}
                className="btn-glass-tint inline-flex min-h-[32px] items-center gap-1.5 px-3 font-bold"
              >
                <span>{speakerMap[filter.speakerId]?.nameFa ?? filter.speakerId}</span>
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
            {filter.format !== 'all' && (
              <button
                type="button"
                onClick={() => onChangeFilter({ ...filter, format: 'all' })}
                className="btn-glass-tint inline-flex min-h-[32px] items-center gap-1.5 px-3 font-bold"
              >
                <span>{FORMAT_LABELS[filter.format]}</span>
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
            {activeAccess !== 'all' && (
              <button
                type="button"
                onClick={() => onChangeFilter({ ...filter, access: 'all' })}
                className="btn-glass-tint inline-flex min-h-[32px] items-center gap-1.5 px-3 font-bold"
              >
                <span>{activeAccess === 'free' ? 'رایگان و قابل مطالعه' : 'نسخه‌های ویژه'}</span>
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
            {filter.query.trim() !== '' && (
              <button
                type="button"
                onClick={() => onChangeFilter({ ...filter, query: '' })}
                className="btn-glass-tint inline-flex min-h-[32px] items-center gap-1.5 px-3 font-bold"
              >
                <span>«{filter.query.trim()}»</span>
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {/* Product Grid, Comparison List, or Empty State */}
        {filteredProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[rgba(236,235,230,0.12)] bg-[#10100f] px-6 py-16 text-center">
            <p className="font-disp text-3xl text-[#ecebe6]">اثری با این فیلتر پیدا نشد.</p>
            <p className="mt-2 max-w-md text-sm text-[#9a9890]">
              فیلتر سخنران، فرمت یا عبارت جستجو را تغییر بده تا دوباره همهٔ آثار کاتالوگ نمایش داده
              شوند.
            </p>
            <button
              type="button"
              onClick={onResetFilter}
              className="btn-glass-gold mt-6 inline-flex min-h-[46px] items-center gap-2 px-6 py-2.5 text-sm font-black"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>پاک کردن فیلترها</span>
            </button>
          </div>
        ) : viewMode === 'list' ? (
          /* ── COMPACT LIST VIEW (Fast Side-by-Side Comparison) ── */
          <div className="space-y-3">
            {filteredProducts.map((product) => {
              const speaker = speakerMap[product.speakerId];
              const isAdded = justAddedId === product.id;
              const isReadableBook = product.format === 'book' && READABLE_BOOK_IDS.has(product.id);
              const isUnlocked = isReadableBook && unlockedBookIds.has(product.id);
              const bookProg = isReadableBook ? progressMap[product.id] : undefined;

              return (
                <article
                  key={product.id}
                  onMouseMove={handleCardMouseMove}
                  className="spotlight-card group flex flex-col gap-4 rounded-2xl border border-[rgba(236,235,230,0.12)] bg-[#10100f] p-4 transition-colors hover:border-[rgba(255,212,0,0.45)] md:flex-row md:items-center md:justify-between md:p-5"
                >
                  <div className="relative z-10 flex min-w-0 flex-1 items-start gap-4">
                    <button
                      type="button"
                      onClick={() => onOpenProduct(product)}
                      aria-label={`جزئیات ${product.titleFa}`}
                      className="shrink-0 focus:outline-none"
                    >
                      <ProductArtwork
                        product={product}
                        speaker={speaker}
                        compact
                        className="!w-14 sm:!w-16"
                      />
                    </button>

                    <div className="min-w-0 flex-1">
                      <p className="tabular-fa text-[11px] font-medium text-[#9a9890]">
                        {product.formatLabelFa} · {speaker?.nameFa ?? 'لول‌آپ'} · {product.metaText}
                        {product.publicationStatus === 'staging' && (
                          <>
                            {' '}
                            · <span className="text-amber-400">پیش‌نمایش داخلی</span>
                          </>
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => onOpenProduct(product)}
                        className="mt-1 block text-right text-base font-black text-[#ecebe6] transition-colors group-hover:text-[#FFD400]"
                      >
                        {product.titleFa}
                      </button>
                      <p className="mt-1 line-clamp-1 text-xs text-[#9a9890]">
                        {product.highlightsFa[0] ?? product.subtitleFa}
                      </p>
                      {bookProg && (
                        <div className="mt-2 flex max-w-[200px] items-center gap-2">
                          <div className="h-1 flex-1 overflow-hidden rounded-full bg-[rgba(236,235,230,0.12)]">
                            <div
                              className="h-full rounded-full bg-[#FFD400]"
                              style={{ width: `${bookProg.percentComplete}%` }}
                            />
                          </div>
                          <span className="tabular-fa text-[10px] font-bold text-[#FFD400]">
                            {toPersianDigits(bookProg.percentComplete)}٪
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[rgba(236,235,230,0.08)] pt-3 md:flex-nowrap md:border-t-0 md:pt-0">
                    <div className="text-right md:min-w-[110px] md:text-left">
                      <p className="tabular-fa text-base font-black text-[#ecebe6]">
                        {product.priceToman === 0 ? (
                          <span className="text-[#FFD400]">رایگان</span>
                        ) : (
                          <>
                            {formatToman(product.priceToman)}{' '}
                            <span className="text-[11px] font-medium text-[#9a9890]">تومان</span>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {isReadableBook && (
                        <button
                          type="button"
                          onClick={() => onOpenReader(product)}
                          className="btn-glass-tint inline-flex min-h-[42px] items-center justify-center gap-1.5 px-4 text-xs font-bold"
                        >
                          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {isUnlocked ? (bookProg ? 'ادامه' : 'مطالعه') : 'نمونه'}
                          </span>
                        </button>
                      )}
                      {isUnlocked ? (
                        <button
                          type="button"
                          onClick={() => onOpenProduct(product)}
                          className="btn-glass inline-flex min-h-[42px] items-center justify-center px-4 text-xs font-bold"
                        >
                          <span>جزئیات</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleQuickAdd(product)}
                          className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 px-4 text-xs font-black ${
                            isAdded
                              ? 'btn-glass !border-[#ecebe6]/60 !bg-[#ecebe6]/90 !text-[#080808]'
                              : 'btn-glass-gold'
                          }`}
                        >
                          {isAdded ? (
                            <>
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>اضافه شد</span>
                            </>
                          ) : (
                            <>
                              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>افزودن</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          /* ── TACTILE GRID VIEW ── */
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product) => {
              const speaker = speakerMap[product.speakerId];
              const isAdded = justAddedId === product.id;
              const isReadableBook = product.format === 'book' && READABLE_BOOK_IDS.has(product.id);
              const isUnlocked = isReadableBook && unlockedBookIds.has(product.id);
              const bookProg = isReadableBook ? progressMap[product.id] : undefined;

              return (
                <article
                  key={product.id}
                  onMouseMove={handleCardMouseMove}
                  className="spotlight-card group relative flex flex-col overflow-hidden rounded-2xl border border-[rgba(236,235,230,0.12)] bg-[#10100f] transition-colors duration-200 hover:border-[rgba(255,212,0,0.45)]"
                >
                  {product.format === 'book' ? (
                    <div className="relative z-10 w-full">
                      <ProductArtwork
                        product={product}
                        speaker={speaker}
                        onOpen={() => onOpenProduct(product)}
                      />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenProduct(product)}
                      aria-label={`مشاهده جزئیات ${product.titleFa}`}
                      className="relative z-10 block w-full text-right focus:outline-none"
                    >
                      <ProductArtwork product={product} speaker={speaker} />
                    </button>
                  )}

                  <div className="relative z-10 flex flex-1 flex-col justify-between gap-4 p-5">
                    <div>
                      <p className="tabular-fa text-xs font-medium text-[#9a9890]">
                        {product.formatLabelFa} · {speaker?.nameFa ?? 'لول‌آپ'} · {product.metaText}
                        {product.publicationStatus === 'staging' && (
                          <>
                            {' '}
                            · <span className="text-amber-400">پیش‌نمایش داخلی</span>
                          </>
                        )}
                        {isReadableBook && (
                          <>
                            {' '}
                            ·{' '}
                            <span className="text-[#FFD400]">
                              {isUnlocked ? 'نسخه کامل باز است' : 'نمونه رایگان'}
                            </span>
                          </>
                        )}
                      </p>

                      <h3 className="mt-2 text-lg font-black leading-snug text-[#ecebe6] transition-colors group-hover:text-[#FFD400]">
                        <button
                          type="button"
                          onClick={() => onOpenProduct(product)}
                          className="text-right focus:outline-none"
                        >
                          {product.titleFa}
                        </button>
                      </h3>

                      <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[#9a9890]">
                        {product.subtitleFa}
                      </p>

                      {/* Single scannable key takeaway for fast decision making */}
                      {product.highlightsFa[0] && (
                        <p className="mt-3 flex items-start gap-2 rounded-lg border border-[rgba(236,235,230,0.07)] bg-[#0b0b0a]/75 px-3 py-2 text-[11px] leading-relaxed text-[#ecebe6]/80">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FFD400]" aria-hidden="true" />
                          <span className="line-clamp-1">{product.highlightsFa[0]}</span>
                        </p>
                      )}

                      {/* Mini inline reading progress bar */}
                      {bookProg && (
                        <div className="mt-3 space-y-1">
                          <div className="tabular-fa flex items-center justify-between text-[11px] text-[#9a9890]">
                            <span>پیشرفت مطالعه</span>
                            <span className="font-bold text-[#FFD400]">
                              {toPersianDigits(bookProg.percentComplete)}٪
                            </span>
                          </div>
                          <div className="h-1 w-full overflow-hidden rounded-full bg-[rgba(236,235,230,0.12)]">
                            <div
                              className="h-full rounded-full bg-[#FFD400]"
                              style={{ width: `${bookProg.percentComplete}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="space-y-4 border-t border-[rgba(236,235,230,0.09)] pt-4">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs text-[#9a9890]">
                          {product.priceToman === 0
                            ? 'انتشار رایگان لول‌آپ'
                            : isUnlocked
                              ? 'دسترسی آنلاین فعال'
                              : 'قیمت نسخهٔ فارسی'}
                        </span>
                        <p className="tabular-fa text-lg font-black text-[#ecebe6]">
                          {product.priceToman === 0 ? (
                            <span className="text-[#FFD400]">رایگان</span>
                          ) : (
                            <>
                              {formatToman(product.priceToman)}{' '}
                              <span className="text-xs font-medium text-[#9a9890]">تومان</span>
                            </>
                          )}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        {isReadableBook ? (
                          <button
                            type="button"
                            onClick={() => onOpenReader(product)}
                            className="btn-glass-tint inline-flex min-h-[44px] items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold"
                          >
                            <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="whitespace-nowrap">
                              {isUnlocked
                                ? bookProg
                                  ? 'ادامه مطالعه'
                                  : 'شروع مطالعه'
                                : 'نمونه رایگان'}
                            </span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onOpenProduct(product)}
                            className="btn-glass inline-flex min-h-[44px] items-center justify-center px-3 py-2 text-xs font-bold"
                          >
                            <span>
                              جزئیات اثر
                              <span className="sr-only"> {product.titleFa}</span>
                            </span>
                          </button>
                        )}

                        {isUnlocked ? (
                          <button
                            type="button"
                            onClick={() => onOpenProduct(product)}
                            className="btn-glass inline-flex min-h-[44px] items-center justify-center px-3 py-2 text-xs font-bold"
                          >
                            <span>جزئیات اثر</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleQuickAdd(product)}
                            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 px-3 py-2 text-xs font-black ${
                              isAdded
                                ? 'btn-glass !border-[#ecebe6]/60 !bg-[#ecebe6]/90 !text-[#080808]'
                                : 'btn-glass-gold'
                            }`}
                          >
                            {isAdded ? (
                              <>
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>اضافه شد</span>
                              </>
                            ) : (
                              <>
                                <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>
                                  افزودن به سبد
                                  <span className="sr-only"> {product.titleFa}</span>
                                </span>
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      {isReadableBook && !isUnlocked && (
                        <button
                          type="button"
                          onClick={() => onOpenProduct(product)}
                          className="w-full text-center text-[11px] font-bold text-[#9a9890] underline underline-offset-4 transition-colors hover:text-[#ecebe6]"
                        >
                          مشاهده جزئیات و سرفصل‌های «{product.titleFa}»
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
