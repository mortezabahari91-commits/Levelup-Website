import type { Product, Speaker } from './catalog';
import type { BookManuscript } from '../utils/reader';
import { product as creativityAndProblemSolvingProduct } from '../content/books/creativity-and-problem-solving/product';
import { product as richestManInBabylonProduct } from '../content/books/richest-man-in-babylon/product';

export type StagedBookLoader = () => Promise<BookManuscript>;

const PUBLIC_BOOK_ASSET_PREFIX = '/assets/books/';
const STAGING_BOOK_ASSET_PREFIX = '/__staging/books/';

function rewriteStagedUrl(url?: string): string | undefined {
  if (!url || !url.startsWith(PUBLIC_BOOK_ASSET_PREFIX)) return url;
  return `${STAGING_BOOK_ASSET_PREFIX}${url.slice(PUBLIC_BOOK_ASSET_PREFIX.length)}`;
}

function rewriteStagedProduct(product: Product): Product {
  const nextCoverUrl = rewriteStagedUrl(product.coverImageUrl);
  const nextCoverTheme = product.coverTheme
    ? {
        ...product.coverTheme,
        backImageUrl: rewriteStagedUrl(product.coverTheme.backImageUrl),
      }
    : undefined;

  return {
    ...product,
    coverImageUrl: nextCoverUrl,
    ...(nextCoverTheme ? { coverTheme: nextCoverTheme } : {}),
  };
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

export const STAGED_SPEAKERS: Speaker[] = IS_STAGING_REGISTRY_ACTIVE
  ? [
      {
        id: 'george-samuel-clason',
        slug: 'george-samuel-clason',
        nameFa: 'جورج سمیوئل کلاسون',
        nameEn: 'GEORGE S. CLASON',
        roleFa: 'نویسنده و ناشر آثار آموزش مالی',
        taglineFa: 'قوانین ماندگار پس‌انداز و ساخت ثروت',
        quoteFa: '«بخشی از درآمدتان مال خودتان است، برای پس انداز.»',
        bioFa: 'نویسندهٔ آمریکایی (زادهٔ ۱۸۷۴) و بنیان‌گذار انتشارات نقشهٔ کلرادو؛ در سال ۱۹۲۶ مجموعه مقالاتی دربارهٔ عقل معاش و موفقیت مالی در قالب داستان‌های بابل باستان منتشر کرد که با عنوان «ثروتمندترین مرد بابل» شهرت جهانی یافت.',
        portraitUrl:
          rewriteStagedUrl('/assets/books/richest-man-in-babylon/george-samuel-clason.jpg') ?? null,
        isOriginal: false,
        portraitCropClass: 'object-cover object-[center_18%] grayscale contrast-115',
        yearsOrTag: 'سواد مالی کلاسیک',
        instagramPostViews: 'پیش‌نمایش',
      },
    ]
  : [];

export const STAGED_PRODUCTS: Product[] = IS_STAGING_REGISTRY_ACTIVE
  ? [
      rewriteStagedProduct(creativityAndProblemSolvingProduct),
      rewriteStagedProduct(richestManInBabylonProduct),
    ]
  : [];

export const STAGING_BOOK_LOADERS: Record<string, StagedBookLoader> = IS_STAGING_REGISTRY_ACTIVE
  ? {
      'creativity-and-problem-solving': () =>
        import('../content/books/creativity-and-problem-solving/manuscript').then((m) =>
          rewriteStagedAssetUrls(m.manuscript)
        ),
      'richest-man-in-babylon': () =>
        import('../content/books/richest-man-in-babylon/manuscript').then((m) =>
          rewriteStagedAssetUrls(m.manuscript)
        ),
    }
  : {};
