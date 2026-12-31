import { ArrowLeft, ArrowRight, Bookmark, Download, List, Search, Settings, Type } from 'lucide-react';
import type { Product } from '../../data/catalog';
import { toPersianDigits } from '../../utils/catalog';
import { formatChapterBadgeFa, type BookChapter, type ResolvedThemeTokens } from '../../utils/reader';
import type { StudyDrawerTab } from './ReaderStudyDrawer';

interface ReaderHeaderBarsProps {
  book: Product;
  chapters: BookChapter[];
  activeChapter: BookChapter;
  unlocked: boolean;
  isChapterLocked: boolean;
  hasActiveBookmark: boolean;
  pdfUrl?: string;
  overallPercent: number;
  studyCount: number;
  appearanceOpen: boolean;
  theme: ResolvedThemeTokens;
  onOpenStudyDrawer: (tab: StudyDrawerTab) => void;
  onToggleAppearance: () => void;
  onToggleBookmark: () => void;
  onClose: () => void;
}

export function ReaderHeaderBars({
  book,
  chapters,
  activeChapter,
  unlocked,
  isChapterLocked,
  hasActiveBookmark,
  pdfUrl,
  overallPercent,
  studyCount,
  appearanceOpen,
  theme,
  onOpenStudyDrawer,
  onToggleAppearance,
  onToggleBookmark,
  onClose,
}: ReaderHeaderBarsProps) {
  const desktopBadgeLabel = (() => {
    const badge = formatChapterBadgeFa(activeChapter);
    if (/^(فصل|قانون|بخش)\s/.test(badge)) {
      const numberedTotal = chapters.filter((c) => c.index > 0).length || chapters.length;
      return `${badge} از ${toPersianDigits(numberedTotal)}`;
    }
    return badge;
  })();

  return (
    <>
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
          onClick={() => onOpenStudyDrawer('toc')}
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
            onClick={onToggleAppearance}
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
              {desktopBadgeLabel} ·{' '}
              {unlocked ? 'نسخهٔ کامل' : activeChapter.isSample ? 'نمونه رایگان' : 'قفل‌شده'}
              {book.publicationStatus === 'staging' ? ' · پیش‌نمایش داخلی' : ''}
            </p>
          </div>
        </div>

        {/* Left Zone (RTL end): Optional PDF (gated on unlocked), Bookmark, Search, TOC/Study, Appearance */}
        <div className="flex shrink-0 items-center gap-1.5">
          {pdfUrl && unlocked && (
            <a
              href={pdfUrl}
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
            onClick={onToggleBookmark}
            disabled={isChapterLocked}
            aria-label={hasActiveBookmark ? 'حذف نشانک این صفحه' : 'نشانک‌گذاری این صفحه'}
            aria-pressed={hasActiveBookmark}
            className="flex h-10 w-10 items-center justify-center rounded-full border transition-colors disabled:opacity-35"
            style={{
              borderColor: hasActiveBookmark ? theme.accent : theme.border,
              backgroundColor: hasActiveBookmark ? theme.accentSoft : 'transparent',
              color: hasActiveBookmark ? theme.accent : theme.ink,
            }}
          >
            <Bookmark
              className={`h-4 w-4 ${hasActiveBookmark ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => onOpenStudyDrawer('search')}
            aria-label="جستجو در متن کتاب"
            className="flex h-10 w-10 items-center justify-center rounded-full border transition-opacity hover:opacity-80"
            style={{ borderColor: theme.border, color: theme.ink }}
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onOpenStudyDrawer('toc')}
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
            onClick={onToggleAppearance}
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
    </>
  );
}
