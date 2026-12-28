import type { Product, Speaker } from './catalog';
import type { BookManuscript } from '../utils/reader';

export type StagedBookLoader = () => Promise<BookManuscript>;

export const IS_STAGING_REGISTRY_ACTIVE = false;
export const STAGED_SPEAKERS: Speaker[] = [];
export const STAGED_PRODUCTS: Product[] = [];
export const STAGING_BOOK_LOADERS: Record<string, StagedBookLoader> = {};
