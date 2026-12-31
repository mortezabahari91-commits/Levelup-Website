import { useEffect, useState } from 'react';
import { Search, ShoppingBag } from 'lucide-react';
import { toPersianDigits } from '../utils/catalog';

interface TopBarProps {
  cartCount: number;
  activeSection: string;
  inProgressCount: number;
  onOpenCart: () => void;
  onOpenLibrary: () => void;
  onOpenQuickSearch: () => void;
  onNavigate: (sectionId: string) => void;
}

export function TopBar({
  cartCount,
  activeSection,
  inProgressCount,
  onOpenCart,
  onOpenLibrary,
  onOpenQuickSearch,
  onNavigate,
}: TopBarProps) {
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    let rafId: number | null = null;
    const update = () => {
      rafId = null;
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      if (scrollable <= 0) {
        setScrollProgress(0);
        return;
      }
      setScrollProgress(Math.max(0, Math.min(1, window.scrollY / scrollable)));
    };
    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const navLinkClass = (sectionId: string) =>
    `relative inline-flex min-h-[40px] shrink-0 items-center whitespace-nowrap px-1 transition-colors ${
      activeSection === sectionId ? 'text-[#FFD400]' : 'text-[#9a9890] hover:text-[#ecebe6]'
    }`;

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-[rgba(236,235,230,0.1)] bg-[#080808]/88 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1360px] items-center justify-between gap-3 px-4 md:h-16 md:gap-6 md:px-10">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="#opening"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('opening');
          }}
          className="font-en inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap text-2xl tracking-[0.06em] text-[#ecebe6] transition-colors hover:text-[#FFD400] md:min-h-[40px]"
          aria-label="Level Up Farsi — خانه"
        >
          LEVEL UP
        </a>

        {/* Zone 2: Navigation Links with Active Section Indicator */}
        <nav
          aria-label="ناوبری اصلی"
          className="hidden items-center gap-6 text-sm font-medium lg:gap-7 md:flex"
        >
          {(['speakers', 'catalog'] as const).map((id) => (
            <a
              key={id}
              href={`#${id}`}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(id);
              }}
              aria-current={activeSection === id ? 'location' : undefined}
              className={navLinkClass(id)}
            >
              <span>{id === 'speakers' ? 'سخنرانان' : 'کاتالوگ'}</span>
              {activeSection === id && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#FFD400]"
                />
              )}
            </a>
          ))}
          <button
            type="button"
            onClick={onOpenLibrary}
            className="relative inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap px-1 text-[#9a9890] transition-colors hover:text-[#FFD400]"
          >
            <span>کتابخانه</span>
            {inProgressCount > 0 && (
              <span
                title={`${toPersianDigits(inProgressCount)} کتاب در حال مطالعه`}
                className="tabular-fa inline-flex min-w-[18px] items-center justify-center rounded-full bg-[#FFD400]/18 px-1.5 py-0.5 text-[10px] font-black text-[#FFD400]"
              >
                {toPersianDigits(inProgressCount)}
              </span>
            )}
          </button>
          {(['clips', 'closing'] as const).map((id) => (
            <a
              key={id}
              href={`#${id}`}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(id);
              }}
              aria-current={activeSection === id ? 'location' : undefined}
              className={navLinkClass(id)}
            >
              <span>{id === 'clips' ? 'کلیپ‌ها' : 'خبرنامه'}</span>
              {activeSection === id && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#FFD400]"
                />
              )}
            </a>
          ))}
        </nav>

        {/* Zone 3: Quick Search + Shopping Bag */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenQuickSearch}
            aria-label="جستجوی سریع در آثار و سخنرانان"
            className="btn-glass inline-flex h-10 min-w-[40px] items-center justify-center gap-2 px-2.5 text-xs font-medium text-[#b0aea6] lg:px-3.5"
          >
            <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden lg:inline">جستجو...</span>
            <kbd className="font-mono-ltr hidden rounded-[5px] border border-[rgba(236,235,230,0.18)] bg-black/30 px-1.5 py-0.5 text-[10px] text-[#b0aea6] lg:inline">
              /
            </kbd>
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            className="btn-glass-tint group inline-flex min-h-[42px] shrink-0 items-center gap-2 whitespace-nowrap px-3.5 py-1.5 text-sm font-bold md:min-h-[40px] md:px-4"
            aria-label={`باز کردن سبد خرید (${toPersianDigits(cartCount)} کالا)`}
          >
            <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">سبد خرید</span>
            {cartCount > 0 && (
              <span className="tabular-fa inline-flex min-w-[20px] items-center justify-center rounded-[6px] bg-[#FFD400] px-1.5 py-0.5 text-xs font-black text-[#080808] group-hover:bg-[#080808] group-hover:text-[#FFD400]">
                {toPersianDigits(cartCount)}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Hairline Page Scroll Progress Bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-transparent"
      >
        <div
          className="h-full w-full origin-right bg-[#FFD400]/80"
          style={{ transform: `scaleX(${scrollProgress})` }}
        />
      </div>
    </header>
  );
}
