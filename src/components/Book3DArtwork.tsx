import { useRef, useState, type PointerEvent } from 'react';
import { RotateCw } from 'lucide-react';
import type { BookCoverTheme, Product, Speaker } from '../data/catalog';

interface Book3DArtworkProps {
  product: Product;
  speaker?: Speaker;
  className?: string;
  onOpen?: () => void;
}

interface TranslatedCoverStyle {
  spineBg: string;
  spineAccent: string;
  badgeText: string;
  renderFace: (product: Product, speaker?: Speaker, portraitUrl?: string | null) => React.ReactNode;
}

function getStageBg(style: Product['accentStyle']): string {
  if (style === 'amber') {
    return 'radial-gradient(ellipse 75% 65% at 50% 42%, rgba(255,212,0,0.16), rgba(245,158,11,0.05) 48%, #0c0c0b 92%)';
  }
  if (style === 'steel') {
    return 'radial-gradient(ellipse 75% 65% at 50% 42%, rgba(236,235,230,0.12), rgba(141,140,134,0.05) 52%, #0b0b0a 92%)';
  }
  return 'radial-gradient(ellipse 75% 65% at 50% 42%, rgba(236,235,230,0.10), transparent 62%), #0b0b0a';
}

function buildCatalogCoverDesign(
  theme: BookCoverTheme,
  failedBackUrl: string | null,
  onBackImageError: (url: string) => void
): TranslatedCoverStyle {
  const accent = theme.accent;
  const titleColor = theme.titleColor ?? '#f4f3ee';
  const mutedColor = theme.mutedColor ?? 'rgba(236, 235, 230, 0.82)';
  const badgeText = theme.badgeFa ?? 'نسخه اختصاصی لول‌آپ';
  const motif = theme.motif ?? 'classic-frame';

  return {
    spineBg: theme.spineBg,
    spineAccent: accent,
    badgeText,
    renderFace: (product, speaker) => {
      const backUrl = theme.backImageUrl ?? null;
      if (backUrl && failedBackUrl !== backUrl) {
        return (
          <img
            src={backUrl}
            alt={`جلد فارسی اختصاصی لول‌آپ برای کتاب ${product.titleFa}`}
            loading="lazy"
            draggable={false}
            onError={() => onBackImageError(backUrl)}
            className="pointer-events-none h-full w-full object-cover"
          />
        );
      }

      const tagline = theme.taglineFa ?? product.subtitleFa;
      const isMinimal = motif === 'minimal';
      const isZiggurat = motif === 'ziggurat';

      return (
        <div
          className="relative flex h-full w-full flex-col justify-between overflow-hidden p-2.5 text-center"
          style={{ background: theme.bg }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[44%] opacity-25"
            style={{
              background: `radial-gradient(ellipse 72% 85% at 50% 100%, ${accent} 0%, transparent 74%)`,
            }}
          />
          <div
            className={`relative z-10 flex h-full w-full flex-col items-center justify-between ${
              isMinimal ? 'p-1.5' : 'border-[1.5px] p-1'
            }`}
            style={{ borderColor: isMinimal ? 'transparent' : `${accent}b3` }}
          >
            <div
              className={`flex h-full w-full flex-col items-center justify-between px-2.5 py-3 ${
                isMinimal ? '' : 'border'
              }`}
              style={{ borderColor: isMinimal ? 'transparent' : `${accent}59` }}
            >
              <div className="w-full">
                <p
                  className="text-[6.5px] font-bold tracking-[0.06em]"
                  style={{ color: accent }}
                >
                  {badgeText}
                </p>
                <div
                  className="mx-auto mt-1 h-px w-10"
                  style={{ backgroundColor: `${accent}a6` }}
                />
              </div>

              <div className="my-auto flex flex-col items-center px-1">
                {isZiggurat && (
                  <div
                    aria-hidden="true"
                    className="mb-2 flex flex-col items-center gap-[2px] opacity-85"
                  >
                    <span className="h-[2.5px] w-3" style={{ backgroundColor: accent }} />
                    <span className="h-[2.5px] w-5 opacity-85" style={{ backgroundColor: accent }} />
                    <span className="h-[2.5px] w-7 opacity-70" style={{ backgroundColor: accent }} />
                  </div>
                )}
                <h4
                  className="font-disp line-clamp-3 text-[1.18rem] leading-[1.2] drop-shadow-[0_2px_6px_rgba(0,0,0,0.7)]"
                  style={{ color: titleColor }}
                >
                  {product.titleFa}
                </h4>
                <div
                  className="mx-auto my-2 h-px w-10"
                  style={{ backgroundColor: `${accent}8c` }}
                />
                {tagline && (
                  <p
                    className="line-clamp-2 max-w-[126px] text-[6.5px] font-bold leading-[1.45]"
                    style={{ color: mutedColor }}
                  >
                    {tagline}
                  </p>
                )}
              </div>

              <div className="w-full">
                <p className="text-[8.5px] font-black" style={{ color: titleColor }}>
                  {speaker?.nameFa ?? 'لول‌آپ فارسی'}
                </p>
                {theme.creditFa && (
                  <p className="mt-0.5 text-[6px]" style={{ color: `${accent}cc` }}>
                    {theme.creditFa}
                  </p>
                )}
                <div
                  className="mx-auto my-1 h-px w-8"
                  style={{ backgroundColor: `${accent}66` }}
                />
                <p
                  className="font-en text-[6.5px] tracking-[0.2em]"
                  style={{ color: `${accent}e6` }}
                >
                  LEVEL UP | FARSI
                </p>
                <p className="font-mono-ltr mt-0.5 text-[5.5px] text-[#ecebe6]/55">
                  @Levelup.farsi
                </p>
              </div>
            </div>
          </div>
        </div>
      );
    },
  };
}

function getTranslatedCoverDesign(
  product: Product,
  failedBackUrl: string | null,
  onBackImageError: (url: string) => void
): TranslatedCoverStyle {
  if (product.coverTheme) {
    return buildCatalogCoverDesign(product.coverTheme, failedBackUrl, onBackImageError);
  }

  switch (product.id) {
    case '48-laws-of-power':
      return {
        spineBg: 'linear-gradient(180deg, #0b1540 0%, #070e29 100%)',
        spineAccent: '#e5c158',
        badgeText: 'نسخه اختصاصی لول‌آپ',
        renderFace: (_product, speaker) => (
          <div
            className="relative flex h-full w-full flex-col items-center justify-between overflow-hidden px-3 py-4 text-center"
            style={{ background: 'linear-gradient(160deg, #b02119 0%, #891610 55%, #5d0d08 100%)' }}
          >
            {/* Central iconic royal navy vertical band */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-1/2 w-[58%] -translate-x-1/2 border-x border-[#e5c158]/55"
              style={{ background: 'linear-gradient(180deg, #101f57 0%, #0a143a 60%, #060d26 100%)' }}
            />
            <div className="relative z-10 w-full px-1">
              <p className="text-[7px] font-bold tracking-[0.06em] text-[#e5c158]">
                نسخه اختصاصی لول‌آپ
              </p>
              <div className="mx-auto mt-1 h-px w-10 bg-[#e5c158]/70" />
            </div>

            <div className="relative z-10 my-auto flex flex-col items-center px-1.5">
              <span className="font-disp text-[2rem] leading-none text-[#e5c158] drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]">
                ۴۸
              </span>
              <h4 className="font-disp mt-1 text-[1.12rem] leading-[1.18] text-[#f6e3a1] drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]">
                قانون
                <br />
                قدرت
              </h4>
              <div className="mx-auto my-2 h-px w-10 bg-[#e5c158]/60" />
              <p className="text-[8px] font-bold text-[#ecebe6]/90">
                {speaker?.nameFa ?? 'رابرت گرین'}
              </p>
              <p className="mt-0.5 text-[6.5px] text-[#e5c158]/80">ترجمه فرناز کامیار</p>
            </div>

            <div className="relative z-10 flex w-full flex-col items-center gap-0.5">
              <span className="font-en text-[7px] tracking-[0.22em] text-[#e5c158]/90">
                LEVEL UP | FARSI
              </span>
              <span className="font-mono-ltr text-[6px] text-[#ecebe6]/60">@Levelup.farsi</span>
            </div>
          </div>
        ),
      };

    case 'eat-that-frog':
      return {
        spineBg: 'linear-gradient(180deg, #2d8a27 0%, #1c5e17 100%)',
        spineAccent: '#FFD400',
        badgeText: 'نسخه اختصاصی لول‌آپ',
        renderFace: (product, speaker) => (
          <div
            className="relative flex h-full w-full flex-col justify-between overflow-hidden text-center"
            style={{ background: 'linear-gradient(170deg, #52b83f 0%, #2f8b28 65%, #206b1b 100%)' }}
          >
            <div className="px-3 pt-3.5 pb-1.5">
              <p className="text-[7px] font-black text-[#0b162c]/85">نسخه اختصاصی لول‌آپ</p>
              <h4 className="font-disp mt-1 text-[1.22rem] leading-[1.15] text-[#0b162c]">
                {product.titleFa}
              </h4>
            </div>

            {/* Iconic white stripe band */}
            <div className="w-full bg-[#f8faf7] px-3 py-2.5 shadow-sm">
              <p className="text-[8.5px] font-black leading-[1.45] text-[#c81e1e]">
                ۲۱ روش عملی
              </p>
              <p className="mt-0.5 text-[7px] font-bold leading-[1.4] text-[#0b162c]">
                برای توقف اهمال‌کاری و انجام کارهای بیشتر در زمان کمتر
              </p>
            </div>

            {/* Iconic circular clock motif */}
            <div className="my-auto flex items-center justify-center py-2">
              <div className="flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-[#0b162c] bg-[#eef6ec] shadow-md">
                <div className="relative h-8 w-8 rounded-full border border-[#0b162c]/30">
                  <span className="absolute top-1.5 left-1/2 h-2.5 w-[2px] -translate-x-1/2 rounded-full bg-[#0b162c]" />
                  <span className="absolute top-1/2 left-1/2 h-[2px] w-2.5 origin-left -translate-y-1/2 rounded-full bg-[#c81e1e]" />
                  <span className="absolute top-1/2 left-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0b162c]" />
                </div>
              </div>
            </div>

            {/* Deep navy bottom band with gold author name */}
            <div className="w-full bg-[#0b162c] px-2.5 py-2.5">
              <p className="text-[10px] font-black text-[#FFD400]">
                {speaker?.nameFa ?? 'برایان تریسی'}
              </p>
              <p className="font-en mt-0.5 text-[6.5px] tracking-[0.2em] text-[#ecebe6]/75">
                LEVEL UP | FARSI
              </p>
            </div>
          </div>
        ),
      };

    case 'business-leadership':
      return {
        spineBg: 'linear-gradient(180deg, #138a32 0%, #0b5c20 100%)',
        spineAccent: '#ffffff',
        badgeText: 'نسخه اختصاصی لول‌آپ',
        renderFace: (_product, speaker, portraitUrl) => (
          <div
            className="relative flex h-full w-full flex-col justify-between overflow-hidden p-3.5 text-right"
            style={{ background: 'linear-gradient(160deg, #1ab040 0%, #128e32 62%, #0c6923 100%)' }}
          >
            {portraitUrl && (
              <img
                src={portraitUrl}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-0 h-[56%] w-[68%] object-cover object-top opacity-90 mix-blend-luminosity grayscale contrast-125"
                style={{
                  WebkitMaskImage:
                    'radial-gradient(ellipse 80% 85% at 35% 75%, #000 58%, transparent 100%)',
                  maskImage:
                    'radial-gradient(ellipse 80% 85% at 35% 75%, #000 58%, transparent 100%)',
                }}
              />
            )}
            <div className="relative z-10">
              <p className="text-[6.5px] font-bold tracking-[0.04em] text-[#05290d]/85">
                مجموعه موفقیت · نسخه اختصاصی لول‌آپ
              </p>
              <p className="mt-1 text-[9.5px] font-black text-[#05290d]">
                {speaker?.nameFa ?? 'برایان تریسی'}
              </p>
            </div>

            <div className="relative z-10 my-auto">
              <h4 className="font-disp text-[1.42rem] leading-[1.15] text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.2)]">
                رهبری
                <br />
                کسب و کار
              </h4>
              <div className="mt-1.5 h-[2px] w-8 bg-white/80" />
              <p className="mt-1.5 max-w-[115px] text-[7px] font-bold leading-[1.4] text-white/90">
                ۲۱ اصل عملی برای هدایت تیم و نتایج فوق‌العاده
              </p>
            </div>

            <div className="relative z-10 flex items-center justify-between text-[6.5px] font-bold text-white/90">
              <span className="font-en tracking-[0.18em]">LEVEL UP</span>
              <span className="font-mono-ltr">@Levelup.farsi</span>
            </div>
          </div>
        ),
      };

    case 'financial-independence':
      return {
        spineBg: 'linear-gradient(180deg, #0a5c46 0%, #063d2e 100%)',
        spineAccent: '#e2b73b',
        badgeText: 'نسخه اختصاصی لول‌آپ',
        renderFace: (product, speaker) => (
          <div
            className="relative flex h-full w-full flex-col justify-between overflow-hidden p-2.5 text-center"
            style={{ background: 'linear-gradient(160deg, #0c6d53 0%, #074c39 100%)' }}
          >
            {/* Iconic inner cream & gold framed card matching the original */}
            <div className="flex h-full w-full flex-col items-center justify-between rounded-[2px] border-[2px] border-[#e2b73b] bg-[#f7f3e8] px-2.5 py-3">
              <div>
                <span className="inline-block rounded-[2px] bg-[#0a5c46] px-2 py-0.5 text-[6.5px] font-bold text-[#f7f3e8]">
                  نسخه اختصاصی لول‌آپ
                </span>
                <p className="mt-2 text-[8px] font-black text-[#8f6c14]">۲۱ راز موفقیت</p>
                <h4 className="font-disp mt-1 text-[1.15rem] leading-[1.2] text-[#084c3a]">
                  {product.titleFa}
                </h4>
              </div>

              <div className="my-auto w-full border-y border-[#e2b73b]/70 py-2">
                <p className="text-[7px] font-bold leading-[1.5] text-[#0a5c46]">
                  پس‌انداز، انضباط مالی و ساخت ثروت پایدار
                </p>
              </div>

              <div>
                <p className="text-[9.5px] font-black text-[#0b1613]">
                  {speaker?.nameFa ?? 'برایان تریسی'}
                </p>
                <p className="font-en mt-0.5 text-[6.5px] tracking-[0.2em] text-[#8f6c14]">
                  LEVEL UP | FARSI
                </p>
              </div>
            </div>
          </div>
        ),
      };

    case 'tracy-12-step-goal-setting':
      return {
        spineBg: 'linear-gradient(180deg, #c92020 0%, #941313 100%)',
        spineAccent: '#ffffff',
        badgeText: 'نسخه اختصاصی لول‌آپ',
        renderFace: (_product, speaker) => (
          <div className="flex h-full w-full flex-col justify-between overflow-hidden bg-[#d62828] text-center">
            <div className="px-3 pt-3 pb-2">
              <p className="text-[6.5px] font-bold text-white/85">نسخه اختصاصی لول‌آپ</p>
              <p className="mt-1 text-[10px] font-black text-white">
                {speaker?.nameFa ?? 'برایان تریسی'}
              </p>
            </div>

            {/* Iconic stark white center stripe */}
            <div className="flex flex-1 flex-col items-center justify-center bg-[#fbfbf9] px-3 py-3">
              <span className="font-disp text-[2rem] leading-none text-[#d62828]">۱۲</span>
              <h4 className="font-disp mt-0.5 text-[1.15rem] leading-[1.2] text-[#0a0a09]">
                اصل هدف‌گذاری
              </h4>
            </div>

            <div className="px-3 py-3">
              <p className="text-[7px] font-bold leading-[1.5] text-white">
                چگونه سریع‌تر از آنچه فکر می‌کنی به همه‌ی اهداف خود برسی
              </p>
              <p className="font-en mt-1.5 text-[6.5px] tracking-[0.2em] text-white/80">
                LEVEL UP | FARSI
              </p>
            </div>
          </div>
        ),
      };

    case 'goggins-book-1':
      return {
        spineBg: 'linear-gradient(180deg, #121210 0%, #050504 100%)',
        spineAccent: '#cfa844',
        badgeText: 'نسخه اختصاصی لول‌آپ',
        renderFace: (_product, speaker, portraitUrl) => (
          <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#0a0a09] text-center">
            {portraitUrl && (
              <img
                src={portraitUrl}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-35 grayscale contrast-125"
              />
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/75 via-black/35 to-black/85"
            />
            <div className="relative z-10 px-3 pt-3.5">
              <p className="text-[6.5px] font-bold text-[#cfa844]">نسخه اختصاصی لول‌آپ</p>
            </div>
            <div className="relative z-10 my-auto px-3">
              <h4 className="font-disp text-[1.32rem] leading-[1.18] text-[#e0bd59] drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
                نمی‌تونی به من
                <br />
                آسیب بزنی
              </h4>
              <p className="mt-2 text-[7px] font-bold leading-[1.45] text-[#ecebe6]/85">
                بر ذهنت مسلط شو و محدودیت‌ها را بشکن
              </p>
            </div>
            <div className="relative z-10 bg-[#b89336] px-2.5 py-2.5">
              <p className="text-[9.5px] font-black text-white">
                {speaker?.nameFa ?? 'دیوید گاگینز'}
              </p>
              <p className="font-en mt-0.5 text-[6px] tracking-[0.22em] text-[#080808]/80">
                LEVEL UP | FARSI
              </p>
            </div>
          </div>
        ),
      };

    case 'jocko-book-1':
      return {
        spineBg: 'linear-gradient(180deg, #0c0c0b 0%, #050504 100%)',
        spineAccent: '#a61c1c',
        badgeText: 'نسخه اختصاصی لول‌آپ',
        renderFace: (_product, speaker) => (
          <div className="flex h-full w-full flex-col justify-between overflow-hidden bg-[#090909] p-2 text-center">
            <div className="flex h-full w-full flex-col justify-between border border-[#ecebe6]/75 bg-[#090909] p-2">
              <div>
                <div className="w-full bg-[#8f1414] px-1.5 py-1">
                  <p className="text-[6.5px] font-black text-white">نسخه اختصاصی لول‌آپ</p>
                </div>
                <h4 className="font-disp mt-3 text-[1.42rem] leading-[1.12] text-[#ecebe6]">
                  مالکیت
                  <br />
                  مطلق
                </h4>
                <div className="mx-auto my-2 h-px w-10 bg-[#ecebe6]/40" />
              </div>

              <div className="my-auto px-1">
                <p className="text-[7.5px] font-bold leading-[1.55] text-[#ecebe6]/85">
                  رهبری، نظم و مسئولیت صددرصد در کار و زندگی
                </p>
              </div>

              <div className="border-t border-[#ecebe6]/30 pt-2 pb-1">
                <p className="text-[8.5px] font-black text-[#ecebe6]">
                  {speaker?.nameFa ?? 'جاکو ویلینک'}
                </p>
                <p className="font-en mt-0.5 text-[6px] tracking-[0.22em] text-[#a61c1c]">
                  LEVEL UP | FARSI
                </p>
              </div>
            </div>
          </div>
        ),
      };

    case 'bruce-book-1':
      return {
        spineBg: 'linear-gradient(180deg, #e7e1d2 0%, #cfc8b6 100%)',
        spineAccent: '#6ea7cf',
        badgeText: 'نسخه اختصاصی لول‌آپ',
        renderFace: (_product, speaker) => (
          <div
            className="relative flex h-full w-full flex-col justify-between overflow-hidden p-3 text-center"
            style={{ background: 'linear-gradient(165deg, #f5f0e5 0%, #ece5d5 100%)' }}
          >
            {/* Subtle cerulean watercolor wash echoing original dragon ink */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-6 -left-6 h-32 w-32 rounded-full opacity-40 blur-xl"
              style={{ background: 'radial-gradient(circle, #6da8cf 0%, transparent 72%)' }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-10 -right-8 h-24 w-24 rounded-full opacity-25 blur-xl"
              style={{ background: 'radial-gradient(circle, #6da8cf 0%, transparent 72%)' }}
            />
            <div className="relative z-10 flex h-full w-full flex-col items-center justify-between border border-[#2a2926]/35 px-2.5 py-3">
              <p className="text-[6.5px] font-bold text-[#3f7ea8]">نسخه اختصاصی لول‌آپ</p>

              <div className="my-auto">
                <h4 className="font-disp text-[1.45rem] leading-[1.2] text-[#171614]">
                  مثل آب
                  <br />
                  باش
                </h4>
                <div className="mx-auto my-2 h-px w-10 bg-[#2a2926]/35" />
                <p className="text-[7px] font-bold text-[#2f6f99]">آموزه‌های بروس لی</p>
              </div>

              <div>
                <p className="text-[8px] font-black text-[#171614]">
                  {speaker?.nameFa ?? 'بروس لی'}
                </p>
                <p className="font-en mt-0.5 text-[6px] tracking-[0.2em] text-[#5e5c56]">
                  LEVEL UP | FARSI
                </p>
              </div>
            </div>
          </div>
        ),
      };

    case 'originals-book-1':
      return {
        spineBg: 'linear-gradient(180deg, #100f0d 0%, #050504 100%)',
        spineAccent: '#FFD400',
        badgeText: 'اورجینال لول‌آپ',
        renderFace: (product, speaker) => (
          <div className="relative flex h-full w-full flex-col items-center justify-between overflow-hidden bg-[#0a0a09] p-3 text-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-1/2 h-28 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-55 blur-xl"
              style={{ background: 'radial-gradient(ellipse, #FFD400 0%, #f59e0b 40%, transparent 74%)' }}
            />
            <div className="relative z-10 flex h-full w-full flex-col items-center justify-between border border-[#FFD400]/30 px-2 py-3">
              <p className="text-[6.5px] font-bold text-[#FFD400]">اورجینال اختصاصی لول‌آپ</p>

              <div className="my-auto flex flex-col items-center">
                <span
                  aria-hidden="true"
                  className="mb-2 h-8 w-3.5 rounded-full opacity-95 shadow-[0_0_24px_rgba(255,212,0,0.85)]"
                  style={{
                    background: 'linear-gradient(180deg, #fff5b8 0%, #FFD400 50%, #c26400 100%)',
                    clipPath: 'polygon(50% 0%, 88% 58%, 68% 100%, 32% 100%, 12% 58%)',
                  }}
                />
                <h4 className="font-disp text-[1.35rem] leading-[1.18] text-[#f4f3ee]">
                  {product.titleFa}
                </h4>
              </div>

              <div>
                <p className="text-[7.5px] font-bold text-[#ecebe6]/85">
                  {speaker?.nameFa ?? 'لول‌آپ فارسی'}
                </p>
                <p className="font-en mt-0.5 text-[6px] tracking-[0.22em] text-[#FFD400]/90">
                  LEVEL UP | FARSI
                </p>
              </div>
            </div>
          </div>
        ),
      };

    default:
      return {
        spineBg: 'linear-gradient(180deg, #1b1b19 0%, #090908 100%)',
        spineAccent: '#FFD400',
        badgeText: 'نسخه اختصاصی لول‌آپ',
        renderFace: (product, speaker) => (
          <div
            className="flex h-full w-full flex-col justify-between p-4 text-right"
            style={{ background: 'linear-gradient(155deg, #1c1b17 0%, #0c0c0a 100%)' }}
          >
            <div>
              <p className="text-[6.5px] font-bold text-[#FFD400]">نسخه اختصاصی لول‌آپ</p>
              <div className="mt-1.5 h-[2px] w-7 bg-[#FFD400]" />
            </div>
            <div className="my-auto">
              <h4 className="font-disp line-clamp-3 text-[1.2rem] leading-[1.2] text-[#ecebe6]">
                {product.titleFa}
              </h4>
              <p className="mt-1.5 text-[7px] font-bold text-[#b0aea6]">
                {speaker?.nameFa ?? 'لول‌آپ فارسی'}
              </p>
            </div>
            <p className="font-en text-[6.5px] tracking-[0.2em] text-[#FFD400]/80">
              LEVEL UP | FARSI
            </p>
          </div>
        ),
      };
  }
}

export function Book3DArtwork({ product, speaker, className = '', onOpen }: Book3DArtworkProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [failedBackUrl, setFailedBackUrl] = useState<string | null>(null);
  const [rotationY, setRotationY] = useState<number>(0); // 0 = Original, 180 = Translated Level Up
  const [dragDeltaDeg, setDragDeltaDeg] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isHovered, setIsHovered] = useState<boolean>(false);

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    moved: boolean;
    horizontalLocked: boolean;
  } | null>(null);

  const coverUrl = product.coverImageUrl ?? null;
  const hasCoverImage = Boolean(coverUrl) && failedUrl !== coverUrl;
  const isFree = product.priceToman === 0;
  const design = getTranslatedCoverDesign(product, failedBackUrl, setFailedBackUrl);
  const isShowingTranslated = Math.abs(Math.round(rotationY / 180) % 2) === 1;

  const hoverTiltDeg = isHovered && !isDragging ? (isShowingTranslated ? 12 : -12) : 0;
  const displayRotationY = rotationY + dragDeltaDeg + hoverTiltDeg;

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
      horizontalLocked: false,
    };
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;

    if (!drag.horizontalLocked) {
      if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
        drag.horizontalLocked = true;
        drag.moved = true;
        setIsDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* ignore capture failures */
        }
      } else {
        return;
      }
    }

    setDragDeltaDeg(dx * 0.72);
  };

  const finishDrag = (e: PointerEvent<HTMLDivElement>, cancelled = false) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const wasMoved = drag.moved;
    const finalDelta = dragDeltaDeg;
    dragRef.current = null;
    setIsDragging(false);
    setDragDeltaDeg(0);

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      /* ignore */
    }

    if (cancelled) return;

    if (wasMoved) {
      if (Math.abs(finalDelta) >= 36) {
        const direction = finalDelta > 0 ? 180 : -180;
        setRotationY((prev) => prev + direction);
      }
    } else {
      // Plain click (no drag): open product/reader if handler provided, otherwise turn the book
      if (onOpen) {
        onOpen();
      } else {
        setRotationY((prev) => prev + 180);
      }
    }
  };

  const handleFlipToggle = () => {
    setRotationY((prev) => prev + 180);
  };

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`book-3d-scene relative flex aspect-[4/3.1] w-full flex-col items-center justify-center overflow-hidden px-7 pt-5 pb-11 sm:aspect-[4/4.6] sm:px-8 sm:pt-6 sm:pb-12 ${className}`}
      style={{ background: getStageBg(product.accentStyle) }}
    >
      <div
        aria-hidden="true"
        className="editorial-grid-bg pointer-events-none absolute inset-0 opacity-60"
      />
      {/* Ground studio contact shadow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-9 left-1/2 h-4 w-36 -translate-x-1/2 rounded-full bg-black/75 blur-md"
      />

      {/* Turnable 3D Book Volume */}
      <div
        role="img"
        aria-label={
          isShowingTranslated
            ? `جلد فارسی اختصاصی لول‌آپ برای کتاب ${product.titleFa}`
            : `جلد اصلی کتاب ${product.titleFa}`
        }
        data-dragging={isDragging ? 'true' : 'false'}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishDrag(e, false)}
        onPointerCancel={(e) => finishDrag(e, true)}
        className="book-3d-body relative aspect-[2/3] h-full max-h-[268px] w-auto select-none sm:max-h-[282px]"
        style={{
          transform: `rotateY(${displayRotationY}deg) ${isHovered && !isDragging ? 'translateY(-3px)' : ''}`,
        }}
      >
        {/* FRONT FACE: Original Published Cover */}
        <div
          className="book-3d-face book-3d-front border bg-[#0c0c0b] shadow-2xl"
          style={{ borderColor: 'rgba(236, 235, 230, 0.22)' }}
        >
          {hasCoverImage && coverUrl ? (
            <img
              src={coverUrl}
              alt={`جلد اصلی کتاب ${product.titleFa}`}
              loading="lazy"
              draggable={false}
              onError={() => setFailedUrl(coverUrl)}
              className="pointer-events-none h-full w-full object-cover"
            />
          ) : (
            design.renderFace(product, speaker, speaker?.portraitUrl)
          )}

          {/* Subtle realistic binding crease & sheen */}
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
            className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/15 via-transparent to-white/10"
          />

          {/* Gold bookmark ribbon tab for free books */}
          {isFree && (
            <div
              aria-hidden="true"
              className="absolute top-0 left-3 z-20 flex h-7 w-3.5 items-end justify-center bg-[#FFD400] pb-1 shadow-md"
              style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 76%, 0 100%)' }}
            />
          )}
        </div>

        {/* BACK FACE: Exclusive Level Up | Farsi Translated Cover */}
        <div
          className="book-3d-face book-3d-back border shadow-2xl"
          style={{ borderColor: 'rgba(255, 212, 0, 0.36)' }}
        >
          {design.renderFace(product, speaker, speaker?.portraitUrl)}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-2.5 bg-gradient-to-l from-black/35 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/15 via-transparent to-white/10"
          />
        </div>

        {/* 3D PHYSICAL BINDING SPINE (Right Edge for RTL Books) */}
        <div
          aria-hidden="true"
          className="book-3d-spine flex flex-col items-center justify-between border-y border-black/35 py-3 shadow-inner"
          style={{ background: design.spineBg }}
        >
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: design.spineAccent }}
          />
          <span
            className="font-en text-[7px] tracking-[0.22em] opacity-85"
            style={{
              color: design.spineAccent,
              writingMode: 'vertical-rl',
            }}
          >
            LEVEL UP
          </span>
          <span
            className="h-1.5 w-1.5 rounded-full opacity-60"
            style={{ backgroundColor: design.spineAccent }}
          />
        </div>

        {/* 3D LAYERED PAPER PAGE EDGES */}
        <div aria-hidden="true" className="book-3d-pages" />
        <div aria-hidden="true" className="book-3d-top" />
        <div aria-hidden="true" className="book-3d-bottom" />
      </div>

      {/* Tactile Turn / Flip Control */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleFlipToggle();
        }}
        aria-label={
          isShowingTranslated
            ? `چرخش کتاب ${product.titleFa} به جلد اصلی`
            : `چرخش کتاب ${product.titleFa} به جلد فارسی اختصاصی لول‌آپ`
        }
        className="btn-glass-chip absolute bottom-2.5 left-1/2 z-20 inline-flex min-h-[28px] -translate-x-1/2 items-center gap-1.5 whitespace-nowrap px-3 py-1 text-[10px] font-bold"
      >
        <RotateCw
          className={`h-3 w-3 shrink-0 transition-transform duration-300 ${
            isShowingTranslated ? 'rotate-180 text-[#FFD400]' : ''
          }`}
          aria-hidden="true"
        />
        <span>{isShowingTranslated ? 'جلد اصلی' : 'جلد فارسی لول‌آپ'}</span>
      </button>
    </div>
  );
}
