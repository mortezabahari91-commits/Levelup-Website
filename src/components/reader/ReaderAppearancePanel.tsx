import {
  AlignJustify,
  AlignRight,
  AlertTriangle,
  BookOpen,
  Minus,
  Palette,
  Plus,
  RotateCcw,
  ScrollText,
  Sun,
  X,
} from 'lucide-react';
import { toPersianDigits } from '../../utils/catalog';
import {
  DEFAULT_READER_PREFS,
  READER_FONT_OPTIONS,
  READER_THEME_PRESETS,
  type ReaderMeasure,
  type ReaderPreferences,
  type ResolvedThemeTokens,
} from '../../utils/reader';

interface ReaderAppearancePanelProps {
  open: boolean;
  prefs: ReaderPreferences;
  theme: ResolvedThemeTokens;
  onChangePrefs: (next: ReaderPreferences) => void;
  onClose: () => void;
}

const LINE_HEIGHT_OPTIONS: Array<{ value: number; labelFa: string }> = [
  { value: 1.6, labelFa: 'فشرده' },
  { value: 1.85, labelFa: 'متعادل' },
  { value: 2.15, labelFa: 'باز' },
];

const MEASURE_OPTIONS: Array<{ value: ReaderMeasure; labelFa: string }> = [
  { value: 'narrow', labelFa: 'باریک' },
  { value: 'standard', labelFa: 'استاندارد' },
  { value: 'wide', labelFa: 'عریض' },
];

export function ReaderAppearancePanel({
  open,
  prefs,
  theme,
  onChangePrefs,
  onClose,
}: ReaderAppearancePanelProps) {
  if (!open) return null;

  const isLowContrast = theme.contrastRatio < 4.5;

  const update = (patch: Partial<ReaderPreferences>) => {
    onChangePrefs({ ...prefs, ...patch });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center md:items-start md:justify-end md:p-4 md:pt-16"
      role="dialog"
      aria-modal="false"
      aria-label="تنظیمات ظاهر و خوانش کتاب"
    >
      {/* Click-outside backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/45 md:bg-black/25"
      />

      {/* Panel: Bottom sheet on mobile, floating popover on desktop */}
      <div
        className="relative z-10 flex max-h-[82svh] w-full flex-col overflow-hidden rounded-t-3xl border shadow-2xl md:max-h-[calc(100svh-5rem)] md:w-[370px] md:rounded-2xl"
        style={{
          backgroundColor: theme.surface,
          color: theme.ink,
          borderColor: theme.border,
        }}
      >
        {/* Header */}
        <div
          className="flex shrink-0 items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: theme.border }}
        >
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4" style={{ color: theme.accent }} aria-hidden="true" />
            <h3 className="text-sm font-black">تنظیمات ظاهر و مطالعه</h3>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChangePrefs(DEFAULT_READER_PREFS)}
              title="بازنشانی تنظیمات پیش‌فرض"
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border px-2.5 text-xs font-bold transition-opacity hover:opacity-80"
              style={{ borderColor: theme.border, color: theme.muted }}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>بازنشانی</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="بستن تنظیمات ظاهر"
              className="flex h-10 w-10 items-center justify-center rounded-full border transition-opacity hover:opacity-80"
              style={{ borderColor: theme.border, color: theme.muted }}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Settings Body */}
        <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {/* 1. Reading Mode (Continuous Scroll vs Paged View) */}
          <section className="space-y-2">
            <p className="text-xs font-bold" style={{ color: theme.muted }}>
              حالت نمایش کتاب
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => update({ layoutMode: 'scroll' })}
                aria-pressed={prefs.layoutMode === 'scroll'}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 text-xs font-bold transition-colors"
                style={{
                  borderColor: prefs.layoutMode === 'scroll' ? theme.accent : theme.border,
                  backgroundColor:
                    prefs.layoutMode === 'scroll' ? theme.accentSoft : theme.surfaceElevated,
                  color: prefs.layoutMode === 'scroll' ? theme.ink : theme.muted,
                }}
              >
                <ScrollText className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="whitespace-nowrap">اسکرول پیوسته</span>
              </button>
              <button
                type="button"
                onClick={() => update({ layoutMode: 'paged' })}
                aria-pressed={prefs.layoutMode === 'paged'}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 text-xs font-bold transition-colors"
                style={{
                  borderColor: prefs.layoutMode === 'paged' ? theme.accent : theme.border,
                  backgroundColor:
                    prefs.layoutMode === 'paged' ? theme.accentSoft : theme.surfaceElevated,
                  color: prefs.layoutMode === 'paged' ? theme.ink : theme.muted,
                }}
              >
                <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="whitespace-nowrap">صفحه‌بندی کتابی</span>
              </button>
            </div>
          </section>

          {/* 2. Font Size */}
          <section className="space-y-2.5 border-t pt-4" style={{ borderColor: theme.border }}>
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold" style={{ color: theme.muted }}>
                اندازهٔ قلم
              </span>
              <span className="tabular-fa font-bold" style={{ color: theme.ink }}>
                {toPersianDigits(prefs.fontSizePx)} پیکسل
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => update({ fontSizePx: Math.max(14, prefs.fontSizePx - 1) })}
                disabled={prefs.fontSizePx <= 14}
                aria-label="کوچک کردن قلم"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-opacity disabled:opacity-35"
                style={{ borderColor: theme.border, backgroundColor: theme.surfaceElevated }}
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <input
                type="range"
                min={14}
                max={28}
                step={1}
                value={prefs.fontSizePx}
                aria-label="تنظیم اندازه قلم"
                onChange={(e) => update({ fontSizePx: Number(e.target.value) })}
                className="h-2 flex-1 cursor-pointer accent-[#FFD400]"
                style={{ accentColor: theme.accent }}
              />
              <button
                type="button"
                onClick={() => update({ fontSizePx: Math.min(28, prefs.fontSizePx + 1) })}
                disabled={prefs.fontSizePx >= 28}
                aria-label="بزرگ کردن قلم"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-opacity disabled:opacity-35"
                style={{ borderColor: theme.border, backgroundColor: theme.surfaceElevated }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </section>

          {/* 3. Persian Font Family */}
          <section className="space-y-2 border-t pt-4" style={{ borderColor: theme.border }}>
            <p className="text-xs font-bold" style={{ color: theme.muted }}>
              نوع قلم فارسی
            </p>
            <div className="grid grid-cols-2 gap-2">
              {READER_FONT_OPTIONS.map((font) => {
                const active = prefs.fontFamily === font.id;
                return (
                  <button
                    key={font.id}
                    type="button"
                    onClick={() => update({ fontFamily: font.id })}
                    aria-pressed={active}
                    className="flex min-h-[54px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-right transition-colors"
                    style={{
                      borderColor: active ? theme.accent : theme.border,
                      backgroundColor: active ? theme.accentSoft : theme.surfaceElevated,
                      fontFamily: font.cssFamily,
                    }}
                  >
                    <span className="text-sm font-bold leading-snug" style={{ color: theme.ink }}>
                      {font.labelFa}
                    </span>
                    <span className="text-[11px]" style={{ color: theme.muted }}>
                      {font.subtitleFa}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. Color Theme Presets + Custom Color Picker */}
          <section className="space-y-3 border-t pt-4" style={{ borderColor: theme.border }}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold" style={{ color: theme.muted }}>
                رنگ صفحه و پوستهٔ مطالعه
              </p>
              <button
                type="button"
                onClick={() => update({ themePreset: 'custom' })}
                aria-pressed={prefs.themePreset === 'custom'}
                className="text-xs font-bold underline underline-offset-4 transition-opacity hover:opacity-80"
                style={{ color: prefs.themePreset === 'custom' ? theme.accent : theme.muted }}
              >
                رنگ دلخواه
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {READER_THEME_PRESETS.map((preset) => {
                const active = prefs.themePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => update({ themePreset: preset.id })}
                    aria-pressed={active}
                    className="flex min-h-[46px] items-center gap-2.5 rounded-xl border px-3 py-2 text-right transition-transform active:scale-[0.98]"
                    style={{
                      backgroundColor: preset.bg,
                      color: preset.ink,
                      borderColor: active ? preset.accent : preset.border,
                      boxShadow: active ? `0 0 0 1px ${preset.accent}` : undefined,
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 rounded-full border"
                      style={{
                        backgroundColor: preset.accent,
                        borderColor: preset.border,
                      }}
                    />
                    <span className="truncate text-xs font-bold">{preset.labelFa}</span>
                  </button>
                );
              })}
            </div>

            {/* Custom Color Pickers when Custom theme is active */}
            {prefs.themePreset === 'custom' && (
              <div
                className="space-y-3 rounded-xl border p-3.5"
                style={{
                  borderColor: theme.border,
                  backgroundColor: theme.surfaceElevated,
                }}
              >
                <div className="grid grid-cols-3 gap-2">
                  <label className="flex flex-col items-center gap-1.5 text-center text-[11px] font-bold">
                    <span style={{ color: theme.muted }}>پس‌زمینه</span>
                    <input
                      type="color"
                      value={prefs.customColors.background}
                      onChange={(e) =>
                        update({
                          themePreset: 'custom',
                          customColors: { ...prefs.customColors, background: e.target.value },
                        })
                      }
                      aria-label="رنگ پس‌زمینه"
                      className="h-10 w-full cursor-pointer rounded-lg border bg-transparent p-0.5"
                      style={{ borderColor: theme.border }}
                    />
                  </label>
                  <label className="flex flex-col items-center gap-1.5 text-center text-[11px] font-bold">
                    <span style={{ color: theme.muted }}>رنگ متن</span>
                    <input
                      type="color"
                      value={prefs.customColors.text}
                      onChange={(e) =>
                        update({
                          themePreset: 'custom',
                          customColors: { ...prefs.customColors, text: e.target.value },
                        })
                      }
                      aria-label="رنگ متن"
                      className="h-10 w-full cursor-pointer rounded-lg border bg-transparent p-0.5"
                      style={{ borderColor: theme.border }}
                    />
                  </label>
                  <label className="flex flex-col items-center gap-1.5 text-center text-[11px] font-bold">
                    <span style={{ color: theme.muted }}>رنگ تاکیدی</span>
                    <input
                      type="color"
                      value={prefs.customColors.accent}
                      onChange={(e) =>
                        update({
                          themePreset: 'custom',
                          customColors: { ...prefs.customColors, accent: e.target.value },
                        })
                      }
                      aria-label="رنگ تاکیدی"
                      className="h-10 w-full cursor-pointer rounded-lg border bg-transparent p-0.5"
                      style={{ borderColor: theme.border }}
                    />
                  </label>
                </div>

                {/* Live WCAG contrast feedback */}
                <div className="flex items-center justify-between text-[11px]">
                  <span style={{ color: theme.muted }}>نسبت کنتراست خوانایی</span>
                  <span className="tabular-fa font-bold" style={{ color: theme.ink }}>
                    {toPersianDigits(theme.contrastRatio)}:۱
                  </span>
                </div>
                {isLowContrast && (
                  <p
                    role="alert"
                    className="flex items-start gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-2 text-[11px] leading-relaxed text-amber-400"
                  >
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      کنتراست متن و پس‌زمینه کم است؛ برای خوانایی راحت‌تر فاصلهٔ تیرگی و روشنی را
                      بیشتر کن.
                    </span>
                  </p>
                )}
              </div>
            )}

            {/* Brightness Dimmer */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold" style={{ color: theme.muted }}>
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>نور صفحه</span>
                </span>
                <span className="tabular-fa font-bold" style={{ color: theme.ink }}>
                  {toPersianDigits(Math.round(prefs.brightness * 100))}٪
                </span>
              </div>
              <input
                type="range"
                min={0.7}
                max={1}
                step={0.02}
                value={prefs.brightness}
                aria-label="تنظیم نور صفحه مطالعه"
                onChange={(e) => update({ brightness: Number(e.target.value) })}
                className="h-2 w-full cursor-pointer"
                style={{ accentColor: theme.accent }}
              />
            </div>
          </section>

          {/* 5. Line Height, Column Width & Text Alignment */}
          <section className="space-y-3.5 border-t pt-4" style={{ borderColor: theme.border }}>
            {/* Line Height */}
            <div className="space-y-1.5">
              <p className="text-xs font-bold" style={{ color: theme.muted }}>
                فاصلهٔ خطوط
              </p>
              <div className="grid grid-cols-3 gap-2">
                {LINE_HEIGHT_OPTIONS.map((opt) => {
                  const active = Math.abs(prefs.lineHeight - opt.value) < 0.05;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => update({ lineHeight: opt.value })}
                      aria-pressed={active}
                      className="min-h-[42px] rounded-xl border text-xs font-bold transition-colors"
                      style={{
                        borderColor: active ? theme.accent : theme.border,
                        backgroundColor: active ? theme.accentSoft : theme.surfaceElevated,
                        color: active ? theme.ink : theme.muted,
                      }}
                    >
                      {opt.labelFa}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Reading Margins / Measure */}
            <div className="space-y-1.5">
              <p className="text-xs font-bold" style={{ color: theme.muted }}>
                عرض ستون و حاشیه
              </p>
              <div className="grid grid-cols-3 gap-2">
                {MEASURE_OPTIONS.map((opt) => {
                  const active = prefs.measure === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => update({ measure: opt.value })}
                      aria-pressed={active}
                      className="min-h-[42px] rounded-xl border text-xs font-bold transition-colors"
                      style={{
                        borderColor: active ? theme.accent : theme.border,
                        backgroundColor: active ? theme.accentSoft : theme.surfaceElevated,
                        color: active ? theme.ink : theme.muted,
                      }}
                    >
                      {opt.labelFa}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Text Alignment */}
            <div className="space-y-1.5">
              <p className="text-xs font-bold" style={{ color: theme.muted }}>
                تراز متن
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => update({ textAlign: 'right' })}
                  aria-pressed={prefs.textAlign === 'right'}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-colors"
                  style={{
                    borderColor: prefs.textAlign === 'right' ? theme.accent : theme.border,
                    backgroundColor:
                      prefs.textAlign === 'right' ? theme.accentSoft : theme.surfaceElevated,
                    color: prefs.textAlign === 'right' ? theme.ink : theme.muted,
                  }}
                >
                  <AlignRight className="h-4 w-4" aria-hidden="true" />
                  <span>راست‌چین</span>
                </button>
                <button
                  type="button"
                  onClick={() => update({ textAlign: 'justify' })}
                  aria-pressed={prefs.textAlign === 'justify'}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-colors"
                  style={{
                    borderColor: prefs.textAlign === 'justify' ? theme.accent : theme.border,
                    backgroundColor:
                      prefs.textAlign === 'justify' ? theme.accentSoft : theme.surfaceElevated,
                    color: prefs.textAlign === 'justify' ? theme.ink : theme.muted,
                  }}
                >
                  <AlignJustify className="h-4 w-4" aria-hidden="true" />
                  <span>هم‌تراز (کامل)</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
