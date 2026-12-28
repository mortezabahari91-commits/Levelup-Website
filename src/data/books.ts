import type { BookManuscript } from '../utils/reader';
import { IS_STAGING_REGISTRY_ACTIVE, STAGING_BOOK_LOADERS } from './stagingRegistry';

export type BookManuscriptLoader = () => Promise<BookManuscript>;

export const IS_STAGING_BOOKS_ENABLED: boolean = IS_STAGING_REGISTRY_ACTIVE;

/**
 * Published book manuscript loaders.
 * Each book is dynamically imported on demand so Vite emits a dedicated lazy chunk
 * per title and keeps the initial homepage JavaScript bundle completely manuscript-free.
 */
const PUBLISHED_BOOK_LOADERS: Record<string, BookManuscriptLoader> = {
  'financial-independence': () =>
    import('../content/books/financial-independence/manuscript').then((m) => m.manuscript),
  'tracy-12-step-goal-setting': () =>
    import('../content/books/tracy-12-step-goal-setting/manuscript').then((m) => m.manuscript),
  'business-leadership': () =>
    import('../content/books/business-leadership/manuscript').then((m) => m.manuscript),
  'eat-that-frog': () =>
    import('../content/books/eat-that-frog/manuscript').then((m) => m.manuscript),
  'goggins-book-1': () =>
    import('../content/books/goggins-book-1/manuscript').then((m) => m.manuscript),
  'jocko-book-1': () =>
    import('../content/books/jocko-book-1/manuscript').then((m) => m.manuscript),
  'bruce-book-1': () =>
    import('../content/books/bruce-book-1/manuscript').then((m) => m.manuscript),
  'originals-book-1': () =>
    import('../content/books/originals-book-1/manuscript').then((m) => m.manuscript),
  '48-laws-of-power': () =>
    import('../content/books/48-laws-of-power/manuscript').then((m) => m.manuscript),
};

const ACTIVE_BOOK_LOADERS: Record<string, BookManuscriptLoader> = {
  ...PUBLISHED_BOOK_LOADERS,
  ...STAGING_BOOK_LOADERS,
};

export const PUBLISHED_BOOK_IDS: ReadonlySet<string> = new Set(Object.keys(PUBLISHED_BOOK_LOADERS));

export const STAGED_BOOK_IDS: ReadonlySet<string> = new Set(Object.keys(STAGING_BOOK_LOADERS));

/**
 * Lightweight static index of readable book IDs available immediately on boot
 * without importing any manuscript payload (preserves localStorage sanitization).
 */
export const READABLE_BOOK_IDS: Set<string> = new Set(Object.keys(ACTIVE_BOOK_LOADERS));

/**
 * Lightweight static index of sample chapter counts per published book so drawers
 * and catalog UI never need to import full manuscripts or hardcode "2 sample chapters".
 */
export const BOOK_SAMPLE_COUNTS: Readonly<Record<string, number>> = {
  'financial-independence': 1,
  'tracy-12-step-goal-setting': 13,
  'business-leadership': 22,
  'eat-that-frog': 24,
  'goggins-book-1': 2,
  'jocko-book-1': 2,
  'bruce-book-1': 2,
  'originals-book-1': 2,
  '48-laws-of-power': 53,
};

export function getBookSampleCount(bookId: string): number | undefined {
  const cached = manuscriptCache.get(bookId);
  if (cached) {
    return cached.chapters.filter((ch) => ch.isSample).length;
  }
  return BOOK_SAMPLE_COUNTS[bookId];
}

const manuscriptCache = new Map<string, BookManuscript>();
const inflightLoads = new Map<string, Promise<BookManuscript>>();

export function isStagedBook(bookId: string): boolean {
  return STAGED_BOOK_IDS.has(bookId);
}

export function getCachedBookManuscript(bookId: string): BookManuscript | undefined {
  return manuscriptCache.get(bookId);
}

export function loadBookManuscript(bookId: string): Promise<BookManuscript> {
  const cached = manuscriptCache.get(bookId);
  if (cached) {
    return Promise.resolve(cached);
  }

  const pending = inflightLoads.get(bookId);
  if (pending) {
    return pending;
  }

  const loader = ACTIVE_BOOK_LOADERS[bookId];
  if (!loader) {
    return Promise.reject(new Error(`Book manuscript "${bookId}" is not available.`));
  }

  const promise = loader()
    .then((manuscript) => {
      manuscriptCache.set(bookId, manuscript);
      inflightLoads.delete(bookId);
      return manuscript;
    })
    .catch((err) => {
      inflightLoads.delete(bookId);
      throw err;
    });

  inflightLoads.set(bookId, promise);
  return promise;
}

export function clearBookManuscriptCache(): void {
  manuscriptCache.clear();
  inflightLoads.clear();
}
