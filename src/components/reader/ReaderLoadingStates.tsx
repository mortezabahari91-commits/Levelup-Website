import type { CSSProperties } from 'react';
import { AlertCircle, ArrowRight, Loader2, RotateCcw } from 'lucide-react';
import type { ResolvedThemeTokens } from '../../utils/reader';

interface ReaderLoadingStatesProps {
  bookTitleFa: string;
  loadState: 'idle' | 'loading' | 'ready' | 'error';
  loadError: string | null;
  theme: ResolvedThemeTokens;
  scopedVars: CSSProperties;
  onRetry: () => void;
  onClose: () => void;
}

export function ReaderLoadingStates({
  bookTitleFa,
  loadState,
  loadError,
  theme,
  scopedVars,
  onRetry,
  onClose,
}: ReaderLoadingStatesProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`کتابخوان آنلاین — ${bookTitleFa}`}
      style={scopedVars}
      className="reader-stage fixed inset-0 z-50 flex flex-col overflow-hidden"
    >
      <header
        className="relative z-20 flex h-14 shrink-0 items-center justify-between border-b px-4 md:px-6"
        style={{
          backgroundColor: theme.surface,
          borderColor: theme.border,
          color: theme.ink,
        }}
      >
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
        <p className="truncate px-3 text-sm font-black">{bookTitleFa}</p>
        <span className="w-16 shrink-0" aria-hidden="true" />
      </header>

      <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        {loadState === 'error' ? (
          <div
            className="w-full max-w-md rounded-2xl border p-6 md:p-8"
            style={{
              borderColor: theme.border,
              backgroundColor: theme.surface,
            }}
          >
            <div
              className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border"
              style={{ borderColor: theme.border, color: theme.accent }}
            >
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-lg font-black" style={{ color: theme.ink }}>
              خطا در بارگذاری متن کتاب
            </h2>
            <p className="mt-2 text-xs leading-6" style={{ color: theme.muted }}>
              متن «{bookTitleFa}» در حال حاضر بارگذاری نشد. اتصال اینترنت را بررسی کن و دوباره تلاش
              کن.
            </p>
            {loadError && <p className="sr-only">{loadError}</p>}
            <div className="mt-5 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full px-5 text-xs font-black transition-opacity hover:opacity-90 sm:w-auto"
                style={{ backgroundColor: theme.accent, color: theme.accentInk }}
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>تلاش مجدد</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full border px-5 text-xs font-bold transition-opacity hover:opacity-80 sm:w-auto"
                style={{ borderColor: theme.border, color: theme.ink }}
              >
                بازگشت به کاتالوگ
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3" role="status" aria-live="polite">
            <Loader2
              className="h-7 w-7 animate-spin"
              style={{ color: theme.accent }}
              aria-hidden="true"
            />
            <p className="text-sm font-bold" style={{ color: theme.ink }}>
              در حال بارگذاری متن کتاب…
            </p>
            <p className="text-xs" style={{ color: theme.muted }}>
              {bookTitleFa}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
