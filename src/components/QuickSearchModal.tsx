import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  ArrowDownLeft,
  BookOpen,
  Film,
  Headphones,
  Play,
  Search,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type { ClipItem, Product, ProductFormat, Speaker } from '../data/catalog';
import { READABLE_BOOK_IDS } from '../data/books';
import {
  formatToman,
  normalizeSearchText,
  toPersianDigits,
  type AccessFilter,
} from '../utils/catalog';
import { useDialogFocusTrap } from '../hooks/useDialogFocusTrap';
import { ProductArtwork } from './ProductArtwork';

interface QuickSearchModalProps {
  open: boolean;
  products: Product[];
  speakers: Speaker[];
  clips: ClipItem[];
  unlockedBookIds: Set<string>;
  onClose: () => void;
  onOpenProduct: (product: Product) => void;
  onOpenReader: (book: Product) => void;
  onSelectSpeaker: (speakerId: string) => void;
  onOpenClip: (clip: ClipItem) => void;
  onSelectCategory: (format: ProductFormat | 'all', access?: AccessFilter) => void;
}

type SearchEntry =
  | { kind: 'product'; key: string; product: Product; speaker?: Speaker }
  | { kind: 'speaker'; key: string; speaker: Speaker; workCount: number }
  | { kind: 'clip'; key: string; clip: ClipItem; speaker?: Speaker };

export function QuickSearchModal({
  open,
  products,
  speakers,
  clips,
  unlockedBookIds,
  onClose,
  onOpenProduct,
  onOpenReader,
  onSelectSpeaker,
  onOpenClip,
  onSelectCategory,
}: QuickSearchModalProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useDialogFocusTrap(open, panelRef, inputRef);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  const speakerMap = useMemo(
    () => new Map(speakers.map((s) => [s.id, s])),
    [speakers]
  );

  const normalizedQuery = useMemo(() => normalizeSearchText(query), [query]);

  const { matchedProducts, matchedSpeakers, matchedClips, flatEntries } = useMemo(() => {
    if (!normalizedQuery) {
      return {
        matchedProducts: [] as Product[],
        matchedSpeakers: [] as Speaker[],
        matchedClips: [] as ClipItem[],
        flatEntries: [] as SearchEntry[],
      };
    }

    const prods = products.filter((p) => {
      const sp = speakerMap.get(p.speakerId);
      const hay = normalizeSearchText(
        [
          p.titleFa,
          p.titleEn,
          p.subtitleFa,
          p.formatLabelFa,
          sp?.nameFa ?? '',
          sp?.nameEn ?? '',
        ].join(' ')
      );
      return hay.includes(normalizedQuery);
    });

    const sps = speakers.filter((s) => {
      const hay = normalizeSearchText(
        [s.nameFa, s.nameEn, s.roleFa, s.taglineFa, s.yearsOrTag].join(' ')
      );
      return hay.includes(normalizedQuery);
    });

    const cls = clips.filter((c) => {
      const sp = speakerMap.get(c.speakerId);
      const hay = normalizeSearchText(
        [c.titleFa, c.titleEn, c.takeawayFa, sp?.nameFa ?? '', sp?.nameEn ?? ''].join(' ')
      );
      return hay.includes(normalizedQuery);
    });

    const entries: SearchEntry[] = [
      ...prods.slice(0, 8).map((product) => ({
        kind: 'product' as const,
        key: `p-${product.id}`,
        product,
        speaker: speakerMap.get(product.speakerId),
      })),
      ...sps.slice(0, 5).map((speaker) => ({
        kind: 'speaker' as const,
        key: `s-${speaker.id}`,
        speaker,
        workCount: products.filter((p) => p.speakerId === speaker.id).length,
      })),
      ...cls.slice(0, 4).map((clip) => ({
        kind: 'clip' as const,
        key: `c-${clip.id}`,
        clip,
        speaker: speakerMap.get(clip.speakerId),
      })),
    ];

    return {
      matchedProducts: prods.slice(0, 8),
      matchedSpeakers: sps.slice(0, 5),
      matchedClips: cls.slice(0, 4),
      flatEntries: entries,
    };
  }, [normalizedQuery, products, speakers, clips, speakerMap]);

  useEffect(() => {
    setActiveIndex(0);
  }, [normalizedQuery]);

  const freeReadableBooks = useMemo(
    () =>
      products.filter(
        (p) => p.format === 'book' && p.priceToman === 0 && READABLE_BOOK_IDS.has(p.id)
      ),
    [products]
  );

  const courseCount = useMemo(
    () => products.filter((p) => p.format === 'course').length,
    [products]
  );
  const audioCount = useMemo(
    () => products.filter((p) => p.format === 'audio').length,
    [products]
  );

  if (!open) return null;

  const activateEntry = (entry: SearchEntry) => {
    onClose();
    if (entry.kind === 'product') {
      const canReadFree =
        entry.product.format === 'book' &&
        READABLE_BOOK_IDS.has(entry.product.id) &&
        unlockedBookIds.has(entry.product.id);
      if (canReadFree) onOpenReader(entry.product);
      else onOpenProduct(entry.product);
    } else if (entry.kind === 'speaker') {
      onSelectSpeaker(entry.speaker.id);
      const el = document.getElementById('speakers');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      onOpenClip(entry.clip);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (flatEntries.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % flatEntries.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + flatEntries.length) % flatEntries.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = flatEntries[activeIndex];
      if (target) activateEntry(target);
    }
  };

  let runningIdx = -1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="جستجوی سریع در آثار، سخنرانان و کلیپ‌ها"
      className="fixed inset-0 z-50 flex items-start justify-center px-3 pt-16 pb-6 md:px-6 md:pt-24"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/80 backdrop-blur-sm"
      />

      <div
        ref={panelRef}
        tabIndex={-1}
        className="relative z-10 flex max-h-[80svh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[rgba(236,235,230,0.18)] bg-[#0f0f0e] shadow-[0_32px_90px_rgba(0,0,0,0.85)] focus:outline-none"
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 border-b border-[rgba(236,235,230,0.1)] px-4 py-3 md:px-5">
          <Search className="h-5 w-5 shrink-0 text-[#FFD400]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="نام کتاب، نویسنده، موضوع یا کلیپ را بنویس..."
            aria-label="عبارت جستجوی سریع"
            className="min-h-[42px] flex-1 bg-transparent text-base text-[#ecebe6] placeholder:text-[#9a9890]/80 focus:outline-none sm:text-sm"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="پاک کردن جستجو"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#9a9890] hover:bg-[rgba(236,235,230,0.1)] hover:text-[#ecebe6]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن جستجوی سریع"
            className="hidden h-8 items-center rounded-md border border-[rgba(236,235,230,0.16)] px-2 font-mono-ltr text-[11px] font-medium text-[#9a9890] transition-colors hover:border-[#FFD400] hover:text-[#FFD400] sm:inline-flex"
          >
            ESC
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="btn-glass-icon flex h-10 w-10 shrink-0 items-center justify-center sm:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 md:p-5">
          {!normalizedQuery ? (
            <div className="space-y-6">
              {/* Quick Category Discovery */}
              <div>
                <p className="mb-3 flex items-center gap-1.5 text-xs font-bold text-[#9a9890]">
                  <Sparkles className="h-3.5 w-3.5 text-[#FFD400]" aria-hidden="true" />
                  <span>دسترسی سریع به دسته‌بندی‌ها</span>
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectCategory('book', 'free');
                    }}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#FFD400]/35 bg-[#FFD400]/8 px-4 py-3 text-right transition-colors hover:bg-[#FFD400]/16"
                  >
                    <div>
                      <p className="text-xs font-black text-[#FFD400]">کتاب‌های رایگان</p>
                      <p className="tabular-fa mt-0.5 text-[11px] text-[#9a9890]">
                        {toPersianDigits(freeReadableBooks.length)} کتاب کامل
                      </p>
                    </div>
                    <BookOpen className="h-4 w-4 shrink-0 text-[#FFD400]" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectCategory('course', 'all');
                    }}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[rgba(236,235,230,0.12)] bg-[#141412] px-4 py-3 text-right transition-colors hover:border-[#FFD400]/50"
                  >
                    <div>
                      <p className="text-xs font-black text-[#ecebe6]">دوره و سمینار</p>
                      <p className="tabular-fa mt-0.5 text-[11px] text-[#9a9890]">
                        {toPersianDigits(courseCount)} مجموعه ویدیویی
                      </p>
                    </div>
                    <Play className="h-4 w-4 shrink-0 text-[#FFD400]" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectCategory('audio', 'all');
                    }}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[rgba(236,235,230,0.12)] bg-[#141412] px-4 py-3 text-right transition-colors hover:border-[#FFD400]/50"
                  >
                    <div>
                      <p className="text-xs font-black text-[#ecebe6]">کتاب صوتی</p>
                      <p className="tabular-fa mt-0.5 text-[11px] text-[#9a9890]">
                        {toPersianDigits(audioCount)} اثر استودیویی
                      </p>
                    </div>
                    <Headphones className="h-4 w-4 shrink-0 text-[#FFD400]" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Top Free Books for Immediate Reading */}
              <div>
                <p className="mb-3 text-xs font-bold text-[#9a9890]">
                  آمادهٔ مطالعهٔ فوری (رایگان)
                </p>
                <div className="space-y-2">
                  {freeReadableBooks.slice(0, 5).map((book) => {
                    const sp = speakerMap.get(book.speakerId);
                    return (
                      <button
                        key={book.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenReader(book);
                        }}
                        className="flex w-full items-center gap-3 rounded-xl border border-[rgba(236,235,230,0.1)] bg-[#141412] p-2.5 text-right transition-colors hover:border-[#FFD400]/55 hover:bg-[#191916]"
                      >
                        <ProductArtwork product={book} speaker={sp} compact className="!w-10" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-black text-[#ecebe6]">
                            {book.titleFa}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-[#9a9890]">
                            {sp?.nameFa ?? 'لول‌آپ'} · {book.metaText}
                          </p>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-[7px] border border-[#FFD400]/35 bg-[#FFD400]/12 px-2.5 py-1.5 text-[11px] font-bold text-[#FFD400]">
                          <span>مطالعه</span>
                          <ArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : flatEntries.length === 0 ? (
            <div className="py-12 text-center">
              <p className="font-disp text-2xl text-[#ecebe6]">نتیجه‌ای پیدا نشد.</p>
              <p className="mt-1.5 text-xs text-[#9a9890]">
                عبارت دیگری مثل «برایان تریسی»، «قدرت»، «قورباغه» یا «صوتی» را امتحان کن.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {matchedProducts.length > 0 && (
                <div>
                  <p className="tabular-fa mb-2 text-[11px] font-bold text-[#9a9890]">
                    آثار ({toPersianDigits(matchedProducts.length)})
                  </p>
                  <div className="space-y-1.5">
                    {matchedProducts.map((product) => {
                      runningIdx += 1;
                      const currentIdx = runningIdx;
                      const isActive = currentIdx === activeIndex;
                      const sp = speakerMap.get(product.speakerId);
                      const isFree = product.priceToman === 0;
                      return (
                        <button
                          key={product.id}
                          type="button"
                          onMouseEnter={() => setActiveIndex(currentIdx)}
                          onClick={() =>
                            activateEntry({
                              kind: 'product',
                              key: `p-${product.id}`,
                              product,
                              speaker: sp,
                            })
                          }
                          className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-right transition-colors ${
                            isActive
                              ? 'border-[#FFD400]/70 bg-[#1a1a16]'
                              : 'border-[rgba(236,235,230,0.08)] bg-[#141412]'
                          }`}
                        >
                          <ProductArtwork product={product} speaker={sp} compact className="!w-10" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-black text-[#ecebe6]">
                              {product.titleFa}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-[#9a9890]">
                              {product.formatLabelFa} · {sp?.nameFa ?? 'لول‌آپ'}
                            </p>
                          </div>
                          <span
                            className={`tabular-fa shrink-0 text-xs font-black ${
                              isFree ? 'text-[#FFD400]' : 'text-[#ecebe6]'
                            }`}
                          >
                            {isFree ? 'رایگان' : `${formatToman(product.priceToman)} ت`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {matchedSpeakers.length > 0 && (
                <div>
                  <p className="tabular-fa mb-2 text-[11px] font-bold text-[#9a9890]">
                    سخنرانان ({toPersianDigits(matchedSpeakers.length)})
                  </p>
                  <div className="space-y-1.5">
                    {matchedSpeakers.map((speaker) => {
                      runningIdx += 1;
                      const currentIdx = runningIdx;
                      const isActive = currentIdx === activeIndex;
                      const workCount = products.filter((p) => p.speakerId === speaker.id).length;
                      return (
                        <button
                          key={speaker.id}
                          type="button"
                          onMouseEnter={() => setActiveIndex(currentIdx)}
                          onClick={() =>
                            activateEntry({
                              kind: 'speaker',
                              key: `s-${speaker.id}`,
                              speaker,
                              workCount,
                            })
                          }
                          className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-right transition-colors ${
                            isActive
                              ? 'border-[#FFD400]/70 bg-[#1a1a16]'
                              : 'border-[rgba(236,235,230,0.08)] bg-[#141412]'
                          }`}
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[rgba(236,235,230,0.16)] bg-[#0b0b0a] text-[#FFD400]">
                            <User className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-black text-[#ecebe6]">
                              {speaker.nameFa}
                            </p>
                            <p className="truncate text-[11px] text-[#9a9890]">
                              {speaker.roleFa} · {toPersianDigits(workCount)} اثر
                            </p>
                          </div>
                          <span className="text-[11px] font-bold text-[#FFD400]">نمایش</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {matchedClips.length > 0 && (
                <div>
                  <p className="tabular-fa mb-2 text-[11px] font-bold text-[#9a9890]">
                    کلیپ‌ها ({toPersianDigits(matchedClips.length)})
                  </p>
                  <div className="space-y-1.5">
                    {matchedClips.map((clip) => {
                      runningIdx += 1;
                      const currentIdx = runningIdx;
                      const isActive = currentIdx === activeIndex;
                      const sp = speakerMap.get(clip.speakerId);
                      return (
                        <button
                          key={clip.id}
                          type="button"
                          onMouseEnter={() => setActiveIndex(currentIdx)}
                          onClick={() =>
                            activateEntry({
                              kind: 'clip',
                              key: `c-${clip.id}`,
                              clip,
                              speaker: sp,
                            })
                          }
                          className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-right transition-colors ${
                            isActive
                              ? 'border-[#FFD400]/70 bg-[#1a1a16]'
                              : 'border-[rgba(236,235,230,0.08)] bg-[#141412]'
                          }`}
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[rgba(236,235,230,0.16)] bg-[#0b0b0a] text-[#ecebe6]">
                            <Film className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-black text-[#ecebe6]">
                              {clip.titleFa}
                            </p>
                            <p className="truncate text-[11px] text-[#9a9890]">
                              {sp?.nameFa ?? 'لول‌آپ'} · {toPersianDigits(clip.duration)}
                            </p>
                          </div>
                          <span className="text-[11px] font-bold text-[#9a9890]">مشاهده</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Subtle Keyboard Hint Footer */}
        <div className="hidden items-center justify-between border-t border-[rgba(236,235,230,0.08)] bg-[#0b0b0a] px-5 py-2.5 text-[11px] text-[#9a9890] sm:flex">
          <span>برای جابه‌جایی از کلیدهای ↑↓ و برای باز کردن از Enter استفاده کن</span>
          <span className="font-mono-ltr text-[#ecebe6]/70">Ctrl+K / /</span>
        </div>
      </div>
    </div>
  );
}
