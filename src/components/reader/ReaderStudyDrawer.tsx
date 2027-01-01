import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookMarked,
  Check,
  CornerUpRight,
  Download,
  Highlighter,
  List,
  Lock,
  PencilLine,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { normalizeSearchText, toPersianDigits } from '../../utils/catalog';
import {
  HIGHLIGHT_COLORS,
  formatChapterBadgeFa,
  formatNoteMarkerLabel,
  searchBookChapters,
  splitMixedDirectionRuns,
  type BookChapter,
  type BookNote,
  type NoteBacklinkLocation,
  type ReaderBookmark,
  type ReaderHighlight,
  type ResolvedThemeTokens,
} from '../../utils/reader';

export type StudyDrawerTab = 'toc' | 'search' | 'notes' | 'endnotes';

const SEARCH_DEBOUNCE_MS = 180;

interface ReaderStudyDrawerProps {
  open: boolean;
  initialTab?: StudyDrawerTab;
  bookTitleFa: string;
  pdfUrl?: string;
  chapters: BookChapter[];
  activeChapterId: string;
  unlocked: boolean;
  bookmarks: ReaderBookmark[];
  highlights: ReaderHighlight[];
  bookNotes?: BookNote[];
  noteBacklinks?: ReadonlyMap<string, NoteBacklinkLocation>;
  focusedNoteId?: string | null;
  hasReturnOrigin?: boolean;
  onReturnToOrigin?: () => void;
  theme: ResolvedThemeTokens;
  searchQuery: string;
  onChangeSearchQuery: (q: string) => void;
  onSelectChapter: (chapterId: string) => void;
  onJumpToPassage: (chapterId: string, blockId: string, highlightQuery?: string) => void;
  onRemoveBookmark: (bookmarkId: string) => void;
  onUpdateHighlightNote: (highlightId: string, noteFa: string) => void;
  onRemoveHighlight: (highlightId: string) => void;
  onClose: () => void;
}

function renderMixedText(text: string, prefix: string) {
  const runs = splitMixedDirectionRuns(text);
  if (runs.length === 1 && !runs[0].isLtr) return text;
  return runs.map((run, idx) =>
    run.isLtr ? (
      <bdi
        key={`${prefix}-${idx}`}
        dir="ltr"
        className="font-en inline"
        style={{ unicodeBidi: 'isolate' }}
      >
        {run.text}
      </bdi>
    ) : (
      <Fragment key={`${prefix}-${idx}`}>{run.text}</Fragment>
    )
  );
}

export function ReaderStudyDrawer({
  open,
  initialTab = 'toc',
  bookTitleFa,
  pdfUrl,
  chapters,
  activeChapterId,
  unlocked,
  bookmarks,
  highlights,
  bookNotes = [],
  noteBacklinks,
  focusedNoteId = null,
  hasReturnOrigin = false,
  onReturnToOrigin,
  theme,
  searchQuery,
  onChangeSearchQuery,
  onSelectChapter,
  onJumpToPassage,
  onRemoveBookmark,
  onUpdateHighlightNote,
  onRemoveHighlight,
  onClose,
}: ReaderStudyDrawerProps) {
  const hasBookNotes = bookNotes.length > 0;
  const resolvedInitialTab: StudyDrawerTab =
    initialTab === 'endnotes' && !hasBookNotes ? 'toc' : initialTab;

  const [tab, setTab] = useState<StudyDrawerTab>(resolvedInitialTab);
  const [notesFilter, setNotesFilter] = useState<'all' | 'bookmarks' | 'highlights'>('all');
  const [editingHighlightId, setEditingHighlightId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [draftSearchQuery, setDraftSearchQuery] = useState(searchQuery);
  const [endnoteFilterQuery, setEndnoteFilterQuery] = useState('');
  const debounceTimerRef = useRef<number | null>(null);

  // Sync external searchQuery changes (e.g., reset when switching books)
  useEffect(() => {
    setDraftSearchQuery(searchQuery);
  }, [searchQuery]);

  // Debounce in-book search updates for smooth typing on 200,000+ word manuscripts
  useEffect(() => {
    if (draftSearchQuery === searchQuery) return;
    if (draftSearchQuery.trim().length === 0) {
      onChangeSearchQuery('');
      return;
    }
    debounceTimerRef.current = window.setTimeout(() => {
      onChangeSearchQuery(draftSearchQuery);
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [draftSearchQuery, onChangeSearchQuery, searchQuery]);

  // Auto-scroll focused endnote into view when opened from a footnote popover
  useEffect(() => {
    if (!open || tab !== 'endnotes' || !focusedNoteId) return;
    const raf = window.requestAnimationFrame(() => {
      const el = document.getElementById(`study-endnote-${focusedNoteId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [open, tab, focusedNoteId]);

  const chapterTitleMap = useMemo(
    () =>
      new Map(
        chapters.map((c) => [c.id, `${formatChapterBadgeFa(c)} · ${c.titleFa}`])
      ),
    [chapters]
  );

  const searchHits = useMemo(
    () => searchBookChapters(chapters, searchQuery, unlocked),
    [chapters, searchQuery, unlocked]
  );

  const filteredEndnotes = useMemo(() => {
    const q = normalizeSearchText(endnoteFilterQuery);
    if (!q) return bookNotes;
    return bookNotes.filter((note) => {
      const marker = formatNoteMarkerLabel(note);
      const haystack = normalizeSearchText(
        [
          marker,
          String(note.number),
          note.titleFa ?? '',
          ...note.paragraphsFa,
        ].join(' ')
      );
      return haystack.includes(q);
    });
  }, [bookNotes, endnoteFilterQuery]);

  if (!open) return null;

  const totalStudyItems = bookmarks.length + highlights.length;
  const canDownloadPdf = Boolean(pdfUrl) && unlocked;

  const drawerTabs = [
    { id: 'toc' as const, label: 'فهرست', icon: List },
    { id: 'search' as const, label: 'جستجو', icon: Search },
    {
      id: 'notes' as const,
      label: totalStudyItems > 0 ? `یادداشت (${toPersianDigits(totalStudyItems)})` : 'یادداشت‌ها',
      icon: Highlighter,
    },
    ...(hasBookNotes
      ? [
          {
            id: 'endnotes' as const,
            label: `پانوشت (${toPersianDigits(bookNotes.length)})`,
            icon: BookMarked,
          },
        ]
      : []),
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex justify-start"
      role="dialog"
      aria-modal="true"
      aria-label="فهرست، جستجو و یادداشت‌های کتاب"
    >
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/55 backdrop-blur-xs"
      />

      {/* Drawer Panel (starts on right side in RTL) */}
      <div
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l shadow-2xl"
        style={{
          backgroundColor: theme.surface,
          color: theme.ink,
          borderColor: theme.border,
        }}
      >
        {/* Header */}
        <div
          className="flex shrink-0 items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: theme.border }}
        >
          <div className="min-w-0">
            <p className="text-[11px] font-medium" style={{ color: theme.muted }}>
              فهرست و ابزارهای مطالعه
            </p>
            <h3 className="truncate text-sm font-black">{bookTitleFa}</h3>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {canDownloadPdf && pdfUrl && (
              <a
                href={pdfUrl}
                download={`${bookTitleFa}.pdf`}
                aria-label="دانلود نسخه PDF کتاب"
                title="دانلود نسخه PDF کتاب"
                className="flex h-10 w-10 items-center justify-center rounded-full border transition-opacity hover:opacity-80"
                style={{ borderColor: theme.border, color: theme.ink }}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="بستن پنل فهرست"
              className="flex h-10 w-10 items-center justify-center rounded-full border transition-opacity hover:opacity-80"
              style={{ borderColor: theme.border, color: theme.muted }}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Clean Functional Tabs (3 tabs normally, 4 when structured book notes exist) */}
        <div
          role="tablist"
          aria-label="بخش‌های پنل مطالعه"
          className={`grid shrink-0 gap-1.5 border-b px-4 py-2.5 ${
            hasBookNotes ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
          }`}
          style={{ borderColor: theme.border }}
        >
          {drawerTabs.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(id)}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-bold whitespace-nowrap transition-colors"
                style={{
                  borderColor: active ? theme.accent : 'transparent',
                  backgroundColor: active ? theme.accentSoft : theme.surfaceElevated,
                  color: active ? theme.ink : theme.muted,
                }}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {/* TAB 1: TABLE OF CONTENTS */}
          {tab === 'toc' && (
            <div className="space-y-2">
              {chapters.map((chapter) => {
                const isActive = chapter.id === activeChapterId;
                const isLocked = !unlocked && !chapter.isSample;
                return (
                  <button
                    key={chapter.id}
                    type="button"
                    onClick={() => {
                      onSelectChapter(chapter.id);
                      onClose();
                    }}
                    className="flex w-full items-start justify-between gap-3 rounded-xl border p-3.5 text-right transition-colors"
                    style={{
                      borderColor: isActive ? theme.accent : theme.border,
                      backgroundColor: isActive ? theme.accentSoft : theme.surfaceElevated,
                      opacity: isLocked ? 0.78 : 1,
                    }}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="tabular-fa text-[11px] font-medium" style={{ color: theme.muted }}>
                        {formatChapterBadgeFa(chapter)} · {toPersianDigits(chapter.readingMinutes)} دقیقه مطالعه
                        {!unlocked && (
                          <>
                            {' '}
                            ·{' '}
                            <span style={{ color: chapter.isSample ? theme.accent : theme.muted }}>
                              {chapter.isSample ? 'نمونه رایگان' : 'نسخه کامل'}
                            </span>
                          </>
                        )}
                      </p>
                      <p className="text-sm font-black leading-snug">{chapter.titleFa}</p>
                      <p className="line-clamp-1 text-xs" style={{ color: theme.muted }}>
                        {chapter.subtitleFa}
                      </p>
                    </div>
                    {isLocked && (
                      <Lock
                        className="mt-1 h-4 w-4 shrink-0"
                        style={{ color: theme.muted }}
                        aria-label="فصل قفل‌شده"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* TAB 2: IN-BOOK PERSIAN SEARCH (DEBOUNCED) */}
          {tab === 'search' && (
            <div className="space-y-4">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2"
                  style={{ color: theme.muted }}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={draftSearchQuery}
                  onChange={(e) => setDraftSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (debounceTimerRef.current !== null) {
                        window.clearTimeout(debounceTimerRef.current);
                        debounceTimerRef.current = null;
                      }
                      onChangeSearchQuery(draftSearchQuery);
                    }
                  }}
                  placeholder="عبارت یا واژه‌ای در متن کتاب بنویس..."
                  aria-label="جستجو در متن کتاب"
                  className="min-h-[44px] w-full rounded-xl border pr-10 pl-10 text-sm focus:outline-none"
                  style={{
                    backgroundColor: theme.bg,
                    borderColor: theme.border,
                    color: theme.ink,
                  }}
                />
                {draftSearchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      if (debounceTimerRef.current !== null) {
                        window.clearTimeout(debounceTimerRef.current);
                        debounceTimerRef.current = null;
                      }
                      setDraftSearchQuery('');
                      onChangeSearchQuery('');
                    }}
                    aria-label="پاک کردن جستجو"
                    className="absolute top-1/2 left-1.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full"
                    style={{ color: theme.muted }}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              {searchQuery.trim().length < 2 ? (
                <p className="py-8 text-center text-xs leading-relaxed" style={{ color: theme.muted }}>
                  حداقل دو حرف وارد کن تا در تمام فصل‌های در دسترس این کتاب جستجو شود.
                </p>
              ) : searchHits.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-sm font-bold">نتیجه‌ای پیدا نشد.</p>
                  <p className="mt-1 text-xs" style={{ color: theme.muted }}>
                    عبارت دیگری امتحان کن{!unlocked ? ' (جستجو روی فصل‌های نمونه رایگان انجام می‌شود)' : ''}.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <p className="tabular-fa text-xs font-medium" style={{ color: theme.muted }}>
                    {toPersianDigits(searchHits.length)} نتیجه در کتاب پیدا شد
                  </p>
                  {searchHits.map((hit, idx) => (
                    <button
                      key={`${hit.chapterId}-${hit.blockId}-${idx}`}
                      type="button"
                      onClick={() => {
                        onJumpToPassage(hit.chapterId, hit.blockId, searchQuery);
                        onClose();
                      }}
                      className="block w-full rounded-xl border p-3.5 text-right transition-opacity hover:opacity-90"
                      style={{
                        borderColor: theme.border,
                        backgroundColor: theme.surfaceElevated,
                      }}
                    >
                      <p className="text-[11px] font-bold" style={{ color: theme.accent }}>
                        {formatChapterBadgeFa({
                          index: hit.chapterIndex,
                          titleFa: hit.chapterTitleFa,
                          badgeFa: hit.chapterBadgeFa,
                        })}{' '}
                        · {hit.chapterTitleFa}
                      </p>
                      <p className="mt-1.5 text-xs leading-6" style={{ color: theme.ink }}>
                        {renderMixedText(hit.snippetFa, `hit-${idx}`)}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: BOOKMARKS, HIGHLIGHTS & PERSONAL NOTES */}
          {tab === 'notes' && (
            <div className="space-y-4">
              {/* Filter Segmented Control */}
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'all', label: `همه (${toPersianDigits(totalStudyItems)})` },
                    { id: 'bookmarks', label: `نشانک (${toPersianDigits(bookmarks.length)})` },
                    { id: 'highlights', label: `هایلایت (${toPersianDigits(highlights.length)})` },
                  ] as const
                ).map((item) => {
                  const active = notesFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setNotesFilter(item.id)}
                      className="min-h-[38px] rounded-lg border text-[11px] font-bold transition-colors"
                      style={{
                        borderColor: active ? theme.accent : theme.border,
                        backgroundColor: active ? theme.accentSoft : theme.surfaceElevated,
                        color: active ? theme.ink : theme.muted,
                      }}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {totalStudyItems === 0 ? (
                <div className="space-y-2 py-12 text-center">
                  <p className="text-sm font-bold">هنوز نشانک یا یادداشتی ثبت نکرده‌ای.</p>
                  <p className="mx-auto max-w-xs text-xs leading-relaxed" style={{ color: theme.muted }}>
                    بخشی از متن کتاب را انتخاب کن تا هایلایت و یادداشت اضافه کنی، یا با دکمهٔ نشانک در
                    نوار بالا صفحهٔ فعلی را ذخیره کن.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Bookmarks List */}
                  {(notesFilter === 'all' || notesFilter === 'bookmarks') &&
                    bookmarks.map((bm) => (
                      <div
                        key={bm.id}
                        className="rounded-xl border p-3.5"
                        style={{
                          borderColor: theme.border,
                          backgroundColor: theme.surfaceElevated,
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onJumpToPassage(bm.chapterId, bm.blockId);
                              onClose();
                            }}
                            className="flex-1 text-right"
                          >
                            <p
                              className="inline-flex items-center gap-1.5 text-[11px] font-bold"
                              style={{ color: theme.accent }}
                            >
                              <Bookmark className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                              <span>{chapterTitleMap.get(bm.chapterId) ?? 'نشانک ذخیره‌شده'}</span>
                            </p>
                            <p className="mt-1.5 line-clamp-2 text-xs leading-6" style={{ color: theme.ink }}>
                              {bm.excerptFa}
                            </p>
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveBookmark(bm.id)}
                            aria-label="حذف نشانک"
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-opacity hover:opacity-75"
                            style={{ color: theme.muted }}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}

                  {/* Highlights & Personal Notes List */}
                  {(notesFilter === 'all' || notesFilter === 'highlights') &&
                    highlights.map((hl) => {
                      const swatch = HIGHLIGHT_COLORS[hl.color];
                      const isEditing = editingHighlightId === hl.id;
                      return (
                        <div
                          key={hl.id}
                          className="rounded-xl border p-3.5"
                          style={{
                            borderColor: theme.border,
                            backgroundColor: theme.surfaceElevated,
                          }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onJumpToPassage(hl.chapterId, hl.blockId);
                                onClose();
                              }}
                              className="flex-1 text-right"
                            >
                              <p
                                className="flex items-center gap-2 text-[11px] font-bold"
                                style={{ color: theme.muted }}
                              >
                                <span
                                  aria-hidden="true"
                                  className="inline-block h-2.5 w-2.5 rounded-full"
                                  style={{ backgroundColor: swatch.swatch }}
                                />
                                <span>{chapterTitleMap.get(hl.chapterId) ?? 'هایلایت'}</span>
                              </p>
                              <p
                                className="mt-1.5 rounded-lg px-2.5 py-1.5 text-xs leading-6"
                                style={{
                                  backgroundColor: theme.isDark ? swatch.darkBg : swatch.lightBg,
                                  color: theme.ink,
                                }}
                              >
                                «{hl.quoteFa}»
                              </p>
                            </button>
                            <div className="flex shrink-0 flex-col gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingHighlightId(hl.id);
                                  setEditDraft(hl.noteFa);
                                }}
                                aria-label="ویرایش یادداشت"
                                className="flex h-8 w-8 items-center justify-center rounded-lg transition-opacity hover:opacity-75"
                                style={{ color: theme.muted }}
                              >
                                <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onRemoveHighlight(hl.id)}
                                aria-label="حذف هایلایت"
                                className="flex h-8 w-8 items-center justify-center rounded-lg transition-opacity hover:opacity-75"
                                style={{ color: theme.muted }}
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>

                          {isEditing ? (
                            <div className="mt-2.5 space-y-2">
                              <textarea
                                rows={2}
                                value={editDraft}
                                onChange={(e) => setEditDraft(e.target.value)}
                                placeholder="یادداشت شخصی خودت را اینجا بنویس..."
                                className="w-full rounded-lg border p-2 text-xs leading-relaxed focus:outline-none"
                                style={{
                                  backgroundColor: theme.bg,
                                  borderColor: theme.accent,
                                  color: theme.ink,
                                }}
                              />
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingHighlightId(null)}
                                  className="min-h-[34px] rounded-lg px-3 text-xs font-bold"
                                  style={{ color: theme.muted }}
                                >
                                  انصراف
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onUpdateHighlightNote(hl.id, editDraft.trim());
                                    setEditingHighlightId(null);
                                  }}
                                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-3 text-xs font-black"
                                  style={{
                                    backgroundColor: theme.accent,
                                    color: theme.accentInk,
                                  }}
                                >
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>ذخیره</span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            hl.noteFa && (
                              <p
                                className="mt-2 border-t pt-2 text-xs leading-relaxed"
                                style={{ borderColor: theme.border, color: theme.muted }}
                              >
                                یادداشت: {hl.noteFa}
                              </p>
                            )
                          )}
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: STRUCTURED FOOTNOTES & ENDNOTES */}
          {tab === 'endnotes' && hasBookNotes && (
            <div className="space-y-3.5">
              {hasReturnOrigin && onReturnToOrigin && (
                <button
                  type="button"
                  onClick={() => {
                    onReturnToOrigin();
                    onClose();
                  }}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border px-3.5 text-xs font-black transition-opacity hover:opacity-90"
                  style={{
                    borderColor: theme.accent,
                    backgroundColor: theme.accentSoft,
                    color: theme.ink,
                  }}
                >
                  <CornerUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>بازگشت به محل مطالعه در متن</span>
                </button>
              )}

              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2"
                  style={{ color: theme.muted }}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={endnoteFilterQuery}
                  onChange={(e) => setEndnoteFilterQuery(e.target.value)}
                  placeholder="فیلتر پانوشت با شماره یا متن..."
                  aria-label="فیلتر پانوشت‌ها"
                  className="min-h-[42px] w-full rounded-xl border pr-10 pl-10 text-xs focus:outline-none"
                  style={{
                    backgroundColor: theme.bg,
                    borderColor: theme.border,
                    color: theme.ink,
                  }}
                />
                {endnoteFilterQuery && (
                  <button
                    type="button"
                    onClick={() => setEndnoteFilterQuery('')}
                    aria-label="پاک کردن فیلتر پانوشت"
                    className="absolute top-1/2 left-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full"
                    style={{ color: theme.muted }}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <p className="tabular-fa text-[11px] font-medium" style={{ color: theme.muted }}>
                نمایش {toPersianDigits(filteredEndnotes.length)} از {toPersianDigits(bookNotes.length)} پانوشت
              </p>

              {filteredEndnotes.length === 0 ? (
                <p className="py-10 text-center text-xs" style={{ color: theme.muted }}>
                  پانوشتی مطابق این عبارت پیدا نشد.
                </p>
              ) : (
                <div className="space-y-3">
                  {filteredEndnotes.map((note) => {
                    const marker = formatNoteMarkerLabel(note);
                    const isFocused = focusedNoteId === note.id;
                    const backlink = noteBacklinks?.get(note.id);
                    const canReturnHere =
                      (isFocused && hasReturnOrigin && Boolean(onReturnToOrigin)) ||
                      Boolean(backlink);

                    return (
                      <article
                        key={note.id}
                        id={`study-endnote-${note.id}`}
                        className="rounded-xl border p-3.5 transition-colors"
                        style={{
                          borderColor: isFocused ? theme.accent : theme.border,
                          backgroundColor: isFocused ? theme.accentSoft : theme.surfaceElevated,
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className="inline-flex min-h-[24px] min-w-[24px] items-center justify-center rounded-md px-1.5 text-xs font-black"
                              style={{
                                backgroundColor: theme.accent,
                                color: theme.accentInk,
                              }}
                            >
                              <bdi dir={note.numberingSystem === 'latin' ? 'ltr' : 'rtl'}>
                                {marker}
                              </bdi>
                            </span>
                            {note.titleFa && (
                              <h4 className="text-xs font-black" style={{ color: theme.ink }}>
                                {renderMixedText(note.titleFa, `en-title-${note.id}`)}
                              </h4>
                            )}
                          </div>

                          {canReturnHere && (
                            <button
                              type="button"
                              onClick={() => {
                                if (isFocused && hasReturnOrigin && onReturnToOrigin) {
                                  onReturnToOrigin();
                                } else if (backlink) {
                                  onJumpToPassage(backlink.chapterId, backlink.blockId);
                                }
                                onClose();
                              }}
                              className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold transition-opacity hover:opacity-80"
                              style={{
                                borderColor: theme.border,
                                color: theme.accent,
                              }}
                            >
                              <CornerUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>بازگشت به متن</span>
                            </button>
                          )}
                        </div>

                        <div
                          className="mt-2.5 space-y-2 text-xs leading-6"
                          style={{ color: theme.ink }}
                        >
                          {note.paragraphsFa.map((para, pIdx) => (
                            <p key={`${note.id}-p-${pIdx}`}>
                              {renderMixedText(para, `en-${note.id}-p-${pIdx}`)}
                            </p>
                          ))}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
