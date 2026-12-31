import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  BOOK_SAMPLE_COUNTS,
  IS_STAGING_BOOKS_ENABLED,
  PUBLISHED_BOOK_IDS,
  READABLE_BOOK_IDS,
  STAGED_BOOK_IDS,
  clearBookManuscriptCache,
  getBookSampleCount,
  getCachedBookManuscript,
  isStagedBook,
  loadBookManuscript,
} from './books';
import { PRODUCTS, PUBLISHED_PRODUCTS } from './catalog';

const EXPECTED_PUBLISHED_BOOK_IDS = [
  'financial-independence',
  'tracy-12-step-goal-setting',
  'business-leadership',
  'eat-that-frog',
  'goggins-book-1',
  'jocko-book-1',
  'bruce-book-1',
  'originals-book-1',
  '48-laws-of-power',
];

test('static READABLE_BOOK_IDS preserves all 9 published books synchronously on boot', () => {
  assert.equal(PUBLISHED_BOOK_IDS.size, 9);
  for (const id of EXPECTED_PUBLISHED_BOOK_IDS) {
    assert.ok(PUBLISHED_BOOK_IDS.has(id), `Missing published book id: ${id}`);
    assert.ok(READABLE_BOOK_IDS.has(id), `Missing readable book id: ${id}`);
  }
  assert.equal(PUBLISHED_PRODUCTS.length, 16);
});

test('all 9 published manuscripts load on demand, cache in memory, deduplicate concurrent loads, and match static sample counts', async () => {
  clearBookManuscriptCache();

  for (const id of EXPECTED_PUBLISHED_BOOK_IDS) {
    assert.equal(getCachedBookManuscript(id), undefined);
    const staticSampleCount = BOOK_SAMPLE_COUNTS[id];
    assert.ok(typeof staticSampleCount === 'number' && staticSampleCount > 0, `Missing static sample count for ${id}`);

    const [first, second] = await Promise.all([
      loadBookManuscript(id),
      loadBookManuscript(id),
    ]);
    assert.equal(first, second, `Concurrent loads for ${id} should resolve to identical reference`);
    assert.equal(first.bookId, id);
    assert.ok(first.chapters.length > 0, `Book ${id} should have chapters`);
    assert.equal(getCachedBookManuscript(id), first);

    const actualSampleCount = first.chapters.filter((ch) => ch.isSample).length;
    assert.equal(
      staticSampleCount,
      actualSampleCount,
      `Static BOOK_SAMPLE_COUNTS[${id}] (${staticSampleCount}) must match real manuscript sample count (${actualSampleCount})`
    );
    assert.equal(getBookSampleCount(id), actualSampleCount);

    const third = await loadBookManuscript(id);
    assert.equal(third, first, `Cached load for ${id} should return memoized manuscript`);
  }
});

test('unknown or unauthorized book IDs reject cleanly and do not pollute cache', async () => {
  clearBookManuscriptCache();
  await assert.rejects(() => loadBookManuscript('nonexistent-book-id'));
  assert.equal(getCachedBookManuscript('nonexistent-book-id'), undefined);
});

test('staging isolation hides staged books by default and exposes them with rewritten URLs only when enabled', async () => {
  clearBookManuscriptCache();

  if (!IS_STAGING_BOOKS_ENABLED) {
    assert.equal(STAGED_BOOK_IDS.size, 0);
    assert.equal(READABLE_BOOK_IDS.has('creativity-and-problem-solving'), false);
    assert.equal(isStagedBook('creativity-and-problem-solving'), false);
    assert.equal(
      PRODUCTS.some((p) => p.id === 'creativity-and-problem-solving'),
      false,
      'Staged product must not appear in public PRODUCTS catalog'
    );
    await assert.rejects(() => loadBookManuscript('creativity-and-problem-solving'));
  } else {
    assert.ok(STAGED_BOOK_IDS.has('creativity-and-problem-solving'));
    assert.ok(READABLE_BOOK_IDS.has('creativity-and-problem-solving'));
    assert.equal(isStagedBook('creativity-and-problem-solving'), true);
    assert.ok(PRODUCTS.some((p) => p.id === 'creativity-and-problem-solving'));

    const stagedManuscript = await loadBookManuscript('creativity-and-problem-solving');
    assert.equal(stagedManuscript.bookId, 'creativity-and-problem-solving');
    assert.equal(
      stagedManuscript.pdfUrl,
      '/__staging/books/creativity-and-problem-solving/pdf/creativity-and-problem-solving.pdf'
    );
  }
});

test('staged PDFs and internal production artifacts are kept outside public/', () => {
  assert.equal(
    fs.existsSync('public/assets/books/creativity-and-problem-solving/pdf/creativity-and-problem-solving.pdf'),
    false,
    'Staged PDF must not reside under public/'
  );
  assert.ok(
    fs.existsSync('staging/books/creativity-and-problem-solving/pdf/creativity-and-problem-solving.pdf'),
    'Staged PDF must exist in non-public staging/books/'
  );

  const publicAistudioFiles = fs.readdirSync('public/assets/aistudio');
  assert.equal(
    publicAistudioFiles.length,
    7,
    `Expected 7 active speaker WebP portraits/logo in public/assets/aistudio, found ${publicAistudioFiles.length}`
  );
  for (const file of publicAistudioFiles) {
    assert.ok(file.endsWith('.webp'), `Non-WebP file found in public/assets/aistudio: ${file}`);
  }
});
