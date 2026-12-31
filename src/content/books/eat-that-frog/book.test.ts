import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { manuscript } from './manuscript';
import { product } from './product';
import { READABLE_BOOK_IDS, loadBookManuscript } from '../../../data/books';
import { CLIPS, PRODUCTS, SPEAKERS } from '../../../data/catalog';
import { paginateChapterBlocks, searchBookChapters } from '../../../utils/reader';

test('eat-that-frog manuscript satisfies publishing package contract and exact JSON parity', () => {
  const archiveJsonPath = 'archive/production-packages/aistudio/manuscript_9219a14b.json';
  if (fs.existsSync(archiveJsonPath)) {
    const sourceJson = JSON.parse(fs.readFileSync(archiveJsonPath, 'utf8'));
    assert.deepEqual(manuscript, sourceJson);
  }

  assert.equal(manuscript.bookId, 'eat-that-frog');
  assert.equal(manuscript.totalSampleChapters, 24);
  assert.equal(manuscript.chapters.length, 24);
  assert.equal(manuscript.pdfUrl, '/assets/books/eat-that-frog/pdf/eat-that-frog.pdf');

  const pdfDiskPath = `public${manuscript.pdfUrl}`;
  assert.ok(fs.existsSync(pdfDiskPath), `Expected verified PDF at ${pdfDiskPath}`);
  const pdfHeader = fs.readFileSync(pdfDiskPath).subarray(0, 5).toString('ascii');
  assert.equal(pdfHeader, '%PDF-');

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

  assert.equal(totalBlocks, 170);
});

test('eat-that-frog product and manuscript replace legacy placeholder under Brian Tracy as free book', async () => {
  assert.equal(product.id, 'eat-that-frog');
  assert.equal(product.speakerId, 'brian-tracy');
  assert.equal(product.priceToman, 0);
  assert.equal(product.format, 'book');
  assert.ok(SPEAKERS.some((s) => s.id === product.speakerId));

  assert.equal(await loadBookManuscript('eat-that-frog'), manuscript);
  assert.ok(READABLE_BOOK_IDS.has('eat-that-frog'));
  await assert.rejects(() => loadBookManuscript('tracy-book-1'));

  const matchingProducts = PRODUCTS.filter((p) => p.id === 'eat-that-frog');
  assert.equal(matchingProducts.length, 1);
  assert.equal(matchingProducts[0].titleFa, 'قورباغه‌ات را قورت بده!');
  assert.equal(matchingProducts[0].titleEn, 'Eat That Frog!');

  assert.equal(
    PRODUCTS.some((p) => p.id === 'tracy-book-1'),
    false,
    'Legacy paid placeholder tracy-book-1 should be replaced, not duplicated'
  );

  const tracyClip = CLIPS.find((c) => c.id === 'clip-tracy-1');
  assert.equal(tracyClip?.relatedProductId, 'eat-that-frog');
});

test('eat-that-frog supports Persian/Latin search and pagination across all 24 chapters', () => {
  const abcdeHits = searchBookChapters(manuscript.chapters, 'ABCDE', true);
  assert.ok(abcdeHits.length >= 1);
  assert.equal(abcdeHits[0].chapterId, 'etf-ch-06');

  const paretoHits = searchBookChapters(manuscript.chapters, '۸۰/۲۰', true);
  assert.ok(paretoHits.length >= 1);

  const salamiHits = searchBookChapters(manuscript.chapters, 'برش سالامی', true);
  assert.ok(salamiHits.length >= 1);
  assert.equal(salamiHits[0].chapterId, 'etf-ch-19');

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
