import { Fragment, type ReactNode } from 'react';
import { Highlighter, StickyNote } from 'lucide-react';
import {
  HIGHLIGHT_COLORS,
  buildTextSegments,
  formatListItemMarker,
  formatNoteMarkerLabel,
  splitMixedDirectionRuns,
  type BookContentBlock,
  type BookNote,
  type ListItemNode,
  type NoteNumberingSystem,
  type NoteReference,
  type ReaderHighlight,
  type ResolvedThemeTokens,
} from '../../utils/reader';

interface AnnotatedProseBlockProps {
  block: BookContentBlock;
  highlights: ReaderHighlight[];
  theme: ResolvedThemeTokens;
  searchQuery?: string;
  isFlashed?: boolean;
  notesById?: ReadonlyMap<string, BookNote>;
  activeNoteId?: string | null;
  onSelectNoteRef?: (noteId: string, originBlockId: string) => void;
  onClickHighlight: (highlight: ReaderHighlight) => void;
  onQuickAnnotateBlock: (block: BookContentBlock) => void;
}

interface ResolvedInlineNoteRef {
  localOffset: number;
  ref: NoteReference;
  note: BookNote;
  orderIdx: number;
}

function renderMixedDirectionText(text: string, keyPrefix: string): ReactNode {
  if (!text) return null;
  const runs = splitMixedDirectionRuns(text);
  if (runs.length === 1 && !runs[0].isLtr) {
    return text;
  }
  return runs.map((run, idx) =>
    run.isLtr ? (
      <bdi
        key={`${keyPrefix}-ltr-${idx}`}
        dir="ltr"
        className="font-en inline"
        style={{ unicodeBidi: 'isolate' }}
      >
        {run.text}
      </bdi>
    ) : (
      <Fragment key={`${keyPrefix}-rtl-${idx}`}>{run.text}</Fragment>
    )
  );
}

export function AnnotatedProseBlock({
  block,
  highlights,
  theme,
  searchQuery,
  isFlashed = false,
  notesById,
  activeNoteId = null,
  onSelectNoteRef,
  onClickHighlight,
  onQuickAnnotateBlock,
}: AnnotatedProseBlockProps) {
  const sliceOffset = block.sourceStartOffset ?? 0;
  const blockStableKey = block.sliceKey ?? block.id;

  const localHighlights =
    sliceOffset === 0
      ? highlights
      : highlights
          .filter((h) => h.endOffset > sliceOffset && h.startOffset < sliceOffset + block.textFa.length)
          .map((h) => ({
            ...h,
            startOffset: Math.max(0, h.startOffset - sliceOffset),
            endOffset: Math.min(block.textFa.length, h.endOffset - sliceOffset),
          }));

  const renderNoteButton = (entry: ResolvedInlineNoteRef, keySuffix: string) => {
    const label = formatNoteMarkerLabel(entry.note, entry.ref.labelFa);
    const isActive = activeNoteId === entry.note.id;
    return (
      <Fragment key={`noteref-${entry.note.id}-${entry.orderIdx}-${keySuffix}`}>
        {'\u2060'}
        <sup className="select-none align-super text-[0.72em] leading-none">
          <button
            type="button"
            data-note-ref={entry.note.id}
            aria-label={`مشاهدهٔ پانوشت ${label}`}
            aria-expanded={isActive}
            aria-haspopup="dialog"
            onClick={(e) => {
              e.stopPropagation();
              onSelectNoteRef?.(entry.note.id, block.id);
            }}
            className="mx-0.5 inline-flex min-h-[1.5em] min-w-[1.5em] cursor-pointer items-center justify-center rounded px-1 py-0.5 font-black transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-1"
            style={{
              backgroundColor: isActive ? theme.accent : theme.accentSoft,
              color: isActive ? theme.accentInk : theme.accent,
              outlineColor: theme.accent,
            }}
          >
            <bdi dir={entry.note.numberingSystem === 'latin' ? 'ltr' : 'rtl'}>{label}</bdi>
          </button>
        </sup>
      </Fragment>
    );
  };

  const renderRichText = (
    text: string,
    segHighlights: ReaderHighlight[],
    noteRefs: NoteReference[] | undefined,
    baseOffset: number,
    keyPrefix: string
  ): ReactNode => {
    const segments = buildTextSegments(text, segHighlights, searchQuery);

    const resolvedRefs: ResolvedInlineNoteRef[] = [];
    if (noteRefs && noteRefs.length > 0 && notesById && notesById.size > 0) {
      for (let i = 0; i < noteRefs.length; i++) {
        const ref = noteRefs[i];
        const note = notesById.get(ref.noteId);
        if (!note) continue;
        const localOffset = Math.max(0, Math.min(text.length, ref.offset - baseOffset));
        resolvedRefs.push({ localOffset, ref, note, orderIdx: i });
      }
      resolvedRefs.sort((a, b) => a.localOffset - b.localOffset || a.orderIdx - b.orderIdx);
    }

    if (segments.length === 0) {
      if (resolvedRefs.length === 0) return null;
      return resolvedRefs.map((entry) => renderNoteButton(entry, `${keyPrefix}-empty`));
    }

    const nodes: ReactNode[] = [];
    let refCursor = 0;

    // Emit any markers anchored at offset 0 before the first segment
    while (refCursor < resolvedRefs.length && resolvedRefs[refCursor].localOffset <= 0) {
      nodes.push(renderNoteButton(resolvedRefs[refCursor], `${keyPrefix}-lead`));
      refCursor += 1;
    }

    const renderWrappedSpan = (
      sliceText: string,
      seg: (typeof segments)[number],
      subKey: string,
      isLastPieceOfHighlight: boolean
    ): ReactNode => {
      const content = renderMixedDirectionText(sliceText, subKey);

      if (seg.highlight) {
        const hl = seg.highlight;
        const swatch = HIGHLIGHT_COLORS[hl.color];
        return (
          <mark
            key={`${subKey}-hl-${hl.id}`}
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              onClickHighlight(hl);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClickHighlight(hl);
              }
            }}
            title={hl.noteFa ? `یادداشت: ${hl.noteFa}` : 'کلیک برای ویرایش هایلایت و یادداشت'}
            className="cursor-pointer rounded-sm px-0.5 text-inherit transition-opacity hover:opacity-85"
            style={{
              backgroundColor: theme.isDark ? swatch.darkBg : swatch.lightBg,
              borderBottom: `2px solid ${swatch.border}`,
              outline: seg.isSearchMatch ? `2px solid ${theme.accent}` : undefined,
            }}
          >
            {content}
            {hl.noteFa && isLastPieceOfHighlight && (
              <StickyNote
                className="mr-1 inline-block h-3.5 w-3.5 align-middle opacity-80"
                style={{ color: swatch.border }}
                aria-label="دارای یادداشت شخصی"
              />
            )}
          </mark>
        );
      }

      if (seg.isSearchMatch) {
        return (
          <mark
            key={`${subKey}-match`}
            className="rounded-sm px-0.5 font-bold"
            style={{
              backgroundColor: theme.accent,
              color: theme.accentInk,
            }}
          >
            {content}
          </mark>
        );
      }

      return <Fragment key={subKey}>{content}</Fragment>;
    };

    for (let sIdx = 0; sIdx < segments.length; sIdx++) {
      const seg = segments[sIdx];
      let localPos = seg.start;
      let pieceIdx = 0;

      while (refCursor < resolvedRefs.length && resolvedRefs[refCursor].localOffset < seg.end) {
        const splitPos = resolvedRefs[refCursor].localOffset;
        if (splitPos > localPos) {
          nodes.push(
            renderWrappedSpan(
              text.slice(localPos, splitPos),
              seg,
              `${keyPrefix}-s${sIdx}-p${pieceIdx}`,
              false
            )
          );
          localPos = splitPos;
          pieceIdx += 1;
        }
        while (refCursor < resolvedRefs.length && resolvedRefs[refCursor].localOffset === splitPos) {
          nodes.push(renderNoteButton(resolvedRefs[refCursor], `${keyPrefix}-s${sIdx}-m${pieceIdx}`));
          refCursor += 1;
        }
      }

      if (localPos < seg.end) {
        nodes.push(
          renderWrappedSpan(
            text.slice(localPos, seg.end),
            seg,
            `${keyPrefix}-s${sIdx}-p${pieceIdx}`,
            true
          )
        );
      }

      while (refCursor < resolvedRefs.length && resolvedRefs[refCursor].localOffset <= seg.end) {
        nodes.push(renderNoteButton(resolvedRefs[refCursor], `${keyPrefix}-s${sIdx}-end`));
        refCursor += 1;
      }
    }

    while (refCursor < resolvedRefs.length) {
      nodes.push(renderNoteButton(resolvedRefs[refCursor], `${keyPrefix}-tail`));
      refCursor += 1;
    }

    return nodes;
  };

  const renderMainText = () =>
    renderRichText(block.textFa, localHighlights, block.noteRefs, sliceOffset, `${blockStableKey}-main`);

  // Decorative section separator
  if (block.type === 'separator') {
    const variant = block.variant ?? 'asterism';
    return (
      <div
        id={`reader-block-${block.id}`}
        data-block-id={block.id}
        role="separator"
        aria-label="جداکنندهٔ بخش"
        className={`my-6 flex items-center justify-center gap-3 select-none first:mt-2 last:mb-0 ${isFlashed ? 'reader-block-flash' : ''}`}
        style={{ color: theme.muted }}
      >
        {variant === 'line' ? (
          <span
            aria-hidden="true"
            className="h-px w-28 rounded-full"
            style={{ backgroundColor: theme.border }}
          />
        ) : variant === 'dots' ? (
          <div aria-hidden="true" className="flex items-center gap-2.5">
            <span className="h-1.5 w-1.5 rounded-full opacity-70" style={{ backgroundColor: theme.accent }} />
            <span className="h-1.5 w-1.5 rounded-full opacity-90" style={{ backgroundColor: theme.accent }} />
            <span className="h-1.5 w-1.5 rounded-full opacity-70" style={{ backgroundColor: theme.accent }} />
          </div>
        ) : (
          <>
            <span
              aria-hidden="true"
              className="h-px w-12 rounded-full"
              style={{ backgroundColor: theme.border }}
            />
            <span aria-hidden="true" className="text-sm tracking-[0.35em]" style={{ color: theme.accent }}>
              ⁂
            </span>
            <span
              aria-hidden="true"
              className="h-px w-12 rounded-full"
              style={{ backgroundColor: theme.border }}
            />
          </>
        )}
      </div>
    );
  }

  // Multi-level headings (h2 / h3 / h4)
  if (block.type === 'heading') {
    const level = block.level ?? 3;
    const commonProps = {
      id: `reader-block-${block.id}`,
      'data-block-id': block.id,
      'data-block-offset': sliceOffset,
      style: { color: theme.ink },
    };

    if (level === 2) {
      return (
        <h2
          {...commonProps}
          className={`mt-8 mb-3 first:mt-1 border-b pb-2 text-[1.28em] font-black leading-snug ${isFlashed ? 'reader-block-flash' : ''}`}
          style={{ color: theme.ink, borderColor: theme.border }}
        >
          {renderMainText()}
        </h2>
      );
    }

    if (level === 4) {
      return (
        <h4
          {...commonProps}
          className={`mt-4 mb-2 first:mt-1 text-[1.04em] font-extrabold leading-snug ${isFlashed ? 'reader-block-flash' : ''}`}
          style={{ color: theme.accent }}
        >
          {renderMainText()}
        </h4>
      );
    }

    return (
      <h3
        {...commonProps}
        className={`mt-6 mb-2.5 first:mt-1 text-[1.16em] font-black leading-snug ${isFlashed ? 'reader-block-flash' : ''}`}
      >
        {renderMainText()}
      </h3>
    );
  }

  // Quotation with optional attribution
  if (block.type === 'quote') {
    return (
      <figure
        id={sliceOffset === 0 ? `reader-block-${block.id}` : undefined}
        data-block-id={block.id}
        data-block-offset={sliceOffset}
        className={`group relative my-4 first:mt-1 last:mb-0 border-y py-3.5 ${isFlashed ? 'reader-block-flash' : ''}`}
        style={{ borderColor: theme.border }}
      >
        <blockquote
          className="text-[1.02em] font-bold leading-[1.75]"
          style={{ color: theme.ink }}
        >
          {renderMainText()}
        </blockquote>
        {!block.continuesNext && block.attributionFa && (
          <figcaption
            className="mt-2.5 text-left text-[0.84em] font-semibold leading-relaxed"
            style={{ color: theme.muted }}
          >
            — {renderRichText(block.attributionFa, [], undefined, 0, `${blockStableKey}-attr`)}
          </figcaption>
        )}
        <button
          type="button"
          onClick={() => onQuickAnnotateBlock(block)}
          aria-label="هایلایت و یادداشت روی این نقل‌قول"
          className="mt-2 hidden min-h-[34px] items-center gap-1.5 text-[11px] font-bold opacity-0 transition-opacity hover:opacity-100 md:inline-flex md:group-hover:opacity-100 md:focus-visible:opacity-100"
          style={{ color: theme.muted }}
        >
          <Highlighter className="h-3.5 w-3.5" aria-hidden="true" />
          <span>هایلایت / یادداشت</span>
        </button>
      </figure>
    );
  }

  // Image with preserved aspect ratio (object-contain default) and caption
  if (block.type === 'image' && block.imageUrl) {
    const objectFitClass = block.fit === 'cover' ? 'object-cover' : 'object-contain';
    return (
      <figure
        id={`reader-block-${block.id}`}
        data-block-id={block.id}
        className={`my-5 first:mt-1 last:mb-0 overflow-hidden rounded-2xl border ${isFlashed ? 'reader-block-flash' : ''}`}
        style={{
          borderColor: theme.border,
          backgroundColor: theme.surface,
        }}
      >
        <div
          className="flex w-full items-center justify-center p-2"
          style={block.aspectRatio ? { aspectRatio: block.aspectRatio } : undefined}
        >
          <img
            src={block.imageUrl}
            alt={block.altFa ?? block.captionFa ?? block.textFa}
            referrerPolicy="no-referrer"
            loading="lazy"
            className={`max-h-[300px] w-full rounded-xl md:max-h-[420px] ${objectFitClass}`}
          />
        </div>
        {block.captionFa && (
          <figcaption
            className="border-t px-4 py-2.5 text-center text-xs leading-relaxed"
            style={{ borderColor: theme.border, color: theme.muted }}
          >
            {renderRichText(block.captionFa, [], undefined, 0, `${blockStableKey}-cap`)}
          </figcaption>
        )}
      </figure>
    );
  }

  // Chapter summary callout (stable unique keys)
  if (block.type === 'summary') {
    const summaryNodes: ListItemNode[] =
      block.items && block.items.length > 0
        ? block.items
        : (block.itemsFa ?? []).map((textFa) => ({ textFa }));

    return (
      <aside
        id={`reader-block-${block.id}`}
        data-block-id={block.id}
        className={`my-4 first:mt-1 last:mb-0 rounded-2xl border p-3.5 md:p-5 ${isFlashed ? 'reader-block-flash' : ''}`}
        style={{
          borderColor: theme.border,
          backgroundColor: theme.surface,
        }}
      >
        {block.titleFa && (
          <p className="mb-2 text-xs font-black" style={{ color: theme.accent }}>
            {renderMixedDirectionText(block.titleFa, `${blockStableKey}-sum-title`)}
          </p>
        )}
        {summaryNodes.length > 0 && (
          <ul className="space-y-1.5 text-[0.86em] leading-[1.68]" style={{ color: theme.ink }}>
            {summaryNodes.map((item, idx) => (
              <li
                key={item.id ?? `${blockStableKey}-sum-${idx}`}
                className="flex items-start gap-2.5"
              >
                <span
                  aria-hidden="true"
                  className="mt-[0.62em] h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: theme.accent }}
                />
                <span className="min-w-0 flex-1">
                  {renderRichText(item.textFa, [], item.noteRefs, 0, `${blockStableKey}-sum-${idx}`)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </aside>
    );
  }

  // Ordered, unordered, and nested lists (`bullets` block)
  if (block.type === 'bullets') {
    const listNodes: ListItemNode[] =
      block.items && block.items.length > 0
        ? block.items
        : (block.itemsFa ?? []).map((textFa) => ({ textFa }));

    if (listNodes.length > 0) {
      const rootStyle = block.listStyle ?? 'unordered';
      const rootStart = block.sliceStartNumber ?? block.startNumber ?? 1;
      const rootNumbering: NoteNumberingSystem = block.numberingSystem ?? 'persian';

      const renderListTree = (
        nodes: ListItemNode[],
        style: 'unordered' | 'ordered',
        startNum: number,
        numbering: NoteNumberingSystem,
        depth: number,
        pathPrefix: string
      ): ReactNode => {
        const listClassName =
          depth === 0
            ? 'space-y-2 pr-1 text-[0.98em] leading-[1.85]'
            : 'mt-2 space-y-1.5 pr-5 text-[0.95em] leading-[1.8]';

        const listChildren = nodes.map((item, idx) => {
          const itemKey = item.id ?? `${pathPrefix}-d${depth}-i${idx}`;
          const itemNum = startNum + idx;
          const markerLabel = formatListItemMarker(itemNum, numbering);
          return (
            <li key={itemKey} className="space-y-1">
              <div className="flex items-start gap-2.5">
                {style === 'ordered' ? (
                  <span
                    aria-hidden="true"
                    className="tabular-fa shrink-0 pt-[0.06em] text-[0.92em] font-black"
                    style={{ color: theme.accent }}
                  >
                    <bdi dir={numbering === 'latin' ? 'ltr' : 'rtl'}>{markerLabel}</bdi>
                  </span>
                ) : (
                  <span
                    aria-hidden="true"
                    className={`mt-[0.64em] shrink-0 rounded-full ${
                      depth === 0 ? 'h-1.5 w-1.5' : 'h-1.5 w-1.5 border'
                    }`}
                    style={
                      depth === 0
                        ? { backgroundColor: theme.accent }
                        : { borderColor: theme.accent, backgroundColor: 'transparent' }
                    }
                  />
                )}
                <div className="min-w-0 flex-1">
                  <span>
                    {renderRichText(item.textFa, [], item.noteRefs, 0, itemKey)}
                  </span>
                  {item.children && item.children.length > 0 &&
                    renderListTree(
                      item.children,
                      item.childListStyle ?? 'unordered',
                      item.childStartNumber ?? 1,
                      item.childNumberingSystem ?? numbering,
                      depth + 1,
                      itemKey
                    )}
                </div>
              </div>
            </li>
          );
        });

        if (style === 'ordered') {
          return (
            <ol start={startNum} className={listClassName} style={{ color: theme.ink }}>
              {listChildren}
            </ol>
          );
        }
        return (
          <ul className={listClassName} style={{ color: theme.ink }}>
            {listChildren}
          </ul>
        );
      };

      return (
        <div
          id={!block.isContinuation ? `reader-block-${block.id}` : undefined}
          data-block-id={block.id}
          data-block-offset={sliceOffset}
          className={`my-4 first:mt-1 last:mb-0 ${isFlashed ? 'reader-block-flash' : ''}`}
        >
          {!block.isContinuation && block.textFa && (
            <p className="mb-2 text-[0.98em] font-bold leading-[1.75]" style={{ color: theme.ink }}>
              {renderMainText()}
            </p>
          )}
          {renderListTree(listNodes, rootStyle, rootStart, rootNumbering, 0, blockStableKey)}
        </div>
      );
    }
  }

  // Interactive Exercise callout
  if (block.type === 'exercise') {
    return (
      <aside
        id={`reader-block-${block.id}`}
        data-block-id={block.id}
        data-block-offset={sliceOffset}
        className={`group relative my-5 first:mt-1 last:mb-0 rounded-2xl border p-4 md:p-5 ${isFlashed ? 'reader-block-flash' : ''}`}
        style={{
          borderColor: theme.border,
          backgroundColor: theme.surface,
        }}
      >
        {block.titleFa && (
          <p className="mb-2 text-xs font-black" style={{ color: theme.accent }}>
            {renderMixedDirectionText(block.titleFa, `${blockStableKey}-ex-title`)}
          </p>
        )}
        <p className="text-[0.95em] leading-[1.9]" style={{ color: theme.ink }}>
          {renderMainText()}
        </p>
        <button
          type="button"
          onClick={() => onQuickAnnotateBlock(block)}
          aria-label="افزودن یادداشت برای این تمرین"
          className="mt-3 inline-flex min-h-[34px] items-center gap-1.5 text-[11px] font-bold opacity-75 transition-opacity hover:opacity-100"
          style={{ color: theme.muted }}
        >
          <Highlighter className="h-3.5 w-3.5" aria-hidden="true" />
          <span>ثبت یادداشت تمرین</span>
        </button>
      </aside>
    );
  }

  // Standard Prose Paragraph
  return (
    <div
      id={sliceOffset === 0 ? `reader-block-${block.id}` : undefined}
      data-block-id={block.id}
      data-block-offset={sliceOffset}
      className={`group relative mb-4 last:mb-0 ${isFlashed ? 'reader-block-flash' : ''}`}
    >
      <p className="leading-[inherit]">{renderMainText()}</p>
      <button
        type="button"
        onClick={() => onQuickAnnotateBlock(block)}
        aria-label="هایلایت یا افزودن یادداشت به این پاراگراف"
        className="mt-1 hidden min-h-[30px] items-center gap-1 text-[11px] font-medium opacity-0 transition-opacity group-hover:opacity-75 hover:!opacity-100 focus-visible:opacity-100 md:inline-flex"
        style={{ color: theme.muted }}
      >
        <Highlighter className="h-3 w-3" aria-hidden="true" />
        <span>هایلایت / یادداشت</span>
      </button>
    </div>
  );
}
