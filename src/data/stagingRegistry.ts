import type { Product, Speaker } from './catalog';
import type { BookManuscript } from '../utils/reader';
import { product as creativityAndProblemSolvingProduct } from '../content/books/creativity-and-problem-solving/product';

export type StagedBookLoader = () => Promise<BookManuscript>;

const PUBLIC_BOOK_ASSET_PREFIX = '/assets/books/';
const STAGING_BOOK_ASSET_PREFIX = '/__staging/books/';

function rewriteStagedUrl(url?: string): string | undefined {
  if (!url || !url.startsWith(PUBLIC_BOOK_ASSET_PREFIX)) return url;
  return `${STAGING_BOOK_ASSET_PREFIX}${url.slice(PUBLIC_BOOK_ASSET_PREFIX.length)}`;
}

function rewriteStagedAssetUrls(manuscript: BookManuscript): BookManuscript {
  const nextPdfUrl = rewriteStagedUrl(manuscript.pdfUrl);
  let chaptersChanged = false;

  const nextChapters = manuscript.chapters.map((chapter) => {
    let blocksChanged = false;
    const nextBlocks = chapter.blocks.map((block) => {
      if (!block.imageUrl || !block.imageUrl.startsWith(PUBLIC_BOOK_ASSET_PREFIX)) {
        return block;
      }
      blocksChanged = true;
      return {
        ...block,
        imageUrl: rewriteStagedUrl(block.imageUrl),
      };
    });
    if (!blocksChanged) return chapter;
    chaptersChanged = true;
    return { ...chapter, blocks: nextBlocks };
  });

  if (nextPdfUrl === manuscript.pdfUrl && !chaptersChanged) {
    return manuscript;
  }

  return {
    ...manuscript,
    pdfUrl: nextPdfUrl,
    chapters: chaptersChanged ? nextChapters : manuscript.chapters,
  };
}

/**
 * In Vite production builds, this file is aliased to `stagingRegistry.empty.ts`
 * so zero staged metadata or manuscript chunks are ever parsed or emitted into dist/.
 * In Vite dev/preview with VITE_ENABLE_STAGING_BOOKS=true, or Node tests with that env var,
 * staged entries are active and their asset URLs are rewritten to `/__staging/books/`.
 */
export const IS_STAGING_REGISTRY_ACTIVE: boolean =
  typeof __LEVELUP_STAGING_BOOKS__ !== 'undefined'
    ? Boolean(__LEVELUP_STAGING_BOOKS__)
    : (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
        ?.VITE_ENABLE_STAGING_BOOKS === 'true';

export const STAGED_SPEAKERS: Speaker[] = [];

export const STAGED_PRODUCTS: Product[] = IS_STAGING_REGISTRY_ACTIVE
  ? [
      {
        ...creativityAndProblemSolvingProduct,
        coverImageUrl: rewriteStagedUrl(creativityAndProblemSolvingProduct.coverImageUrl),
      },
    ]
  : [];

export const STAGING_BOOK_LOADERS: Record<string, StagedBookLoader> = IS_STAGING_REGISTRY_ACTIVE
  ? {
      'creativity-and-problem-solving': () =>
        import('../content/books/creativity-and-problem-solving/manuscript').then((m) =>
          rewriteStagedAssetUrls(m.manuscript)
        ),
    }
  : {};
