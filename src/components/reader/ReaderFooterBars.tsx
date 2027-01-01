import { BookOpen, ChevronLeft, ChevronRight } from 'lucide-react';
import { toPersianDigits } from '../../utils/catalog';
import type { ReaderPreferences, ResolvedThemeTokens } from '../../utils/reader';

interface ReaderFooterBarsProps {
  layoutMode: ReaderPreferences['layoutMode'];
  activeChapterIdx: number;
  totalChapters: number;
  clampedPageIndex: number;
  totalChapterPages: number;
  overallPercent: number;
  isChapterLocked: boolean;
  hasActiveBookmark: boolean;
  theme: ResolvedThemeTokens;
  onPrevPageOrChapter: () => void;
  onNextPageOrChapter: () => void;
  onNavigateRelativeChapter: (delta: -1 | 1) => void;
  onJumpToChapterPage: (pageNumber: number) => void;
  onToggleBookmark: () => void;
  onOpenToc: () => void;
  onToggleLayoutMode: () => void;
}

export function ReaderFooterBars({
  layoutMode,
  activeChapterIdx,
  totalChapters,
  clampedPageIndex,
  totalChapterPages,
  overallPercent,
  isChapterLocked,
  hasActiveBookmark,
  theme,
  onPrevPageOrChapter,
  onNextPageOrChapter,
  onNavigateRelativeChapter,
  onJumpToChapterPage,
  onToggleBookmark,
  onOpenToc,
  onToggleLayoutMode,
}: ReaderFooterBarsProps) {
  return (
    <>
      {/* MOBILE MINIMAL FOOTER (Thin progress line + hanging crimson bookmark ribbon + page/chapter readout) */}
      <footer
        className="relative z-20 shrink-0 px-5 pt-2 md:hidden"
        style={{
          backgroundColor: theme.bg,
          color: theme.ink,
          paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        }}
      >
        {/* Hairline Progress Track + Hanging Bookmark Ribbon (explicit non-overlapping touch row) */}
        <div className="relative h-10 pt-2">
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
          {layoutMode === 'paged' && totalChapterPages > 1 && (
            <input
              type="range"
              min={1}
              max={totalChapterPages}
              step={1}
              value={clampedPageIndex + 1}
              aria-label="جست‌وجوی سریع صفحه در این فصل"
              onChange={(e) => onJumpToChapterPage(Number(e.target.value))}
              className="absolute inset-x-0 top-0 h-5 w-full cursor-pointer opacity-0"
            />
          )}

          {/* Crisp Hanging Bookmark Ribbon at Reading Anchor */}
          <button
            type="button"
            onClick={onToggleBookmark}
            disabled={isChapterLocked}
            aria-label={hasActiveBookmark ? 'حذف نشانک این صفحه' : 'نشانک‌گذاری این صفحه'}
            aria-pressed={hasActiveBookmark}
            className="absolute top-[6px] flex h-8 w-10 items-start justify-center pt-0.5 transition-transform active:scale-90 disabled:opacity-35"
            style={{
              right: `${Math.min(94, Math.max(2, overallPercent * 0.92))}%`,
              transform: 'translateX(50%)',
            }}
          >
            <svg viewBox="0 0 14 20" className="h-4 w-3 drop-shadow-xs" aria-hidden="true">
              <path
                d="M1 0h12v19l-6-4.5L1 19V0z"
                fill="#D92D20"
                fillOpacity={hasActiveBookmark ? 1 : 0.85}
              />
            </svg>
          </button>
        </div>

        {/* Centered Page & Chapter Counter with Chevrons */}
        <div className="mt-1 flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (layoutMode === 'paged') {
                onPrevPageOrChapter();
              } else {
                onNavigateRelativeChapter(-1);
              }
            }}
            disabled={
              layoutMode === 'paged'
                ? activeChapterIdx === 0 && clampedPageIndex === 0
                : activeChapterIdx === 0
            }
            aria-label={layoutMode === 'paged' ? 'صفحه قبلی' : 'فصل قبلی'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-opacity active:opacity-60 disabled:opacity-25"
            style={{ color: theme.ink }}
          >
            <ChevronRight className="h-[18px] w-[18px] stroke-[2]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onOpenToc}
            aria-label="باز کردن فهرست فصل‌ها"
            className="tabular-fa flex min-h-[44px] flex-1 flex-col items-center justify-center text-center leading-tight transition-opacity active:opacity-60"
            style={{ color: theme.ink }}
          >
            {layoutMode === 'paged' ? (
              <>
                <span className="text-[13px] font-bold">
                  صفحه {toPersianDigits(clampedPageIndex + 1)} از{' '}
                  {toPersianDigits(totalChapterPages)}
                </span>
                <span
                  className="mt-0.5 text-[11px] font-medium"
                  style={{ color: theme.muted }}
                >
                  فصل {toPersianDigits(activeChapterIdx + 1)} از {toPersianDigits(totalChapters)} · کل کتاب{' '}
                  {toPersianDigits(overallPercent)}٪
                </span>
              </>
            ) : (
              <>
                <span className="text-[13px] font-bold">
                  فصل {toPersianDigits(activeChapterIdx + 1)} از {toPersianDigits(totalChapters)}
                </span>
                <span
                  className="mt-0.5 text-[11px] font-medium"
                  style={{ color: theme.muted }}
                >
                  کل کتاب {toPersianDigits(overallPercent)}٪
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (layoutMode === 'paged') {
                onNextPageOrChapter();
              } else {
                onNavigateRelativeChapter(1);
              }
            }}
            disabled={
              layoutMode === 'paged'
                ? activeChapterIdx === totalChapters - 1 &&
                  clampedPageIndex >= totalChapterPages - 1
                : activeChapterIdx === totalChapters - 1
            }
            aria-label={layoutMode === 'paged' ? 'صفحه بعدی' : 'فصل بعدی'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-opacity active:opacity-60 disabled:opacity-25"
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
        {layoutMode === 'paged' && !isChapterLocked ? (
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
            <button
              type="button"
              onClick={onPrevPageOrChapter}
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
                  صفحه {toPersianDigits(clampedPageIndex + 1)} از{' '}
                  {toPersianDigits(totalChapterPages)}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  فصل {toPersianDigits(activeChapterIdx + 1)} از {toPersianDigits(totalChapters)}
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
                  onChange={(e) => onJumpToChapterPage(Number(e.target.value))}
                  className="h-1.5 w-full max-w-[260px] cursor-pointer"
                  style={{ accentColor: theme.accent }}
                />
              )}
            </div>

            <button
              type="button"
              onClick={onNextPageOrChapter}
              disabled={
                activeChapterIdx === totalChapters - 1 &&
                clampedPageIndex >= totalChapterPages - 1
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
              onClick={onToggleLayoutMode}
              className="inline-flex min-h-[36px] items-center gap-1.5 font-bold underline underline-offset-4 transition-opacity hover:opacity-80"
              style={{ color: theme.ink }}
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {layoutMode === 'scroll' ? 'تغییر به صفحه‌بندی کتابی' : 'تغییر به اسکرول پیوسته'}
              </span>
            </button>
          </div>
        )}
      </footer>
    </>
  );
}
