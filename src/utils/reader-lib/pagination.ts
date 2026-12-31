import type { BookChapter, BookContentBlock, ListItemNode, NoteReference } from './types';

export interface PagedChapterSlice {
  pageIndex: number;
  showChapterHeader: boolean;
  blocks: BookContentBlock[];
}

export interface PaginateOptions {
  viewportWidth: number;
  viewportHeight: number;
  stageWidth?: number;
  stageHeight?: number;
  fontSizePx: number;
  lineHeight: number;
  measurePx: number;
  fontCss?: string;
}

interface MeasuredLineSpan {
  start: number;
  end: number;
}

let cachedMeasureCtx: CanvasRenderingContext2D | null | undefined;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (cachedMeasureCtx !== undefined) return cachedMeasureCtx;
  if (typeof document === 'undefined') {
    cachedMeasureCtx = null;
    return null;
  }
  try {
    const canvas = document.createElement('canvas');
    cachedMeasureCtx = canvas.getContext('2d');
  } catch {
    cachedMeasureCtx = null;
  }
  return cachedMeasureCtx;
}

const NARROW_FA_CHARS = new Set([
  ' ',
  '‌',
  'ا',
  'آ',
  'أ',
  'إ',
  'ل',
  'د',
  'ذ',
  'ر',
  'ز',
  'ژ',
  'و',
  'ؤ',
  '۱',
  '.',
  '،',
  '؛',
  ':',
  '!',
  '(',
  ')',
  '«',
  '»',
]);

const WIDE_FA_CHARS = new Set(['ش', 'س', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ک', 'گ', 'م', 'ث']);

function estimateTextWidthPx(
  text: string,
  fontSizePx: number,
  fontCss?: string,
  fontWeight: string = '400'
): number {
  const ctx = getMeasureContext();
  if (ctx) {
    ctx.font = `${fontWeight} ${fontSizePx}px ${fontCss || "'Vazirmatn', sans-serif"}`;
    return ctx.measureText(text).width;
  }

  let units = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (NARROW_FA_CHARS.has(ch)) units += 0.34;
    else if (WIDE_FA_CHARS.has(ch)) units += 0.58;
    else units += 0.49;
  }
  const weightBoost = fontWeight === '800' || fontWeight === '700' ? 1.07 : 1;
  return units * fontSizePx * weightBoost;
}

function measureWrappedLines(
  text: string,
  maxWidthPx: number,
  fontSizePx: number,
  fontCss?: string,
  fontWeight: string = '400'
): MeasuredLineSpan[] {
  const trimmed = text.trimEnd();
  if (!trimmed) return [];

  const tokens: Array<{ start: number; end: number }> = [];
  const tokenRe = /\S+/g;
  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(trimmed)) !== null) {
    tokens.push({ start: match.index, end: match.index + match[0].length });
  }
  if (tokens.length === 0) return [];

  // 4% horizontal safety margin prevents unexpected extra wraps due to browser shaping/kerning
  const safeWidth = Math.max(120, maxWidthPx * 0.96);
  const lines: MeasuredLineSpan[] = [];
  let lineStart = tokens[0].start;
  let lineEnd = tokens[0].end;

  for (let i = 1; i < tokens.length; i++) {
    const nextToken = tokens[i];
    const candidate = trimmed.slice(lineStart, nextToken.end);
    const width = estimateTextWidthPx(candidate, fontSizePx, fontCss, fontWeight);
    if (width <= safeWidth) {
      lineEnd = nextToken.end;
    } else {
      lines.push({ start: lineStart, end: lineEnd });
      lineStart = nextToken.start;
      lineEnd = nextToken.end;
    }
  }
  lines.push({ start: lineStart, end: lineEnd });
  return lines;
}

const SENTENCE_ENDERS = new Set(['.', '؟', '!', '؛']);
const CLAUSE_BREAKERS = new Set(['،', '—', ':']);

/**
 * Finds a natural split offset within a paragraph so the current page fills as much
 * vertical space as possible while ending and starting cleanly (sentence -> clause -> word).
 */
function findNaturalSplitOffset(
  text: string,
  lines: MeasuredLineSpan[],
  maxLinesThatFit: number
): number | null {
  if (lines.length <= maxLinesThatFit) return null;
  if (maxLinesThatFit < 2) return 0;

  // Avoid leaving a 1-line widow on the next page when we can pull 1 line down cleanly
  let targetLines = Math.min(maxLinesThatFit, lines.length - 1);
  if (lines.length - targetLines === 1 && targetLines >= 3) {
    targetLines -= 1;
  }

  const hardEnd = lines[targetLines - 1].end;
  const remainingAfterHard = text.slice(hardEnd).trim();
  if (remainingAfterHard.length < 18) return null;

  // Priority 1: End on a complete sentence near the bottom of the page (keep >= 68% of available lines)
  const sentenceMinLineIdx = Math.max(1, Math.ceil(targetLines * 0.68) - 1);
  const sentenceMinOffset = lines[sentenceMinLineIdx].start;
  for (let idx = hardEnd - 1; idx >= sentenceMinOffset; idx--) {
    const ch = text[idx];
    const afterChar = text[idx + 1] ?? '';
    const isEndAfterPunct =
      SENTENCE_ENDERS.has(ch) &&
      (afterChar === '' || /\s/.test(afterChar) || afterChar === '»' || afterChar === ')');
    if (isEndAfterPunct) {
      let splitAt = idx + 1;
      if (text[splitAt] === '»' || text[splitAt] === ')') {
        splitAt += 1;
      }
      const tail = text.slice(splitAt).trim();
      if (tail.length >= 24) {
        return splitAt;
      }
    }
  }

  // Priority 2: End on a comma / clause boundary in the last ~1.5 lines
  const clauseMinLineIdx = Math.max(1, targetLines - 2);
  const clauseMinOffset = lines[clauseMinLineIdx].start;
  for (let idx = hardEnd - 1; idx >= clauseMinOffset; idx--) {
    const ch = text[idx];
    const afterChar = text[idx + 1] ?? '';
    if (CLAUSE_BREAKERS.has(ch) && (afterChar === '' || /\s/.test(afterChar))) {
      const splitAt = idx + 1;
      const tail = text.slice(splitAt).trim();
      if (tail.length >= 24) {
        return splitAt;
      }
    }
  }

  // Priority 3: Exact last fitting word boundary (fills the page completely with no mid-word split)
  return hardEnd;
}

function parseAspectRatioValue(aspectRatio?: string): number | null {
  if (!aspectRatio) return null;
  const parts = aspectRatio.split('/').map((p) => Number(p.trim()));
  if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1]) && parts[0] > 0 && parts[1] > 0) {
    return parts[0] / parts[1];
  }
  const single = Number(aspectRatio.trim());
  if (Number.isFinite(single) && single > 0) return single;
  return null;
}

function getBlockListNodes(block: BookContentBlock): ListItemNode[] {
  if (block.items && block.items.length > 0) return block.items;
  return (block.itemsFa ?? []).map((textFa) => ({ textFa }));
}

function partitionNoteRefsForSplit(
  noteRefs: NoteReference[] | undefined,
  baseOffset: number,
  splitOffset: number,
  headLength: number
): { headNoteRefs?: NoteReference[]; tailNoteRefs?: NoteReference[] } {
  if (!noteRefs || noteRefs.length === 0) {
    return {};
  }
  const splitAbsolute = baseOffset + splitOffset;
  const headMaxAbsolute = baseOffset + headLength;
  const headNoteRefs: NoteReference[] = [];
  const tailNoteRefs: NoteReference[] = [];

  for (const ref of noteRefs) {
    if (ref.offset <= splitAbsolute) {
      headNoteRefs.push({
        ...ref,
        offset: Math.min(headMaxAbsolute, ref.offset),
      });
    } else {
      tailNoteRefs.push(ref);
    }
  }

  return {
    headNoteRefs: headNoteRefs.length > 0 ? headNoteRefs : undefined,
    tailNoteRefs: tailNoteRefs.length > 0 ? tailNoteRefs : undefined,
  };
}

/**
 * Dynamically paginates chapter blocks into balanced, full viewport pages using live
 * typography measurements, keep-with-next heading protection, and natural paragraph splitting.
 */
export function paginateChapterBlocks(
  blocks: BookContentBlock[],
  opts: PaginateOptions
): PagedChapterSlice[] {
  const isMobile = opts.viewportWidth < 768;
  const horizontalPadding = isMobile ? 56 : 80;
  const stageW = opts.stageWidth ?? opts.viewportWidth;
  const stageH =
    opts.stageHeight ?? Math.max(300, opts.viewportHeight - (isMobile ? 132 : 124));

  const effectiveWidth = Math.max(220, Math.min(opts.measurePx, stageW - horizontalPadding));
  const verticalPadding = isMobile ? 28 : 68;
  const pageHeightBudget = Math.max(260, stageH - verticalPadding);
  const linePx = opts.fontSizePx * opts.lineHeight;
  const headerCostPx = isMobile ? 88 : 132;

  const measureListNodesHeight = (
    items: ListItemNode[],
    baseWidth: number,
    itemFontSize: number,
    itemLinePx: number,
    itemGapPx: number,
    depth = 0
  ): number => {
    const indentPx = depth * 22;
    const width = Math.max(150, baseWidth - indentPx);
    let total = 0;
    for (const item of items) {
      const lines = measureWrappedLines(item.textFa, width, itemFontSize, opts.fontCss);
      total += Math.max(1, lines.length) * itemLinePx + itemGapPx;
      if (item.children && item.children.length > 0) {
        total +=
          6 +
          measureListNodesHeight(
            item.children,
            baseWidth,
            itemFontSize * 0.96,
            itemLinePx * 0.96,
            Math.max(4, itemGapPx - 2),
            depth + 1
          );
      }
    }
    return total;
  };

  const measureBlockHeight = (block: BookContentBlock, isTopOfPage: boolean): number => {
    if (block.type === 'separator') {
      return isTopOfPage ? 24 : 38;
    }

    if (block.type === 'image') {
      const maxImgH = isMobile ? 280 : 380;
      const ratio = parseAspectRatioValue(block.aspectRatio);
      const estimatedImgH = ratio ? Math.round(effectiveWidth / ratio) : Math.round(effectiveWidth * 0.62);
      const imgH = Math.max(140, Math.min(maxImgH, estimatedImgH));
      const captionLines = block.captionFa
        ? Math.max(1, measureWrappedLines(block.captionFa, effectiveWidth - 32, 12, opts.fontCss).length)
        : 0;
      const captionH = captionLines > 0 ? captionLines * 20 + 24 : 0;
      return imgH + captionH + (isTopOfPage ? 16 : 32);
    }

    if (block.type === 'heading') {
      const level = block.level ?? 3;
      const scale = level === 2 ? 1.28 : level === 4 ? 1.04 : 1.16;
      const headingSize = opts.fontSizePx * scale;
      const lines = measureWrappedLines(block.textFa, effectiveWidth, headingSize, opts.fontCss, '800');
      const lineCount = Math.max(1, lines.length);
      const topGap = level === 2 ? 42 : level === 4 ? 24 : 34;
      return lineCount * (headingSize * 1.38) + (isTopOfPage ? 14 : topGap);
    }

    if (block.type === 'bullets' || block.type === 'summary') {
      const isSummary = block.type === 'summary';
      const itemFontSize = isSummary ? opts.fontSizePx * 0.86 : opts.fontSizePx * 0.96;
      const itemLinePx = itemFontSize * (isSummary ? 1.68 : 1.78);
      const itemWidth = Math.max(180, effectiveWidth - (isSummary ? 44 : 28));
      const nodes = getBlockListNodes(block);
      const itemsHeight = measureListNodesHeight(
        nodes,
        itemWidth,
        itemFontSize,
        itemLinePx,
        isSummary ? 6 : 8,
        0
      );
      const leadInH =
        !isSummary && !block.isContinuation && block.textFa
          ? Math.max(1, measureWrappedLines(block.textFa, effectiveWidth, itemFontSize, opts.fontCss, '700').length) *
              itemLinePx +
            8
          : 0;
      const titleH = block.titleFa ? 24 : 0;
      const boxChrome = isSummary ? 34 : 14;
      return itemsHeight + leadInH + titleH + boxChrome + (isTopOfPage ? 4 : 16);
    }

    if (block.type === 'quote') {
      const qSize = opts.fontSizePx * 1.02;
      const lines = measureWrappedLines(block.textFa, effectiveWidth, qSize, opts.fontCss, '700');
      const attrH =
        !block.continuesNext && block.attributionFa
          ? Math.max(
              1,
              measureWrappedLines(block.attributionFa, effectiveWidth - 20, opts.fontSizePx * 0.85, opts.fontCss).length
            ) *
              (opts.fontSizePx * 0.85 * 1.5) +
            12
          : 0;
      return Math.max(1, lines.length) * (qSize * 1.7) + attrH + (isTopOfPage ? 32 : 46);
    }

    if (block.type === 'exercise') {
      const exSize = opts.fontSizePx * 0.95;
      const lines = measureWrappedLines(block.textFa, Math.max(180, effectiveWidth - 40), exSize, opts.fontCss);
      return Math.max(1, lines.length) * (exSize * 1.9) + (block.titleFa ? 96 : 74);
    }

    const lines = measureWrappedLines(block.textFa, effectiveWidth, opts.fontSizePx, opts.fontCss);
    return Math.max(1, lines.length) * linePx + 16;
  };

  const pages: PagedChapterSlice[] = [];
  let currentBlocks: BookContentBlock[] = [];
  let usedHeight = headerCostPx;
  let isFirstPage = true;

  const flushPage = () => {
    if (currentBlocks.length === 0 && !isFirstPage) return;
    pages.push({
      pageIndex: pages.length,
      showChapterHeader: isFirstPage,
      blocks: currentBlocks,
    });
    isFirstPage = false;
    currentBlocks = [];
    usedHeight = 0;
  };

  const queue: BookContentBlock[] = [...blocks];
  let qIdx = 0;

  while (qIdx < queue.length) {
    const block = queue[qIdx];
    const isTopOfPage = currentBlocks.length === 0 && !isFirstPage;

    // 1. HEADING: Never leave an orphaned heading at the bottom of a page
    if (block.type === 'heading') {
      const headingH = measureBlockHeight(block, isTopOfPage);
      const nextBlock = queue[qIdx + 1];
      let minCompanionH = 0;
      if (nextBlock) {
        if (nextBlock.type === 'paragraph') {
          const nextFullH = measureBlockHeight(nextBlock, false);
          minCompanionH = Math.min(nextFullH, Math.ceil(2.2 * linePx) + 16);
        } else {
          const nextFullH = measureBlockHeight(nextBlock, false);
          minCompanionH = Math.min(nextFullH, 160);
        }
      }

      if (currentBlocks.length > 0 && usedHeight + headingH + minCompanionH > pageHeightBudget) {
        flushPage();
        continue;
      }

      currentBlocks.push(block);
      usedHeight += headingH;
      qIdx += 1;
      continue;
    }

    // 2. PARAGRAPH: Fill the page as much as possible, splitting at sentence/clause/word boundaries
    if (block.type === 'paragraph') {
      const lines = measureWrappedLines(block.textFa, effectiveWidth, opts.fontSizePx, opts.fontCss);
      const paraHeight = Math.max(1, lines.length) * linePx + 16;

      if (usedHeight + paraHeight <= pageHeightBudget) {
        currentBlocks.push(block);
        usedHeight += paraHeight;
        qIdx += 1;
        continue;
      }

      const remainingPx = pageHeightBudget - usedHeight;
      const availLines = Math.floor((remainingPx - 6) / linePx);
      const onlyHasHeading =
        currentBlocks.length === 1 && currentBlocks[0].type === 'heading';

      // If fewer than 2 lines fit and we're not anchoring a heading on an empty page, move cleanly to next page
      if (availLines < 2 && currentBlocks.length > 0 && !onlyHasHeading) {
        flushPage();
        continue;
      }

      const maxLinesForSlice =
        currentBlocks.length === 0
          ? Math.max(2, Math.floor((pageHeightBudget - 8) / linePx))
          : Math.max(2, availLines);

      const splitOffset = findNaturalSplitOffset(block.textFa, lines, maxLinesForSlice);

      if (splitOffset === null) {
        // Entire paragraph fits on a fresh page (or barely overflows by <18 chars)
        if (currentBlocks.length > 0 && !onlyHasHeading && usedHeight + paraHeight > pageHeightBudget + 18) {
          flushPage();
          continue;
        }
        currentBlocks.push(block);
        usedHeight += paraHeight;
        qIdx += 1;
        continue;
      }

      if (splitOffset === 0) {
        if (currentBlocks.length > 0 && !onlyHasHeading) {
          flushPage();
          continue;
        }
        currentBlocks.push(block);
        usedHeight += paraHeight;
        qIdx += 1;
        continue;
      }

      const baseOffset = block.sourceStartOffset ?? 0;
      const headText = block.textFa.slice(0, splitOffset).trimEnd();
      let tailStart = splitOffset;
      while (tailStart < block.textFa.length && /\s/.test(block.textFa[tailStart])) {
        tailStart += 1;
      }
      const tailText = block.textFa.slice(tailStart);

      if (!tailText) {
        currentBlocks.push(block);
        usedHeight += paraHeight;
        qIdx += 1;
        continue;
      }

      const { headNoteRefs, tailNoteRefs } = partitionNoteRefsForSplit(
        block.noteRefs,
        baseOffset,
        splitOffset,
        headText.length
      );

      const headSlice: BookContentBlock = {
        ...block,
        textFa: headText,
        noteRefs: headNoteRefs,
        sourceStartOffset: baseOffset,
        sliceKey: `${block.id}@${baseOffset}`,
        continuesNext: true,
      };
      const tailSlice: BookContentBlock = {
        ...block,
        textFa: tailText,
        noteRefs: tailNoteRefs,
        sourceStartOffset: baseOffset + tailStart,
        sliceKey: `${block.id}@${baseOffset + tailStart}`,
        isContinuation: true,
      };

      currentBlocks.push(headSlice);
      flushPage();
      queue.splice(qIdx + 1, 0, tailSlice);
      qIdx += 1;
      continue;
    }

    // 3. BULLETS (ordered/unordered/nested): Split cleanly between top-level items while preserving ordered numbering
    if (block.type === 'bullets') {
      const hasStructuredItems = Boolean(block.items && block.items.length > 0);
      const listNodes = getBlockListNodes(block);
      if (listNodes.length >= 4) {
        const fullH = measureBlockHeight(block, isTopOfPage);
        if (usedHeight + fullH <= pageHeightBudget) {
          currentBlocks.push(block);
          usedHeight += fullH;
          qIdx += 1;
          continue;
        }

        const itemFontSize = opts.fontSizePx * 0.96;
        const itemLinePx = itemFontSize * 1.78;
        const itemWidth = Math.max(180, effectiveWidth - 28);
        const leadInH =
          !block.isContinuation && block.textFa
            ? Math.max(1, measureWrappedLines(block.textFa, effectiveWidth, itemFontSize, opts.fontCss, '700').length) *
                itemLinePx +
              8
            : 0;
        const remainingPx = pageHeightBudget - usedHeight - leadInH - (isTopOfPage ? 20 : 32);
        let accH = 0;
        let fitCount = 0;
        for (const node of listNodes) {
          const h = measureListNodesHeight([node], itemWidth, itemFontSize, itemLinePx, 8, 0);
          if (accH + h <= remainingPx) {
            accH += h;
            fitCount += 1;
          } else {
            break;
          }
        }

        const minHeadItems = currentBlocks.length === 0 ? 1 : 2;
        const minTailItems = currentBlocks.length === 0 ? 1 : 2;
        if (fitCount >= minHeadItems && listNodes.length - fitCount >= minTailItems) {
          const currentStartNum = block.sliceStartNumber ?? block.startNumber ?? 1;
          const nextStartNum = currentStartNum + fitCount;
          const headSlice: BookContentBlock = {
            ...block,
            ...(hasStructuredItems
              ? { items: block.items!.slice(0, fitCount) }
              : { itemsFa: block.itemsFa!.slice(0, fitCount) }),
            sliceStartNumber: currentStartNum,
            sliceKey: `${block.id}@items${currentStartNum}`,
            continuesNext: true,
          };
          const tailSlice: BookContentBlock = {
            ...block,
            ...(hasStructuredItems
              ? { items: block.items!.slice(fitCount) }
              : { itemsFa: block.itemsFa!.slice(fitCount) }),
            sliceStartNumber: nextStartNum,
            sliceKey: `${block.id}@items${nextStartNum}`,
            isContinuation: true,
          };
          currentBlocks.push(headSlice);
          flushPage();
          queue.splice(qIdx + 1, 0, tailSlice);
          qIdx += 1;
          continue;
        }
      }
    }

    // 3b. LONG QUOTE: If current page is still under half full, split long quotes cleanly rather than leaving a tiny stub page
    if (block.type === 'quote') {
      const qSize = opts.fontSizePx * 1.02;
      const qLinePx = qSize * 1.7;
      const qLines = measureWrappedLines(block.textFa, effectiveWidth, qSize, opts.fontCss, '700');
      const fullH = measureBlockHeight(block, isTopOfPage);

      if (usedHeight + fullH <= pageHeightBudget) {
        currentBlocks.push(block);
        usedHeight += fullH;
        qIdx += 1;
        continue;
      }

      if (currentBlocks.length > 0 && usedHeight < pageHeightBudget * 0.55) {
        const remainingPx = pageHeightBudget - usedHeight - 46;
        const availLines = Math.floor(remainingPx / qLinePx);
        if (availLines >= 2) {
          const splitOffset = findNaturalSplitOffset(block.textFa, qLines, availLines);
          if (splitOffset && splitOffset > 0) {
            const baseOffset = block.sourceStartOffset ?? 0;
            const headText = block.textFa.slice(0, splitOffset).trimEnd();
            let tailStart = splitOffset;
            while (tailStart < block.textFa.length && /\s/.test(block.textFa[tailStart])) {
              tailStart += 1;
            }
            const tailText = block.textFa.slice(tailStart);
            if (tailText) {
              const { headNoteRefs, tailNoteRefs } = partitionNoteRefsForSplit(
                block.noteRefs,
                baseOffset,
                splitOffset,
                headText.length
              );
              currentBlocks.push({
                ...block,
                textFa: headText,
                noteRefs: headNoteRefs,
                sourceStartOffset: baseOffset,
                sliceKey: `${block.id}@${baseOffset}`,
                continuesNext: true,
              });
              flushPage();
              queue.splice(qIdx + 1, 0, {
                ...block,
                textFa: tailText,
                noteRefs: tailNoteRefs,
                sourceStartOffset: baseOffset + tailStart,
                sliceKey: `${block.id}@${baseOffset + tailStart}`,
                isContinuation: true,
              });
              qIdx += 1;
              continue;
            }
          }
        }
      }
    }

    // 4. COHESIVE BLOCKS (image, summary, short quote, exercise, short bullets, separator)
    const blockH = measureBlockHeight(block, isTopOfPage);
    const onlyHasHeading =
      currentBlocks.length === 1 && currentBlocks[0].type === 'heading';

    if (currentBlocks.length > 0 && !onlyHasHeading && usedHeight + blockH > pageHeightBudget) {
      flushPage();
      continue;
    }

    currentBlocks.push(block);
    usedHeight += blockH;
    qIdx += 1;
  }

  if (currentBlocks.length > 0 || pages.length === 0) {
    pages.push({
      pageIndex: pages.length,
      showChapterHeader: isFirstPage,
      blocks: currentBlocks,
    });
  }

  return pages;
}

export interface ReadingAnchor {
  chapterId: string;
  blockId: string;
  offset: number;
  fallbackRatio: number;
}

export function extractReadingAnchorFromPage(
  chapterId: string,
  pages: PagedChapterSlice[],
  pageIndex: number
): ReadingAnchor | null {
  if (pages.length === 0) return null;
  const clampedIdx = Math.max(0, Math.min(pages.length - 1, pageIndex));
  const firstBlock = pages[clampedIdx]?.blocks[0];
  if (!firstBlock) return null;
  return {
    chapterId,
    blockId: firstBlock.id,
    offset: firstBlock.sourceStartOffset ?? 0,
    fallbackRatio: pages.length > 1 ? clampedIdx / (pages.length - 1) : 0,
  };
}

export function resolveAnchorPageIndex(
  pages: PagedChapterSlice[],
  anchor: ReadingAnchor | null
): number {
  if (pages.length === 0) return 0;
  if (!anchor) return 0;

  let bestBlockMatchIdx = -1;
  let bestOffsetDiff = Number.POSITIVE_INFINITY;

  for (let i = 0; i < pages.length; i++) {
    for (const block of pages[i].blocks) {
      if (block.id !== anchor.blockId) continue;
      const start = block.sourceStartOffset ?? 0;
      const end = start + block.textFa.length;
      if (anchor.offset >= start && anchor.offset <= end) {
        return i;
      }
      const diff = Math.abs(anchor.offset - start);
      if (diff < bestOffsetDiff) {
        bestOffsetDiff = diff;
        bestBlockMatchIdx = i;
      }
    }
  }

  if (bestBlockMatchIdx >= 0) {
    return bestBlockMatchIdx;
  }

  const clampedRatio = Math.max(0, Math.min(1, anchor.fallbackRatio));
  return Math.max(0, Math.min(pages.length - 1, Math.round(clampedRatio * (pages.length - 1))));
}

export interface PaginationCacheContext {
  bookId?: string;
  revision?: string;
}

function computeChapterContentFingerprint(chapter: Pick<BookChapter, 'id' | 'blocks'>): string {
  let hash = 2166136261;
  const mix = (n: number) => {
    hash ^= n;
    hash = Math.imul(hash, 16777619);
  };
  const mixStr = (s: string) => {
    for (let i = 0; i < s.length; i++) {
      mix(s.charCodeAt(i));
    }
  };

  mix(chapter.blocks.length);
  for (let i = 0; i < chapter.blocks.length; i++) {
    const b = chapter.blocks[i];
    mixStr(b.id);
    mixStr(b.type);
    mix(b.textFa.length);
    if (b.textFa.length > 0) {
      mix(b.textFa.charCodeAt(0));
      mix(b.textFa.charCodeAt(b.textFa.length - 1));
    }
    if (b.level) mix(b.level);
    if (b.startNumber) mix(b.startNumber);
    if (b.itemsFa) mix(b.itemsFa.length);
    if (b.items) mix(b.items.length);
    if (b.noteRefs) mix(b.noteRefs.length);
    if (b.attributionFa) mix(b.attributionFa.length);
  }
  return (hash >>> 0).toString(36);
}

export function buildPaginationCacheKey(
  chapter: Pick<BookChapter, 'id' | 'blocks'>,
  opts: PaginateOptions,
  fontsLoadedTick = 0,
  context?: PaginationCacheContext
): string {
  const stageW = opts.stageWidth ?? opts.viewportWidth;
  const stageH = opts.stageHeight ?? opts.viewportHeight;
  const contentFingerprint = context?.revision
    ? `rev:${context.revision}`
    : `fp:${computeChapterContentFingerprint(chapter)}`;
  return [
    context?.bookId ?? '',
    contentFingerprint,
    chapter.id,
    chapter.blocks.length,
    opts.viewportWidth,
    opts.viewportHeight,
    stageW,
    stageH,
    opts.fontSizePx,
    opts.lineHeight,
    opts.measurePx,
    opts.fontCss ?? '',
    fontsLoadedTick,
  ].join('|');
}

export interface PaginationCacheStats {
  hits: number;
  misses: number;
  size: number;
}

/**
 * Bounded LRU cache for active-chapter pagination results.
 * Keyed on bookId, manuscript revision / content fingerprint, chapter ID, and layout metrics
 * so theme/brightness/bookmark/highlight/search changes never trigger re-pagination while
 * cross-book or edited-manuscript collisions remain impossible.
 */
export class ChapterPaginationCache {
  private readonly maxEntries: number;
  private readonly cache = new Map<string, PagedChapterSlice[]>();
  private hitsCount = 0;
  private missesCount = 0;

  constructor(maxEntries = 32) {
    this.maxEntries = Math.max(1, maxEntries);
  }

  getOrPaginate(
    chapter: Pick<BookChapter, 'id' | 'blocks'>,
    opts: PaginateOptions,
    fontsLoadedTick = 0,
    paginator: (
      blocks: BookContentBlock[],
      options: PaginateOptions
    ) => PagedChapterSlice[] = paginateChapterBlocks,
    context?: PaginationCacheContext
  ): PagedChapterSlice[] {
    const key = buildPaginationCacheKey(chapter, opts, fontsLoadedTick, context);
    const existing = this.cache.get(key);
    if (existing) {
      this.cache.delete(key);
      this.cache.set(key, existing);
      this.hitsCount += 1;
      return existing;
    }

    const pages = paginator(chapter.blocks, opts);
    this.cache.set(key, pages);
    this.missesCount += 1;

    if (this.cache.size > this.maxEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) {
        this.cache.delete(oldestKey);
      }
    }

    return pages;
  }

  getStats(): PaginationCacheStats {
    return {
      hits: this.hitsCount,
      misses: this.missesCount,
      size: this.cache.size,
    };
  }

  clear(): void {
    this.cache.clear();
    this.hitsCount = 0;
    this.missesCount = 0;
  }
}

export function calculateBookPercent(
  chapterIndex: number,
  totalChapters: number,
  ratioInChapter: number
): number {
  if (totalChapters <= 0) return 0;
  const clampedRatio = Math.max(0, Math.min(1, ratioInChapter));
  const raw = ((chapterIndex + clampedRatio) / totalChapters) * 100;
  return Math.max(1, Math.min(100, Math.round(raw)));
}
