import { Fragment } from 'react';
import { BookMarked, Check, CornerUpRight, Trash2, X } from 'lucide-react';
import {
  HIGHLIGHT_COLORS,
  formatNoteMarkerLabel,
  splitMixedDirectionRuns,
  type BookNote,
  type HighlightColorId,
  type ReaderHighlight,
  type ResolvedThemeTokens,
} from '../../utils/reader';

export interface PendingAnnotation {
  chapterId: string;
  blockId: string;
  startOffset: number;
  endOffset: number;
  quoteFa: string;
}

export interface ActiveNotePopoverState {
  noteId: string;
  originChapterId: string;
  originBlockId: string;
  originPageIndex: number;
  originScrollRatio: number;
}

export interface NoteReturnOriginState {
  chapterId: string;
  blockId: string;
  pageIndex: number;
  scrollRatio: number;
  noteLabelFa: string;
}

const SWATCH_ORDER: HighlightColorId[] = ['gold', 'sage', 'sky', 'rose'];

interface ReaderAnnotationOverlaysProps {
  theme: ResolvedThemeTokens;
  pendingAnnotation: PendingAnnotation | null;
  pendingColor: HighlightColorId;
  pendingNote: string;
  activeHighlight: ReaderHighlight | null;
  activeHighlightNoteDraft: string;
  activeNotePopover: ActiveNotePopoverState | null;
  notesById: Map<string, BookNote>;
  noteReturnOrigin: NoteReturnOriginState | null;
  activeChapterId: string;
  studyDrawerOpen: boolean;
  readerToast: string | null;
  onChangePendingColor: (color: HighlightColorId) => void;
  onChangePendingNote: (note: string) => void;
  onSavePendingAnnotation: (color: HighlightColorId) => void;
  onClosePendingAnnotation: () => void;
  onUpdateActiveHighlightColor: (color: HighlightColorId) => void;
  onChangeActiveHighlightNoteDraft: (draft: string) => void;
  onSaveActiveHighlightNote: () => void;
  onDeleteActiveHighlight: () => void;
  onCloseActiveHighlight: () => void;
  onOpenFullEndnote: () => void;
  onCloseNotePopover: () => void;
  onReturnToNoteOrigin: () => void;
}

export function ReaderAnnotationOverlays({
  theme,
  pendingAnnotation,
  pendingColor,
  pendingNote,
  activeHighlight,
  activeHighlightNoteDraft,
  activeNotePopover,
  notesById,
  noteReturnOrigin,
  activeChapterId,
  studyDrawerOpen,
  readerToast,
  onChangePendingColor,
  onChangePendingNote,
  onSavePendingAnnotation,
  onClosePendingAnnotation,
  onUpdateActiveHighlightColor,
  onChangeActiveHighlightNoteDraft,
  onSaveActiveHighlightNote,
  onDeleteActiveHighlight,
  onCloseActiveHighlight,
  onOpenFullEndnote,
  onCloseNotePopover,
  onReturnToNoteOrigin,
}: ReaderAnnotationOverlaysProps) {
  const activeNote = activeNotePopover ? notesById.get(activeNotePopover.noteId) : undefined;

  return (
    <>
      {/* Floating Composer for New Highlight + Personal Note */}
      {pendingAnnotation && (
        <div
          role="dialog"
          aria-label="افزودن هایلایت و یادداشت"
          className="fixed inset-x-4 bottom-20 z-30 mx-auto max-w-lg rounded-2xl border p-4 shadow-2xl md:bottom-20"
          style={{
            backgroundColor: theme.surface,
            borderColor: theme.accent,
            color: theme.ink,
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="line-clamp-2 text-xs leading-relaxed" style={{ color: theme.muted }}>
              «{pendingAnnotation.quoteFa}»
            </p>
            <button
              type="button"
              onClick={onClosePendingAnnotation}
              aria-label="بستن پنجره هایلایت"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
              style={{ color: theme.muted }}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* 4 Swatch Buttons */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {SWATCH_ORDER.map((colorId) => {
                const swatch = HIGHLIGHT_COLORS[colorId];
                const selected = pendingColor === colorId;
                return (
                  <button
                    key={colorId}
                    type="button"
                    onClick={() => onChangePendingColor(colorId)}
                    aria-label={`رنگ هایلایت ${swatch.labelFa}`}
                    aria-pressed={selected}
                    className="flex h-9 w-9 items-center justify-center rounded-full border-2 transition-transform active:scale-95"
                    style={{
                      backgroundColor: swatch.swatch,
                      borderColor: selected ? theme.ink : 'transparent',
                    }}
                  >
                    {selected && <Check className="h-4 w-4 text-[#080808]" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onSavePendingAnnotation(pendingColor)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-xs font-black"
              style={{ backgroundColor: theme.accent, color: theme.accentInk }}
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>ذخیره هایلایت</span>
            </button>
          </div>

          <textarea
            rows={2}
            value={pendingNote}
            onChange={(e) => onChangePendingNote(e.target.value)}
            placeholder="یادداشت شخصی روی این بخش (اختیاری)..."
            className="mt-3 w-full rounded-xl border p-2.5 text-xs leading-relaxed focus:outline-none"
            style={{
              backgroundColor: theme.bg,
              borderColor: theme.border,
              color: theme.ink,
            }}
          />
        </div>
      )}

      {/* Existing Highlight Inspector / Editor */}
      {activeHighlight && (
        <div
          role="dialog"
          aria-label="ویرایش هایلایت و یادداشت"
          className="fixed inset-x-4 bottom-20 z-30 mx-auto max-w-lg rounded-2xl border p-4 shadow-2xl"
          style={{
            backgroundColor: theme.surface,
            borderColor: theme.border,
            color: theme.ink,
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="line-clamp-2 text-xs leading-relaxed" style={{ color: theme.muted }}>
              «{activeHighlight.quoteFa}»
            </p>
            <button
              type="button"
              onClick={onCloseActiveHighlight}
              aria-label="بستن ویرایش هایلایت"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
              style={{ color: theme.muted }}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {SWATCH_ORDER.map((colorId) => {
                const swatch = HIGHLIGHT_COLORS[colorId];
                const selected = activeHighlight.color === colorId;
                return (
                  <button
                    key={colorId}
                    type="button"
                    onClick={() => onUpdateActiveHighlightColor(colorId)}
                    aria-label={`تغییر رنگ به ${swatch.labelFa}`}
                    className="flex h-8 w-8 items-center justify-center rounded-full border-2"
                    style={{
                      backgroundColor: swatch.swatch,
                      borderColor: selected ? theme.ink : 'transparent',
                    }}
                  >
                    {selected && <Check className="h-3.5 w-3.5 text-[#080808]" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onDeleteActiveHighlight}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-bold text-rose-400 hover:opacity-80"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>حذف</span>
            </button>
          </div>

          <textarea
            rows={2}
            value={activeHighlightNoteDraft}
            onChange={(e) => onChangeActiveHighlightNoteDraft(e.target.value)}
            placeholder="یادداشت شخصی..."
            className="mt-3 w-full rounded-xl border p-2.5 text-xs leading-relaxed focus:outline-none"
            style={{
              backgroundColor: theme.bg,
              borderColor: theme.border,
              color: theme.ink,
            }}
          />

          <div className="mt-2.5 flex justify-end">
            <button
              type="button"
              onClick={onSaveActiveHighlightNote}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 text-xs font-black"
              style={{ backgroundColor: theme.accent, color: theme.accentInk }}
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>ذخیره تغییرات</span>
            </button>
          </div>
        </div>
      )}

      {/* Accessible Footnote / Endnote Popover */}
      {activeNote && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label={`پانوشت ${formatNoteMarkerLabel(activeNote)}`}
          className="fixed inset-x-4 bottom-20 z-30 mx-auto max-w-lg rounded-2xl border p-4 shadow-2xl md:bottom-16"
          style={{
            backgroundColor: theme.surface,
            borderColor: theme.accent,
            color: theme.ink,
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="inline-flex min-h-[26px] min-w-[26px] shrink-0 items-center justify-center rounded-lg px-2 text-xs font-black"
                style={{ backgroundColor: theme.accent, color: theme.accentInk }}
              >
                <bdi dir={activeNote.numberingSystem === 'latin' ? 'ltr' : 'rtl'}>
                  {formatNoteMarkerLabel(activeNote)}
                </bdi>
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-bold" style={{ color: theme.muted }}>
                  {activeNote.kind === 'endnote' ? 'پی‌نوشت' : 'پانوشت'}
                </p>
                {activeNote.titleFa && (
                  <h4 className="truncate text-xs font-black" style={{ color: theme.ink }}>
                    {activeNote.titleFa}
                  </h4>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onCloseNotePopover}
              aria-label="بستن پانوشت"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-opacity hover:opacity-80"
              style={{ borderColor: theme.border, color: theme.muted }}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div
            className="mt-3 max-h-[38vh] space-y-2.5 overflow-y-auto overscroll-contain text-xs leading-7 md:text-sm md:leading-7"
            style={{ color: theme.ink }}
          >
            {activeNote.paragraphsFa.map((para, pIdx) => (
              <p key={`${activeNote.id}-pop-${pIdx}`}>
                {splitMixedDirectionRuns(para).map((run, rIdx) =>
                  run.isLtr ? (
                    <bdi
                      key={`${activeNote.id}-pop-${pIdx}-ltr-${rIdx}`}
                      dir="ltr"
                      className="font-en inline"
                      style={{ unicodeBidi: 'isolate' }}
                    >
                      {run.text}
                    </bdi>
                  ) : (
                    <Fragment key={`${activeNote.id}-pop-${pIdx}-rtl-${rIdx}`}>{run.text}</Fragment>
                  )
                )}
              </p>
            ))}
          </div>

          <div
            className="mt-3.5 flex items-center justify-between gap-2 border-t pt-3"
            style={{ borderColor: theme.border }}
          >
            <button
              type="button"
              onClick={onOpenFullEndnote}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-opacity hover:opacity-85"
              style={{
                borderColor: theme.border,
                backgroundColor: theme.surfaceElevated,
                color: theme.ink,
              }}
            >
              <BookMarked
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: theme.accent }}
                aria-hidden="true"
              />
              <span>مشاهده در بخش پانوشت‌ها</span>
            </button>

            <button
              type="button"
              onClick={onCloseNotePopover}
              className="inline-flex min-h-[38px] items-center rounded-full px-3.5 text-xs font-bold"
              style={{ color: theme.muted }}
            >
              بستن
            </button>
          </div>
        </div>
      )}

      {/* Floating Return-to-Original-Reading-Position Action (when navigated to an endnotes chapter) */}
      {noteReturnOrigin &&
        !studyDrawerOpen &&
        !activeNotePopover &&
        activeChapterId !== noteReturnOrigin.chapterId && (
          <div className="fixed bottom-16 left-1/2 z-30 -translate-x-1/2 md:bottom-14">
            <button
              type="button"
              onClick={onReturnToNoteOrigin}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-full border px-4 text-xs font-black shadow-xl transition-transform hover:scale-[1.02]"
              style={{
                backgroundColor: theme.accent,
                borderColor: theme.accent,
                color: theme.accentInk,
              }}
            >
              <CornerUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>بازگشت به متن اصلی (پانوشت {noteReturnOrigin.noteLabelFa})</span>
            </button>
          </div>
        )}

      {/* Subtle Reader Status Toast */}
      {readerToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 left-1/2 z-30 -translate-x-1/2 rounded-full border px-4 py-2 text-xs font-bold shadow-lg"
          style={{
            backgroundColor: theme.surfaceElevated,
            borderColor: theme.accent,
            color: theme.ink,
          }}
        >
          {readerToast}
        </div>
      )}
    </>
  );
}
