import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { manuscript } from './manuscript';
import { product } from './product';
import { READABLE_BOOK_IDS, loadBookManuscript } from '../../../data/books';
import { PRODUCTS, SPEAKERS } from '../../../data/catalog';
import { paginateChapterBlocks, searchBookChapters } from '../../../utils/reader';

test('business-leadership manuscript satisfies publishing package contract and exact JSON parity', () => {
  const archiveJsonPath = 'archive/production-packages/aistudio/manuscript_d5778597.json';
  if (fs.existsSync(archiveJsonPath)) {
    const sourceJson = JSON.parse(fs.readFileSync(archiveJsonPath, 'utf8'));
    assert.deepEqual(manuscript, sourceJson);
  }

  assert.equal(manuscript.bookId, 'business-leadership');
  assert.equal(manuscript.totalSampleChapters, 22);
  assert.equal(manuscript.chapters.length, 22);
  assert.equal(manuscript.pdfUrl, undefined);

  const chapterIds = new Set<string>();
  const blockIds = new Set<string>();
  let totalBlocks = 0;

  manuscript.chapters.forEach((chapter, idx) => {
    assert.equal(chapter.index, idx);
    assert.equal(chapter.isSample, true);
    assert.ok(!chapterIds.has(chapter.id), `Duplicate chapter id: ${chapter.id}`);
    chapterIds.add(chapter.id);
    assert.ok(chapter.blocks.length > 0, `Chapter ${chapter.id} has no blocks`);

    for (const block of chapter.blocks) {
      totalBlocks += 1;
      assert.ok(!blockIds.has(block.id), `Duplicate block id: ${block.id}`);
      blockIds.add(block.id);
      assert.notEqual(block.type, 'image', 'No inline figures expected');
    }
  });

  assert.equal(totalBlocks, 316);
});

test('business-leadership product and manuscript are properly registered as free Brian Tracy book', async () => {
  assert.equal(product.id, 'business-leadership');
  assert.equal(product.speakerId, 'brian-tracy');
  assert.equal(product.priceToman, 0);
  assert.equal(product.format, 'book');
  assert.ok(SPEAKERS.some((s) => s.id === product.speakerId));

  assert.equal(await loadBookManuscript('business-leadership'), manuscript);
  assert.ok(READABLE_BOOK_IDS.has('business-leadership'));

  const matchingProducts = PRODUCTS.filter((p) => p.id === 'business-leadership');
  assert.equal(matchingProducts.length, 1);
  assert.equal(matchingProducts[0].titleFa, 'رهبری کسب و کار');
  assert.equal(matchingProducts[0].titleEn, 'Leadership');
});

test('business-leadership supports search and pagination across all 22 chapters', () => {
  const hits = searchBookChapters(manuscript.chapters, 'ABCDE', true);
  assert.ok(hits.length >= 1);
  assert.equal(hits[0].chapterId, 'bl-ch-11');

  const crisisHits = searchBookChapters(manuscript.chapters, 'مدیریت بحران', true);
  assert.ok(crisisHits.length >= 1);

  for (const chapter of manuscript.chapters) {
    const pages = paginateChapterBlocks(chapter.blocks, {
      viewportWidth: 1440,
      viewportHeight: 900,
      fontSizePx: 18,
      lineHeight: 1.85,
      measurePx: 680,
    });
    assert.ok(pages.length >= 1, `Chapter ${chapter.id} produced no pages`);
  }
});
