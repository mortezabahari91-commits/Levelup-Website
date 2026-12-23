import { existsSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { BOOK_MANUSCRIPTS } from '../src/data/books.ts';
import { PRODUCTS } from '../src/data/catalog.ts';

const BOOK_ID = 'tracy-financial-independence';
const EXPECTED_CHAPTERS = 8; // one introduction + seven main chapters
const EXPECTED_MAIN_CHAPTERS = 7;
const errors: string[] = [];
const warnings: string[] = [];

function fail(message: string) { errors.push(message); }

function localAssetExists(publicPath: string): boolean {
  if (!publicPath.startsWith('/assets/')) return false;
  const publicRoot = resolve(process.cwd(), 'public');
  const absolutePath = resolve(publicRoot, '.' + publicPath);
  return absolutePath.startsWith(publicRoot + sep) && existsSync(absolutePath);
}

const manuscript = BOOK_MANUSCRIPTS[BOOK_ID];
const product = PRODUCTS.find((item) => item.id === BOOK_ID);

if (!manuscript) {
  fail('Missing manuscript: ' + BOOK_ID);
} else {
  if (manuscript.bookId !== BOOK_ID) fail('bookId must be ' + BOOK_ID + '.');
  if (!product) fail('Missing matching catalog product: ' + BOOK_ID);
  if (product && product.format !== 'book') fail('Catalog product must have format book.');
  if (product && product.priceToman !== 0) fail('This release is expected to remain free (priceToman must be 0).');
  if (manuscript.chapters.length !== EXPECTED_CHAPTERS) {
    fail('Expected ' + EXPECTED_CHAPTERS + ' reader entries (introduction + ' + EXPECTED_MAIN_CHAPTERS + ' chapters); found ' + manuscript.chapters.length + '.');
  }

  const chapterIds = new Set<string>();
  const blockIds = new Set<string>();
  let sampleCount = 0;

  manuscript.chapters.forEach((chapter, chapterPosition) => {
    const location = 'chapter[' + chapterPosition + ']';
    if (!chapter.id.trim()) fail(location + ': missing id.');
    if (chapterIds.has(chapter.id)) fail(location + ': duplicate chapter id ' + chapter.id + '.');
    chapterIds.add(chapter.id);
    if (chapter.index !== chapterPosition) fail(location + ' (' + chapter.id + '): expected index ' + chapterPosition + ', found ' + chapter.index + '.');
    if (!chapter.titleFa?.trim()) fail(location + ': missing Persian title.');
    if (!chapter.subtitleFa?.trim()) fail(location + ': missing Persian subtitle.');
    if (!Number.isInteger(chapter.readingMinutes) || chapter.readingMinutes <= 0) fail(location + ': readingMinutes must be a positive integer.');
    if (chapter.isSample) sampleCount += 1;
    if (!Array.isArray(chapter.blocks) || chapter.blocks.length === 0) {
      fail(location + ': chapter must contain at least one content block.');
      return;
    }

    chapter.blocks.forEach((block, blockPosition) => {
      const blockLocation = location + '.blocks[' + blockPosition + ']';
      const allowedTypes = ['heading', 'paragraph', 'quote', 'exercise', 'image', 'summary', 'bullets'];
      if (!block.id?.trim()) fail(blockLocation + ': missing block id.');
      if (blockIds.has(block.id)) fail(blockLocation + ': duplicate block id ' + block.id + '.');
      blockIds.add(block.id);
      if (!allowedTypes.includes(block.type)) fail(blockLocation + ': unsupported type ' + String(block.type) + '.');
      if (typeof block.textFa !== 'string' || !block.textFa.trim()) fail(blockLocation + ' (' + block.id + '): textFa is required.');
      if ((block.type === 'summary' || block.type === 'bullets') && (!Array.isArray(block.itemsFa) || block.itemsFa.length === 0 || block.itemsFa.some((item) => !item.trim()))) {
        fail(blockLocation + ' (' + block.id + '): ' + block.type + ' blocks require non-empty itemsFa.');
      }
      if (block.type === 'image') {
        if (!block.imageUrl) fail(blockLocation + ' (' + block.id + '): imageUrl is required.');
        else if (!localAssetExists(block.imageUrl)) fail(blockLocation + ' (' + block.id + '): image asset missing or path not allowed: ' + block.imageUrl);
        if (!block.captionFa?.trim()) fail(blockLocation + ' (' + block.id + '): captionFa is required.');
      }
    });
  });

  if (sampleCount !== manuscript.totalSampleChapters) fail('totalSampleChapters is ' + manuscript.totalSampleChapters + ', but ' + sampleCount + ' chapters are marked as samples.');
  if (sampleCount !== EXPECTED_CHAPTERS) warnings.push('Current release expects all ' + EXPECTED_CHAPTERS + ' reader entries to remain sample/readable; found ' + sampleCount + '.');
  if (manuscript.pdfUrl && !localAssetExists(manuscript.pdfUrl)) fail('PDF asset missing or path not allowed: ' + manuscript.pdfUrl);
}

for (const warning of warnings) console.warn('[Tracy book] WARNING: ' + warning);
if (errors.length > 0) {
  console.error('\n[Tracy book] Validation failed with ' + errors.length + ' error(s):');
  for (const error of errors) console.error('  - ' + error);
  process.exitCode = 1;
} else {
  console.log('[Tracy book] Validation passed: ' + EXPECTED_MAIN_CHAPTERS + ' main chapters + introduction; assets and catalog checked.');
}