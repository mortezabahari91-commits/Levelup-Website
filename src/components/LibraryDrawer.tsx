import { useRef } from 'react';
import { BookOpen, Bookmark, CheckCircle2, Highlighter, Lock, X } from 'lucide-react';
import type { Product, Speaker } from '../data/catalog';
import { READABLE_BOOK_IDS, getBookSampleCount } from '../data/books';
import { toPersianDigits } from '../utils/catalog';
import type { BookProgressRecord, ReaderAnnotationsStore } from '../utils/reader';
import { useDialogFocusTrap } from '../hooks/useDialogFocusTrap';

interface LibraryDrawerProps {
  open: boolean;
  products: Product[];
  speakers: Speaker[];
  unlockedBookIds: Set<string>;
  progressMap: Record<string, BookProgressRecord>;
  annotations: ReaderAnnotationsStore;
  onOpenReader: (book: Product) => void;
  onClose: () => void;
}

export function LibraryDrawer({
  open,
  products,
  speakers,
  unlockedBookIds,
  progressMap,
  annotations,
  onOpenReader,
  onClose,
}: LibraryDrawerProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useDialogFocusTrap(open, panelRef, closeBtnRef);

  if (!open) return null;

  const speakerMap = new Map(speakers.map((s) => [s.id, s]));
  const readableBooks = products.filter((p) => p.format === 'book' && READABLE_BOOK_IDS.has(p.id));
  const unlockedBooks = readableBooks.filter((b) => unlockedBookIds.has(b.id));
  const sampleBooks = readableBooks.filter((b) => !unlockedBookIds.has(b.id));

  const renderBookRow = (book: Product, isUnlocked: boolean) => {
    const speaker = speakerMap.get(book.speakerId);
    const prog = progressMap[book.id];
    const bookmarkCount = annotations.bookmarks.filter((b) => b.bookId === book.id).length;
    const highlightCount = annotations.highlights.filter((h) => h.bookId === book.id).length;

    const sampleCount = getBookSampleCount(book.id);
    const sampleBadgeLabel =
      sampleCount && sampleCount > 0
        ? `${toPersianDigits(sampleCount)} فصل نمونه رایگان`
        : 'نمونه رایگان';

    return (
      <div
        key={book.id}
        className="rounded-xl border border-[rgba(236,235,230,0.12)] bg-[#141412] p-4 transition-colors hover:border-[rgba(255,212,0,0.4)]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[#9a9890]">
              {speaker?.nameFa ?? 'لول‌آپ فارسی'} ·{' '}
              <span className={isUnlocked ? 'text-[#FFD400]' : 'text-[#9a9890]'}>
                {isUnlocked ? 'نسخهٔ کامل باز است' : sampleBadgeLabel}
              </span>
              {book.publicationStatus === 'staging' && (
                <>
                  {' '}
                  · <span className="text-amber-400">پیش‌نمایش داخلی</span>
                </>
              )}
            </p>
            <h4 className="mt-0.5 truncate text-sm font-black text-[#ecebe6]">{book.titleFa}</h4>
          </div>
          {isUnlocked ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#FFD400]" aria-hidden="true" />
          ) : (
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#9a9890]" aria-hidden="true" />
          )}
        </div>

        {/* Reading Progress Bar if started */}
        {prog && (
          <div className="mt-3 space-y-1">
            <div className="tabular-fa flex items-center justify-between text-[11px] text-[#9a9890]">
              <span>پیشرفت مطالعه</span>
              <span className="font-bold text-[#ecebe6]">{toPersianDigits(prog.percentComplete)}٪</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[rgba(236,235,230,0.1)]">
              <div
                className="h-full rounded-full bg-[#FFD400]"
                style={{ width: `${prog.percentComplete}%` }}
              />
            </div>
          </div>
        )}

        {/* Unboxed study stats + Launch CTA */}
        <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[rgba(236,235,230,0.08)] pt-3">
          <div className="tabular-fa flex items-center gap-3 text-[11px] text-[#9a9890]">
            <span className="inline-flex items-center gap-1">
              <Bookmark className="h-3 w-3" aria-hidden="true" />
              {toPersianDigits(bookmarkCount)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Highlighter className="h-3 w-3" aria-hidden="true" />
              {toPersianDigits(highlightCount)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenReader(book);
            }}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-xs font-black transition-colors ${
              isUnlocked
                ? 'bg-[#FFD400] text-[#080808] hover:bg-[#ffe040]'
                : 'border border-[rgba(236,235,230,0.22)] text-[#ecebe6] hover:border-[#FFD400] hover:text-[#FFD400]'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {prog
                ? 'ادامهٔ مطالعه'
                : isUnlocked
                  ? 'شروع مطالعه'
                  : 'مطالعه نمونه'}
            </span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="library-drawer-title"
      className="fixed inset-0 z-50 flex justify-end"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
      />

      <div
        ref={panelRef}
        tabIndex={-1}
        className="relative z-10 flex h-full w-full max-w-md flex-col border-r border-[rgba(236,235,230,0.14)] bg-[#0e0e0d] shadow-2xl focus:outline-none"
      >
        <div className="flex items-center justify-between border-b border-[rgba(236,235,230,0.1)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-[#FFD400]" aria-hidden="true" />
            <div>
              <h2 id="library-drawer-title" className="text-base font-black text-[#ecebe6]">
                کتابخانه و کتابخوان آنلاین
              </h2>
              <p className="text-[11px] text-[#9a9890]">
                تنظیمات، پیشرفت و یادداشت‌ها در مرورگرت ذخیره می‌شوند
              </p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="بستن کتابخانه"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[rgba(236,235,230,0.16)] text-[#9a9890] transition-colors hover:border-[#FFD400] hover:text-[#ecebe6]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {/* Purchased / Unlocked Books */}
          {unlockedBooks.length > 0 && (
            <section className="space-y-3">
              <p className="tabular-fa text-xs font-bold text-[#FFD400]">
                کتاب‌های خریداری‌شده ({toPersianDigits(unlockedBooks.length)})
              </p>
              <div className="space-y-3">
                {unlockedBooks.map((book) => renderBookRow(book, true))}
              </div>
            </section>
          )}

          {/* Free Sample Books */}
          <section className="space-y-3">
            <p className="tabular-fa text-xs font-bold text-[#9a9890]">
              {unlockedBooks.length > 0
                ? `سایر کتاب‌ها (نمونه رایگان · ${toPersianDigits(sampleBooks.length)})`
                : `کتاب‌های آمادهٔ مطالعه نمونه رایگان (${toPersianDigits(sampleBooks.length)})`}
            </p>
            <div className="space-y-3">
              {sampleBooks.map((book) => renderBookRow(book, false))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
