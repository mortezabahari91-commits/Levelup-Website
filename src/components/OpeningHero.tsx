import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowDownLeft, BookOpen, ExternalLink, Headphones, Play, Sparkles } from 'lucide-react';
import type { Product, ProductFormat, Speaker } from '../data/catalog';
import { formatToman, toPersianDigits, type AccessFilter } from '../utils/catalog';
import type { BookProgressRecord } from '../utils/reader';
import { ProductArtwork } from './ProductArtwork';

const FOLLOWER_COUNT = 30000;
const FOLLOWER_TARGET = 50000;

interface OpeningHeroProps {
  speakerCount: number;
  productCount: number;
  reducedMotion: boolean;
  featuredBooks: Product[];
  speakers: Speaker[];
  formatCounts: {
    book: number;
    course: number;
    audio: number;
    freeBooks: number;
  };
  lastReadBook?: Product;
  lastReadProgress?: BookProgressRecord;
  onSelectCategory: (format: ProductFormat | 'all', access?: AccessFilter) => void;
  onOpenProduct: (product: Product) => void;
  onOpenReader: (book: Product) => void;
  onExploreSpeakers: () => void;
  onExploreCatalog: () => void;
}

export function OpeningHero({
  speakerCount,
  productCount,
  reducedMotion,
  featuredBooks,
  speakers,
  formatCounts,
  lastReadBook,
  lastReadProgress,
  onSelectCategory,
  onOpenProduct,
  onOpenReader,
  onExploreSpeakers,
  onExploreCatalog,
}: OpeningHeroProps) {
  const rootRef = useRef<HTMLElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);

  const safeIdx = featuredBooks.length > 0 ? activeIdx % featuredBooks.length : 0;
  const activeBook = featuredBooks[safeIdx];
  const activeSpeaker = activeBook
    ? speakers.find((s) => s.id === activeBook.speakerId)
    : undefined;

  useEffect(() => {
    if (reducedMotion || !rootRef.current) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
      tl.fromTo('.hero-spot', { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 1.3 }, 0)
        .fromTo('.hero-mark', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.6 }, 0.06)
        .fromTo('.hero-setup', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.65 }, 0.16)
        .fromTo(
          '.hero-punch',
          { opacity: 0, scale: 1.1, y: -4 },
          { opacity: 1, scale: 1, y: 0, duration: 0.7, ease: 'back.out(1.5)' },
          0.28
        )
        .fromTo('.hero-sub', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.6 }, 0.42)
        .fromTo('.hero-actions', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.55 }, 0.52)
        .fromTo('.hero-showcase', { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.75 }, 0.3);
    }, rootRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  const progressPercent = Math.min(100, Math.floor((FOLLOWER_COUNT / FOLLOWER_TARGET) * 100));

  return (
    <section
      id="opening"
      ref={rootRef}
      aria-label="معرفی لول‌آپ فارسی"
      className="relative flex min-h-[calc(100svh-3.5rem)] scroll-mt-14 items-center overflow-hidden px-5 pt-20 pb-12 md:min-h-[calc(100svh-4rem)] md:scroll-mt-16 md:px-10 md:pt-24 md:pb-16"
    >
      {/* Subtle architectural hairline grid & golden obsidian spotlight */}
      <div
        aria-hidden="true"
        className="editorial-grid-bg pointer-events-none absolute inset-0 opacity-70"
      />
      <div
        aria-hidden="true"
        className="hero-spot pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 48% 46% at 24% 48%, rgba(255,212,0,0.09), transparent 70%), radial-gradient(ellipse 52% 48% at 78% 36%, rgba(255,255,255,0.05), transparent 72%)',
        }}
      />

      {/* Minimal cinema viewfinder corner brackets */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-5 top-20 hidden md:block lg:inset-8 lg:top-24"
      >
        <span className="absolute top-0 right-0 h-3.5 w-3.5 border-t border-r border-[rgba(236,235,230,0.22)]" />
        <span className="absolute top-0 left-0 h-3.5 w-3.5 border-t border-l border-[rgba(236,235,230,0.22)]" />
        <span className="absolute bottom-0 right-0 h-3.5 w-3.5 border-b border-r border-[rgba(236,235,230,0.22)]" />
        <span className="absolute bottom-0 left-0 h-3.5 w-3.5 border-b border-l border-[rgba(236,235,230,0.22)]" />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-[1360px]">
        {/* Optional Resume Reading Strip when visitor has active progress */}
        {lastReadBook && lastReadProgress && (
          <div className="hero-mark mb-6 flex justify-center lg:justify-start">
            <button
              type="button"
              onClick={() => onOpenReader(lastReadBook)}
              className="btn-glass group inline-flex max-w-full items-center gap-3 py-1.5 pr-4 pl-2 text-xs shadow-lg"
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#FFD400]" aria-hidden="true" />
              <span className="truncate font-bold">
                ادامهٔ «{lastReadBook.titleFa}»
              </span>
              <div className="hidden h-1.5 w-20 overflow-hidden rounded-[4px] bg-[rgba(236,235,230,0.14)] sm:block">
                <div
                  className="h-full rounded-[4px] bg-[#FFD400]"
                  style={{ width: `${lastReadProgress.percentComplete}%` }}
                />
              </div>
              <span className="tabular-fa shrink-0 rounded-[6px] bg-[#FFD400] px-2.5 py-1 text-[11px] font-black text-[#080808]">
                {toPersianDigits(lastReadProgress.percentComplete)}٪
              </span>
            </button>
          </div>
        )}

        {/* Asymmetric 12-column Editorial Spread */}
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Right Column (RTL start): Brand Lockup + Punchline + CTAs + Category Discovery */}
          <div className="flex flex-col items-center text-center lg:col-span-7 lg:items-start lg:text-right">
            <div className="hero-mark mb-5 flex flex-col items-center gap-3 lg:items-start">
              <div className="flex flex-wrap items-center justify-center gap-3 text-xs lg:justify-start">
                <div className="font-en flex items-baseline gap-2 text-2xl leading-none tracking-[0.09em] text-[#ecebe6] sm:text-3xl">
                  <span>LEVEL UP</span>
                  <span className="text-xs tracking-[0.26em] text-[#9a9890]">| FARSI</span>
                </div>
                <span aria-hidden="true" className="text-[#9a9890]/50">
                  ·
                </span>
                <a
                  href="https://instagram.com/levelup.farsi"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="باز کردن صفحه اینستاگرام @Levelup.farsi"
                  className="btn-glass-chip group/ig font-mono-ltr inline-flex min-h-[34px] items-center gap-1.5 px-3 py-1 text-xs tracking-[0.08em]"
                >
                  <span>@Levelup.farsi</span>
                  <ExternalLink
                    className="h-3 w-3 opacity-70 transition-transform group-hover/ig:-translate-y-0.5 group-hover/ig:opacity-100"
                    aria-hidden="true"
                  />
                </a>
              </div>

              {/* Prominent 50K community milestone progress bar */}
              <div className="w-full max-w-[300px] rounded-xl border border-[rgba(236,235,230,0.12)] bg-[#111110]/85 px-3.5 py-2.5 text-right backdrop-blur-xs">
                <div className="tabular-fa mb-2 flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-[#ecebe6]">
                    {formatToman(FOLLOWER_COUNT)}+ دنبال‌کننده
                  </span>
                  <span className="text-[#9a9890]">
                    هدف: {formatToman(FOLLOWER_TARGET)}{' '}
                    <strong className="font-black text-[#FFD400]">
                      ({toPersianDigits(progressPercent)}٪)
                    </strong>
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={`پیشرفت به سوی ${formatToman(FOLLOWER_TARGET)} دنبال‌کننده`}
                  aria-valuemin={0}
                  aria-valuemax={FOLLOWER_TARGET}
                  aria-valuenow={Math.min(FOLLOWER_COUNT, FOLLOWER_TARGET)}
                  className="h-1.5 w-full overflow-hidden rounded-full bg-[rgba(236,235,230,0.18)]"
                >
                  <div
                    className="h-full rounded-full bg-[#FFD400] shadow-[0_0_10px_rgba(255,212,0,0.45)] transition-[width] duration-500"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            </div>

            <h1 className="max-w-full">
              <span className="hero-setup block text-xl font-bold leading-relaxed text-[#ecebe6]/90 md:text-2xl lg:text-3xl">
                فقط خوب بودن کافی نیست
              </span>
              <span className="hero-punch font-disp mt-1 block whitespace-nowrap text-[clamp(3.6rem,13vw,8rem)] leading-[1.03] text-[#ecebe6]">
                قوی باش<span className="text-[#FFD400]">.</span>
              </span>
            </h1>

            <p className="hero-sub mt-4 max-w-xl text-[15px] leading-7 font-normal text-[#b0aea6] [text-wrap:balance] md:text-[17px] md:leading-8">
              کتابخانه و کاتالوگ اختصاصی <span className="font-mono-ltr text-[#ecebe6]/85">Level Up</span> — شامل{' '}
              <strong className="font-bold text-[#ecebe6]">{toPersianDigits(formatCounts.freeBooks)} کتاب کامل رایگان</strong>{' '}
              برای مطالعهٔ فوری آنلاین، سمینارهای برگزیده و کتاب‌های صوتی فارسی.
            </p>

            {/* Primary & Secondary Actions */}
            <div className="hero-actions mt-7 flex w-full max-w-[320px] flex-col items-stretch gap-3 sm:w-auto sm:max-w-none sm:flex-row sm:items-center sm:gap-3.5">
              <button
                type="button"
                onClick={onExploreCatalog}
                className="btn-glass-gold inline-flex min-h-[50px] items-center justify-center gap-2.5 whitespace-nowrap px-7 py-3 text-sm font-black md:text-base"
              >
                <span>کاوش در کاتالوگ ({toPersianDigits(productCount)})</span>
                <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onExploreSpeakers}
                className="btn-glass inline-flex min-h-[50px] items-center justify-center whitespace-nowrap px-6 py-3 text-sm font-bold"
              >
                <span>انتخاب سخنران ({toPersianDigits(speakerCount)})</span>
              </button>
            </div>

            {/* 3 Interactive Category Discovery Cards */}
            <div className="hero-actions mt-8 grid w-full max-w-xl grid-cols-1 gap-2.5 sm:grid-cols-3 lg:max-w-2xl">
              <button
                type="button"
                onClick={() => onSelectCategory('book', 'all')}
                className="group flex items-center justify-between rounded-xl border border-[rgba(236,235,230,0.12)] bg-[#10100f]/90 px-4 py-3 text-right transition-colors hover:border-[#FFD400]/65 hover:bg-[#151512] sm:flex-col sm:items-start sm:gap-2"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFD400]/14 text-[#FFD400]">
                    <BookOpen className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-black text-[#ecebe6] group-hover:text-[#FFD400]">
                    کتاب‌ها
                  </span>
                </div>
                <p className="tabular-fa text-[11px] font-medium text-[#9a9890]">
                  {toPersianDigits(formatCounts.book)} عنوان ·{' '}
                  <span className="text-[#FFD400]">
                    {toPersianDigits(formatCounts.freeBooks)} رایگان
                  </span>
                </p>
              </button>

              <button
                type="button"
                onClick={() => onSelectCategory('course', 'all')}
                className="group flex items-center justify-between rounded-xl border border-[rgba(236,235,230,0.12)] bg-[#10100f]/90 px-4 py-3 text-right transition-colors hover:border-[#FFD400]/65 hover:bg-[#151512] sm:flex-col sm:items-start sm:gap-2"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[rgba(236,235,230,0.08)] text-[#ecebe6]">
                    <Play className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-black text-[#ecebe6] group-hover:text-[#FFD400]">
                    دوره و سمینار
                  </span>
                </div>
                <p className="tabular-fa text-[11px] font-medium text-[#9a9890]">
                  {toPersianDigits(formatCounts.course)} مجموعه ویدیویی
                </p>
              </button>

              <button
                type="button"
                onClick={() => onSelectCategory('audio', 'all')}
                className="group flex items-center justify-between rounded-xl border border-[rgba(236,235,230,0.12)] bg-[#10100f]/90 px-4 py-3 text-right transition-colors hover:border-[#FFD400]/65 hover:bg-[#151512] sm:flex-col sm:items-start sm:gap-2"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[rgba(236,235,230,0.08)] text-[#ecebe6]">
                    <Headphones className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-black text-[#ecebe6] group-hover:text-[#FFD400]">
                    کتاب صوتی
                  </span>
                </div>
                <p className="tabular-fa text-[11px] font-medium text-[#9a9890]">
                  {toPersianDigits(formatCounts.audio)} اثر استودیویی
                </p>
              </button>
            </div>
          </div>

          {/* Left Column (RTL end): Interactive Flagship Book Showcase */}
          {activeBook && (
            <div className="hero-showcase lg:col-span-5">
              <div className="group mx-auto w-full max-w-[420px] overflow-hidden rounded-2xl border border-[rgba(236,235,230,0.14)] bg-[#10100f]/95 shadow-[0_24px_70px_rgba(0,0,0,0.65)] lg:mr-auto lg:ml-0">
                {/* Showcase Header */}
                <div className="flex items-center justify-between border-b border-[rgba(236,235,230,0.09)] px-4 py-3 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#FFD400]">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>آمادهٔ مطالعهٔ رایگان</span>
                  </span>
                  <span className="tabular-fa font-medium text-[#9a9890]">
                    {toPersianDigits(safeIdx + 1)} از {toPersianDigits(featuredBooks.length)}
                  </span>
                </div>

                {/* Clickable 3D Book Artwork */}
                <button
                  type="button"
                  onClick={() => onOpenReader(activeBook)}
                  aria-label={`باز کردن کتابخوان برای ${activeBook.titleFa}`}
                  className="block w-full text-right focus:outline-none"
                >
                  <ProductArtwork
                    product={activeBook}
                    speaker={activeSpeaker}
                    className="!aspect-[4/3.6] sm:!aspect-[4/3.7]"
                  />
                </button>

                {/* Active Book Info & Direct Actions */}
                <div className="space-y-4 border-t border-[rgba(236,235,230,0.09)] p-5 text-right">
                  <div>
                    <p className="text-[11px] font-medium text-[#9a9890]">
                      {activeSpeaker?.nameFa ?? 'لول‌آپ فارسی'} · {activeBook.metaText}
                    </p>
                    <h2 className="mt-1 text-lg font-black text-[#ecebe6]">
                      {activeBook.titleFa}
                    </h2>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-6 text-[#9a9890]">
                      {activeBook.subtitleFa}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onOpenReader(activeBook)}
                      className="btn-glass-gold inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 px-4 text-xs font-black"
                    >
                      <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>شروع مطالعه رایگان</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenProduct(activeBook)}
                      className="btn-glass inline-flex min-h-[44px] items-center justify-center px-4 text-xs font-bold"
                    >
                      <span>جزئیات</span>
                    </button>
                  </div>

                  {/* Selector Strip to Flip Between Free Published Books */}
                  {featuredBooks.length > 1 && (
                    <div
                      role="tablist"
                      aria-label="کتاب‌های رایگان منتخب"
                      className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-[rgba(236,235,230,0.08)] pt-3"
                    >
                      {featuredBooks.map((book, idx) => {
                        const isSelected = idx === safeIdx;
                        return (
                          <button
                            key={book.id}
                            type="button"
                            role="tab"
                            aria-selected={isSelected}
                            onClick={() => setActiveIdx(idx)}
                            className={`min-h-[34px] shrink-0 whitespace-nowrap px-3 text-[11px] font-bold ${
                              isSelected ? 'btn-glass-chip-active' : 'btn-glass-chip'
                            }`}
                          >
                            {book.titleFa.length > 18
                              ? `${book.titleFa.slice(0, 17)}…`
                              : book.titleFa}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
