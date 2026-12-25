import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { manuscript } from './manuscript';
import { product } from './product';
import { BOOK_MANUSCRIPTS, READABLE_BOOK_IDS, getBookManuscript } from '../../../data/books';
import { PRODUCTS, SPEAKERS, getProductById } from '../../../data/catalog';
import { paginateChapterBlocks, searchBookChapters } from '../../../utils/reader';

test('tracy-12-step-goal-setting manuscript satisfies publishing package contract', () => {
  assert.equal(manuscript.bookId, 'tracy-12-step-goal-setting');
  assert.equal(manuscript.totalSampleChapters, 13);
  assert.equal(
    manuscript.pdfUrl,
    '/assets/books/tracy-12-step-goal-setting/pdf/tracy-12-step-goal-setting.pdf'
  );
  assert.equal(manuscript.chapters.length, 13);

  const chapterIds = new Set<string>();
  const blockIds = new Set<string>();
  let totalBlocks = 0;

  manuscript.chapters.forEach((chapter, idx) => {
    assert.equal(chapter.index, idx);
    assert.equal(chapter.isSample, true);
    assert.ok(!chapterIds.has(chapter.id), `Duplicate chapter id: ${chapter.id}`);
    chapterIds.add(chapter.id);

    for (const block of chapter.blocks) {
      totalBlocks += 1;
      assert.ok(!blockIds.has(block.id), `Duplicate block id: ${block.id}`);
      blockIds.add(block.id);
      assert.notEqual(block.type, 'image');
      assert.doesNotMatch(block.textFa, /royalmind|telegram\.me/i);
    }
  });

  assert.equal(totalBlocks, 51);
  assert.ok(
    fs.existsSync('public/assets/books/tracy-12-step-goal-setting/pdf/tracy-12-step-goal-setting.pdf'),
    'Public PDF file must exist at canonical path'
  );
});

test('tracy-12-step-goal-setting product and manuscript are properly registered as free Brian Tracy book', () => {
  assert.equal(product.id, 'tracy-12-step-goal-setting');
  assert.equal(product.speakerId, 'brian-tracy');
  assert.equal(product.priceToman, 0);
  assert.ok(SPEAKERS.some((s) => s.id === product.speakerId));

  assert.equal(getProductById('tracy-12-step-goal-setting')?.titleFa, 'اصول ۱۲گانه‌ی هدف‌گذاری');
  assert.equal(
    PRODUCTS.filter((p) => p.id === 'tracy-12-step-goal-setting').length,
    1
  );
  assert.ok(READABLE_BOOK_IDS.has('tracy-12-step-goal-setting'));
  assert.equal(getBookManuscript('tracy-12-step-goal-setting'), manuscript);
  assert.equal(BOOK_MANUSCRIPTS['tracy-12-step-goal-setting'], manuscript);
});

test('tracy-12-step-goal-setting supports search and pagination across all 13 chapters', () => {
  const hits = searchBookChapters(manuscript.chapters, 'ایده‌آل‌سازی', true);
  assert.ok(hits.length >= 1);
  assert.equal(hits[0].chapterId, 'gs12-ch-01');

  const ruleHits = searchBookChapters(manuscript.chapters, '80/20', true);
  assert.ok(ruleHits.length >= 2);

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
