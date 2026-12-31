import { useState } from 'react';
import { BookOpen, Headphones, Play } from 'lucide-react';
import type { Product, Speaker } from '../data/catalog';

interface ProductArtworkProps {
  product: Product;
  speaker?: Speaker;
  className?: string;
  compact?: boolean;
}

function getJacketPalette(style: Product['accentStyle']) {
  if (style === 'amber') {
    return {
      stage:
        'radial-gradient(ellipse 75% 65% at 50% 42%, rgba(255,212,0,0.16), rgba(245,158,11,0.05) 48%, #0c0c0b 92%)',
      cover: 'linear-gradient(155deg, #241f10 0%, #15130d 55%, #0c0b08 100%)',
      accent: '#FFD400',
      border: 'rgba(255, 212, 0, 0.34)',
      tag: 'text-[#FFD400]',
    };
  }
  if (style === 'steel') {
    return {
      stage:
        'radial-gradient(ellipse 75% 65% at 50% 42%, rgba(236,235,230,0.12), rgba(141,140,134,0.05) 52%, #0b0b0a 92%)',
      cover: 'linear-gradient(155deg, #222326 0%, #131416 55%, #0b0c0d 100%)',
      accent: '#d8d7d0',
      border: 'rgba(236, 235, 230, 0.24)',
      tag: 'text-[#ecebe6]/90',
    };
  }
  return {
    stage:
      'radial-gradient(ellipse 75% 65% at 50% 42%, rgba(236,235,230,0.10), transparent 62%), #0b0b0a',
    cover: 'linear-gradient(155deg, #1b1b19 0%, #111110 58%, #090908 100%)',
    accent: '#FFD400',
    border: 'rgba(236, 235, 230, 0.18)',
    tag: 'text-[#FFD400]',
  };
}

export function ProductArtwork({
  product,
  speaker,
  className = '',
  compact = false,
}: ProductArtworkProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const portraitUrl = speaker?.portraitUrl ?? null;
  const hasPhoto = Boolean(portraitUrl) && failedUrl !== portraitUrl;
  const coverUrl = product.coverImageUrl ?? null;
  const hasCoverImage = Boolean(coverUrl) && failedUrl !== coverUrl;
  const palette = getJacketPalette(product.accentStyle);
  const isFree = product.priceToman === 0;

  const renderBackdropMedia = (opacityClass: string) => {
    if (!hasPhoto || !portraitUrl) return null;
    if (speaker?.isLogo) {
      return (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 flex items-center justify-center p-4 ${opacityClass}`}
        >
          <img
            src={portraitUrl}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setFailedUrl(portraitUrl)}
            style={{
              WebkitMaskImage:
                'radial-gradient(ellipse 68% 68% at 50% 52%, #000 58%, transparent 92%)',
              maskImage:
                'radial-gradient(ellipse 68% 68% at 50% 52%, #000 58%, transparent 92%)',
            }}
            className="max-h-28 w-auto object-contain brightness-110 contrast-[2.2] mix-blend-lighten"
          />
        </div>
      );
    }
    return (
      <img
        src={portraitUrl}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(portraitUrl)}
        className={`pointer-events-none absolute inset-0 h-full w-full ${opacityClass} ${
          speaker?.portraitCropClass ?? 'object-cover object-[center_20%] grayscale contrast-125'
        }`}
      />
    );
  };

  /* ── COMPACT MODE (List rows, quick-search, inline thumbnails) ── */
  if (compact) {
    if (product.format === 'book' && hasCoverImage && coverUrl) {
      return (
        <div
          className={`relative aspect-[2/3] w-full shrink-0 overflow-hidden rounded-md border bg-[#0c0c0b] shadow-md ${className}`}
          style={{ borderColor: palette.border }}
        >
          <img
            src={coverUrl}
            alt=""
            loading="lazy"
            onError={() => setFailedUrl(coverUrl)}
            className="h-full w-full object-cover"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-1.5 bg-gradient-to-l from-black/35 to-transparent"
          />
        </div>
      );
    }

    return (
      <div
        className={`relative flex aspect-[3/4] w-full shrink-0 items-center justify-center overflow-hidden rounded-lg border ${className}`}
        style={{
          background: palette.cover,
          borderColor: palette.border,
        }}
      >
        {renderBackdropMedia('opacity-30')}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080808] via-[#080808]/45 to-transparent"
        />
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[2px]"
          style={{ backgroundColor: product.format === 'book' && isFree ? '#FFD400' : palette.border }}
        />
        <div className="relative z-10 flex h-full w-full flex-col items-center justify-center gap-1.5 p-2 text-center">
          <span
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[rgba(236,235,230,0.28)] bg-[#080808]/75 text-[#FFD400]"
          >
            {product.format === 'book' && <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />}
            {product.format === 'course' && <Play className="h-3.5 w-3.5" aria-hidden="true" />}
            {product.format === 'audio' && <Headphones className="h-3.5 w-3.5" aria-hidden="true" />}
          </span>
        </div>
      </div>
    );
  }

  /* ── FORMAT 1: TACTILE RTL HARDBACK BOOK ── */
  if (product.format === 'book') {
    if (hasCoverImage && coverUrl) {
      return (
        <div
          className={`relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden px-7 py-5 sm:aspect-[4/4.6] sm:px-8 sm:py-6 ${className}`}
          style={{ background: palette.stage }}
        >
          <div
            aria-hidden="true"
            className="editorial-grid-bg pointer-events-none absolute inset-0 opacity-60"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#080808]/80 to-transparent"
          />

          {/* Real Book Cover Inside Physical RTL Hardback Frame */}
          <div
            className="book-cover-3d relative aspect-[2/3] h-full max-h-[304px] w-auto overflow-hidden rounded-r-[4px] rounded-l-[3px] border bg-[#0c0c0b]"
            style={{ borderColor: 'rgba(236, 235, 230, 0.2)' }}
          >
            <img
              src={coverUrl}
              alt={`جلد کتاب ${product.titleFa}`}
              loading="lazy"
              onError={() => setFailedUrl(coverUrl)}
              className="h-full w-full object-cover"
            />

            {/* Subtle RTL binding spine crease & sheen */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-2 w-px bg-white/15"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-3 bg-gradient-to-l from-black/40 via-black/10 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/15 via-transparent to-white/8"
            />

            {/* Gold bookmark ribbon tab for free readable books */}
            {isFree && (
              <div
                aria-hidden="true"
                className="absolute top-0 left-3 z-20 flex h-8 w-4 items-end justify-center bg-[#FFD400] pb-1 shadow-md"
                style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 76%, 0 100%)' }}
              />
            )}
          </div>
        </div>
      );
    }

    return (
      <div
        className={`relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden px-7 py-5 sm:aspect-[4/4.6] sm:px-8 sm:py-6 ${className}`}
        style={{ background: palette.stage }}
      >
        <div
          aria-hidden="true"
          className="editorial-grid-bg pointer-events-none absolute inset-0 opacity-60"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#080808]/80 to-transparent"
        />

        {/* Physical RTL Hardback Cover Object */}
        <div
          className="book-cover-3d relative flex h-full max-h-[300px] w-auto aspect-[3/4.2] flex-col justify-between overflow-hidden rounded-r-[4px] rounded-l-[3px] border p-4 text-right sm:p-5"
          style={{
            background: palette.cover,
            borderColor: palette.border,
          }}
        >
          {/* Jacket monochrome portrait wash */}
          {renderBackdropMedia('opacity-32 transition-transform duration-500 group-hover:scale-105')}
          <div
            aria-hidden="true"
            className="halftone-overlay pointer-events-none absolute inset-0 opacity-20"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080808] via-[#080808]/55 to-[#080808]/30"
          />

          {/* Right-edge binding spine groove (authentic RTL Persian book) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-2.5 w-px bg-[rgba(236,235,230,0.14)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-2.5 bg-gradient-to-l from-black/55 to-transparent"
          />

          {/* Gold bookmark ribbon tab for free readable books */}
          {isFree && (
            <div
              aria-hidden="true"
              className="absolute top-0 left-3.5 z-20 flex h-8 w-4 items-end justify-center bg-[#FFD400] pb-1 shadow-md"
              style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 76%, 0 100%)' }}
            />
          )}

          {/* Top Imprint & Author */}
          <div className="relative z-10 pr-2">
            <p className="font-en text-[10px] tracking-[0.22em] text-[#ecebe6]/75">
              {speaker?.nameEn ?? 'LEVEL UP'}
            </p>
            <div
              aria-hidden="true"
              className="mt-1.5 h-[2px] w-7 rounded-full"
              style={{ backgroundColor: palette.accent }}
            />
          </div>

          {/* Center-Bottom Prominent Persian Title directly on the Book Jacket */}
          <div className="relative z-10 mt-auto pr-2">
            <p className={`text-[10px] font-bold ${palette.tag}`}>
              {isFree ? 'نسخهٔ کامل رایگان' : 'کتاب ویراسته‌شده'}
            </p>
            <h4 className="font-disp mt-1 line-clamp-3 text-[1.28rem] leading-[1.2] text-[#ecebe6] drop-shadow-xs sm:text-[1.42rem]">
              {product.titleFa}
            </h4>
            <p className="font-en mt-1.5 line-clamp-1 text-[10px] tracking-[0.18em] text-[#b0aea6]">
              {product.titleEn}
            </p>
            <div className="mt-2.5 flex items-center justify-between border-t border-[rgba(236,235,230,0.14)] pt-2 text-[9px] font-medium text-[#b0aea6]">
              <span>{speaker?.nameFa ?? 'لول‌آپ'}</span>
              <span className="font-en tracking-[0.18em] text-[#ecebe6]/70">LEVEL UP</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ── FORMAT 2: CINEMA MASTERCLASS / COURSE FRAME ── */
  if (product.format === 'course') {
    return (
      <div
        className={`relative flex aspect-[4/3] w-full flex-col justify-center overflow-hidden p-4 sm:aspect-[4/4.6] sm:p-5 ${className}`}
        style={{ background: palette.stage }}
      >
        <div
          aria-hidden="true"
          className="editorial-grid-bg pointer-events-none absolute inset-0 opacity-60"
        />

        {/* Widescreen Film-Slate / Monitor Container */}
        <div
          className="relative flex aspect-[16/10] w-full flex-col justify-between overflow-hidden rounded-xl border p-4 shadow-2xl transition-transform duration-300 group-hover:-translate-y-1 sm:aspect-[4/3.6]"
          style={{
            background: palette.cover,
            borderColor: palette.border,
          }}
        >
          {renderBackdropMedia('opacity-45 transition-transform duration-500 group-hover:scale-105')}
          <div
            aria-hidden="true"
            className="halftone-overlay pointer-events-none absolute inset-0 opacity-22"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080808] via-[#080808]/45 to-[#080808]/35"
          />

          {/* Viewfinder Corner Ticks */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-2.5 right-2.5 h-3 w-3 border-t border-r border-[#FFD400]/55"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-2.5 left-2.5 h-3 w-3 border-t border-l border-[#FFD400]/55"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2.5 right-2.5 h-3 w-3 border-b border-r border-[#FFD400]/55"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2.5 left-2.5 h-3 w-3 border-b border-l border-[#FFD400]/55"
          />

          {/* Top Bar */}
          <div className="relative z-10 flex items-center justify-between gap-2 text-[10px]">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#FFD400]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#FFD400]" aria-hidden="true" />
              دوره و سمینار
            </span>
            <span className="font-en tracking-[0.2em] text-[#ecebe6]/75">MASTERCLASS</span>
          </div>

          {/* Center Tactile Play Reticle */}
          <div className="relative z-10 my-auto flex items-center justify-center">
            <span
              aria-hidden="true"
              className="flex h-12 w-12 items-center justify-center rounded-full border border-[#FFD400]/70 bg-[#080808]/70 text-[#FFD400] backdrop-blur-xs transition-transform duration-300 group-hover:scale-110 group-hover:bg-[#FFD400] group-hover:text-[#080808]"
            >
              <Play className="mr-0.5 h-5 w-5 fill-current" />
            </span>
          </div>

          {/* Bottom Slate Title */}
          <div className="relative z-10 text-right">
            <h4 className="font-disp line-clamp-2 text-lg leading-[1.2] text-[#ecebe6] sm:text-xl">
              {product.titleFa}
            </h4>
            <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-[#b0aea6]">
              <span className="truncate">{speaker?.nameFa ?? 'لول‌آپ'}</span>
              <span className="font-en shrink-0 tracking-[0.16em] text-[#ecebe6]/75">
                {product.titleEn}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ── FORMAT 3: STUDIO AUDIOBOOK SLEEVE + SLIDING VINYL DISC ── */
  return (
    <div
      className={`relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden px-5 py-5 sm:aspect-[4/4.6] sm:px-6 sm:py-6 ${className}`}
      style={{ background: palette.stage }}
    >
      <div
        aria-hidden="true"
        className="editorial-grid-bg pointer-events-none absolute inset-0 opacity-60"
      />

      {/* Sleeve + Disc Wrapper (shifted slightly right so vinyl peeks cleanly on left) */}
      <div className="relative flex aspect-square h-[82%] max-h-[240px] items-center translate-x-[10%]">
        {/* Sliding Grooved Vinyl Record */}
        <div
          aria-hidden="true"
          className="vinyl-disc absolute top-[5%] left-[-26%] h-[90%] w-[90%] rounded-full border border-[rgba(236,235,230,0.18)] shadow-2xl"
        />

        {/* Square Matte Audio Jacket */}
        <div
          className="relative z-10 flex h-full w-full flex-col justify-between overflow-hidden rounded-lg border p-4 text-right shadow-2xl transition-transform duration-300 group-hover:-translate-y-1"
          style={{
            background: palette.cover,
            borderColor: palette.border,
          }}
        >
          {renderBackdropMedia('opacity-38 transition-transform duration-500 group-hover:scale-105')}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080808] via-[#080808]/55 to-[#080808]/25"
          />

          <div className="relative z-10 flex items-center justify-between gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#FFD400]/55 bg-[#080808]/75 text-[#FFD400]">
              <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            {/* Minimal static waveform motif */}
            <div aria-hidden="true" className="flex items-end gap-[3px] h-4">
              <span className="w-[2px] h-1.5 rounded-full bg-[#FFD400]/65" />
              <span className="w-[2px] h-3.5 rounded-full bg-[#FFD400]" />
              <span className="w-[2px] h-2.5 rounded-full bg-[#FFD400]/80" />
              <span className="w-[2px] h-4 rounded-full bg-[#FFD400]" />
              <span className="w-[2px] h-2 rounded-full bg-[#FFD400]/65" />
            </div>
          </div>

          <div className="relative z-10 mt-auto">
            <p className="text-[10px] font-bold text-[#FFD400]">کتاب صوتی</p>
            <h4 className="font-disp mt-0.5 line-clamp-2 text-lg leading-[1.2] text-[#ecebe6] sm:text-xl">
              {product.titleFa}
            </h4>
            <p className="font-en mt-1 line-clamp-1 text-[10px] tracking-[0.18em] text-[#b0aea6]">
              {product.titleEn}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
