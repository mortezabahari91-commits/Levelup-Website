import test from 'node:test';
import assert from 'node:assert/strict';
import { manuscript } from './manuscript';
import { product } from './product';
import { READABLE_BOOK_IDS, loadBookManuscript } from '../../../data/books';
import { PRODUCTS, SPEAKERS, getProductById } from '../../../data/catalog';
import { paginateChapterBlocks, searchBookChapters } from '../../../utils/reader';

test('financial-independence manuscript satisfies publishing package contract', () => {
  assert.equal(manuscript.bookId, 'financial-independence');
  assert.equal(manuscript.totalSampleChapters, 1);
  assert.equal(manuscript.pdfUrl, undefined);
  assert.equal(manuscript.chapters.length, 7);

  const chapterIds = new Set<string>();
  const blockIds = new Set<string>();
  let totalBlocks = 0;

  manuscript.chapters.forEach((chapter, idx) => {
    assert.equal(chapter.index, idx + 1);
    assert.equal(chapter.isSample, idx === 0);
    assert.ok(!chapterIds.has(chapter.id), `Duplicate chapter id: ${chapter.id}`);
    chapterIds.add(chapter.id);

    for (const block of chapter.blocks) {
      totalBlocks += 1;
      assert.ok(!blockIds.has(block.id), `Duplicate block id: ${block.id}`);
      blockIds.add(block.id);
      assert.notEqual(block.type, 'image', 'Unattributed clipart images must remain excluded');
      assert.equal(block.imageUrl, undefined);
      assert.doesNotMatch(block.textFa, /RazeJazb|www\.|\|\s*Page/i);
    }
  });

  assert.equal(totalBlocks, 66);
});

test('financial-independence product and manuscript are properly registered without legacy duplicate', async () => {
  assert.equal(product.id, 'financial-independence');
  assert.equal(product.priceToman, 0);
  assert.notEqual(product.speakerId, 'pending-speaker-id');
  assert.ok(
    SPEAKERS.some((s) => s.id === product.speakerId),
    `speakerId "${product.speakerId}" must exist in SPEAKERS`
  );

  assert.equal(getProductById('financial-independence')?.titleFa, 'رسیدن به استقلال مالی');
  assert.equal(getProductById('tracy-financial-independence'), undefined);
  assert.equal(
    PRODUCTS.filter((p) => p.titleFa === 'رسیدن به استقلال مالی').length,
    1,
    'Should not have duplicate catalog entries for رسیدن به استقلال مالی'
  );

  assert.ok(READABLE_BOOK_IDS.has('financial-independence'));
  assert.equal(READABLE_BOOK_IDS.has('tracy-financial-independence'), false);
  assert.equal(await loadBookManuscript('financial-independence'), manuscript);
  await assert.rejects(() => loadBookManuscript('tracy-financial-independence'));
});

test('financial-independence manuscript supports search and pagination across all 7 chapters', () => {
  const hits = searchBookChapters(manuscript.chapters, 'شیشه مربا', true);
  assert.ok(hits.length >= 1);
  assert.equal(hits[0].chapterId, 'fi-ch-04');

  const canaryHits = searchBookChapters(manuscript.chapters, 'cheap', true);
  assert.ok(canaryHits.length >= 1);
  assert.equal(canaryHits[0].chapterId, 'fi-ch-06');

  for (const chapter of manuscript.chapters) {
    const pages = paginateChapterBlocks(chapter.blocks, {
      viewportWidth: 1440,
      viewportHeight: 900,
      fontSizePx: 18,
      lineHeight: 1.85,
      measurePx: 680,
    });
    assert.ok(pages.length >= 1, `Chapter ${chapter.id} should paginate into >= 1 page`);
  }
});
