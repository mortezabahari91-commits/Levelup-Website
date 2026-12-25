import { Highlighter, StickyNote } from 'lucide-react';
import {
  HIGHLIGHT_COLORS,
  buildTextSegments,
  type BookContentBlock,
  type ReaderHighlight,
  type ResolvedThemeTokens,
} from '../../utils/reader';

interface AnnotatedProseBlockProps {
  block: BookContentBlock;
  highlights: ReaderHighlight[];
  theme: ResolvedThemeTokens;
  searchQuery?: string;
  isFlashed?: boolean;
  onClickHighlight: (highlight: ReaderHighlight) => void;
  onQuickAnnotateBlock: (block: BookContentBlock) => void;
}

export function AnnotatedProseBlock({
  block,
  highlights,
  theme,
  searchQuery,
  isFlashed = false,
  onClickHighlight,
  onQuickAnnotateBlock,
}: AnnotatedProseBlockProps) {
  const sliceOffset = block.sourceStartOffset ?? 0;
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
  const segments = buildTextSegments(block.textFa, localHighlights, searchQuery);

  const renderSegments = () =>
    segments.map((seg) => {
      if (seg.highlight) {
        const hl = seg.highlight;
        const swatch = HIGHLIGHT_COLORS[hl.color];
        return (
          <mark
            key={`${seg.start}-${seg.end}-${hl.id}`}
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
            {seg.text}
            {hl.noteFa && (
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
            key={`${seg.start}-${seg.end}-match`}
            className="rounded-sm px-0.5 font-bold"
            style={{
              backgroundColor: theme.accent,
              color: theme.accentInk,
            }}
          >
            {seg.text}
          </mark>
        );
      }

      return <span key={`${seg.start}-${seg.end}`}>{seg.text}</span>;
    });

  if (block.type === 'heading') {
    return (
      <h3
        id={`reader-block-${block.id}`}
        data-block-id={block.id}
        data-block-offset={sliceOffset}
        className={`mt-6 mb-2.5 first:mt-1 text-[1.16em] font-black leading-snug ${isFlashed ? 'reader-block-flash' : ''}`}
        style={{ color: theme.ink }}
      >
        {renderSegments()}
      </h3>
    );
  }

  if (block.type === 'quote') {
    return (
      <figure
        id={`reader-block-${block.id}`}
        data-block-id={block.id}
        data-block-offset={sliceOffset}
        className={`group relative my-4 first:mt-1 last:mb-0 border-y py-3.5 ${isFlashed ? 'reader-block-flash' : ''}`}
        style={{ borderColor: theme.border }}
      >
        <blockquote
          className="text-[1.02em] font-bold leading-[1.7]"
          style={{ color: theme.ink }}
        >
          {renderSegments()}
        </blockquote>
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

  if (block.type === 'image' && block.imageUrl) {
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
        <img
          src={block.imageUrl}
          alt={block.captionFa ?? block.textFa}
          referrerPolicy="no-referrer"
          loading="lazy"
          className="max-h-[240px] w-full object-cover md:max-h-[320px]"
        />
        {block.captionFa && (
          <figcaption
            className="border-t px-4 py-2.5 text-center text-xs leading-relaxed italic"
            style={{ borderColor: theme.border, color: theme.muted }}
          >
            {block.captionFa}
          </figcaption>
        )}
      </figure>
    );
  }

  if (block.type === 'summary') {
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
            {block.titleFa}
          </p>
        )}
        {block.itemsFa && block.itemsFa.length > 0 && (
          <ul className="space-y-1.5 text-[0.86em] leading-[1.68]" style={{ color: theme.ink }}>
            {block.itemsFa.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span
                  aria-hidden="true"
                  className="mt-[0.62em] h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: theme.accent }}
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}
      </aside>
    );
  }

  if (block.type === 'bullets' && block.itemsFa && block.itemsFa.length > 0) {
    return (
      <div
        id={`reader-block-${block.id}`}
        data-block-id={block.id}
        data-block-offset={sliceOffset}
        className={`my-4 first:mt-1 last:mb-0 ${isFlashed ? 'reader-block-flash' : ''}`}
      >
        {!block.isContinuation && block.textFa && (
          <p className="mb-2 text-[0.98em] font-bold leading-[1.75]" style={{ color: theme.ink }}>
            {renderSegments()}
          </p>
        )}
        <ul
          className="space-y-2 pr-1 text-[0.98em] leading-[1.85]"
          style={{ color: theme.ink }}
        >
          {block.itemsFa.map((item) => (
            <li key={item} className="flex items-start gap-2.5">
              <span
                aria-hidden="true"
                className="mt-[0.62em] h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: theme.accent }}
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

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
            {block.titleFa}
          </p>
        )}
        <p className="text-[0.95em] leading-[1.9]" style={{ color: theme.ink }}>
          {renderSegments()}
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
      <p className="leading-[inherit]">{renderSegments()}</p>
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
