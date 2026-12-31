import { Lock, ShoppingBag } from 'lucide-react';
import type { Product } from '../../data/catalog';
import { formatToman, toPersianDigits } from '../../utils/catalog';
import type { ResolvedThemeTokens } from '../../utils/reader';

interface ReaderPaywallCardProps {
  book: Product;
  totalChapters: number;
  actualSampleCount: number;
  theme: ResolvedThemeTokens;
  onUnlockCheckout: (book: Product) => void;
  onBackToSample: () => void;
}

export function ReaderPaywallCard({
  book,
  totalChapters,
  actualSampleCount,
  theme,
  onUnlockCheckout,
  onBackToSample,
}: ReaderPaywallCardProps) {
  return (
    <div
      className="my-6 rounded-2xl border p-6 text-center md:p-10"
      style={{
        borderColor: theme.border,
        backgroundColor: theme.surface,
      }}
    >
      <div
        className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border"
        style={{ borderColor: theme.border, color: theme.accent }}
      >
        <Lock className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="font-disp mt-4 text-3xl leading-snug" style={{ color: theme.ink }}>
        ادامهٔ کتاب در نسخهٔ کامل در دسترس است.
      </h3>
      <p className="mx-auto mt-2.5 max-w-md text-sm leading-7" style={{ color: theme.muted }}>
        {actualSampleCount === 1
          ? 'فصل اول به عنوان نمونه رایگان در اختیارت قرار گرفته است.'
          : actualSampleCount > 1
            ? `${toPersianDigits(actualSampleCount)} فصل اول به عنوان نمونه رایگان در اختیارت قرار گرفته‌اند.`
            : 'بخش نمونه رایگان در اختیارت قرار گرفته است.'}{' '}
        با تکمیل سفارش، تمام {toPersianDigits(totalChapters)} فصل «{book.titleFa}» همراه با تمرین‌های
        اجرایی و قابلیت یادداشت‌گذاری دائمی بلافاصله همین‌جا باز می‌شوند.
      </p>

      <div
        className="mx-auto mt-6 flex max-w-sm items-center justify-between rounded-xl border px-4 py-3 text-xs"
        style={{ borderColor: theme.border, backgroundColor: theme.bg }}
      >
        <span style={{ color: theme.muted }}>نسخهٔ کامل کتابخوان</span>
        <span className="tabular-fa text-base font-black" style={{ color: theme.ink }}>
          {formatToman(book.priceToman)} تومان
        </span>
      </div>

      <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <button
          type="button"
          onClick={() => onUnlockCheckout(book)}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-6 text-sm font-black transition-opacity hover:opacity-90 sm:w-auto"
          style={{ backgroundColor: theme.accent, color: theme.accentInk }}
        >
          <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>افزودن به سبد و باز کردن کتاب کامل</span>
        </button>
        <button
          type="button"
          onClick={onBackToSample}
          className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full border px-5 text-xs font-bold transition-opacity hover:opacity-80 sm:w-auto"
          style={{ borderColor: theme.border, color: theme.ink }}
        >
          بازگشت به فصل‌های نمونه
        </button>
      </div>
    </div>
  );
}
