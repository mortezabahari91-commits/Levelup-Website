import { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  Download,
  Highlighter,
  List,
  Lock,
  PencilLine,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { toPersianDigits } from '../../utils/catalog';
import {
  HIGHLIGHT_COLORS,
  searchBookChapters,
  type BookChapter,
  type ReaderBookmark,
  type ReaderHighlight,
  type ResolvedThemeTokens,
} from '../../utils/reader';

export type StudyDrawerTab = 'toc' | 'search' | 'notes';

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
  const [tab, setTab] = useState<StudyDrawerTab>(initialTab);
  const [notesFilter, setNotesFilter] = useState<'all' | 'bookmarks' | 'highlights'>('all');
  const [editingHighlightId, setEditingHighlightId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  const chapterTitleMap = useMemo(
    () =>
      new Map(
        chapters.map((c) => [
          c.id,
          c.index === 0
            ? `پیش‌گفتار · ${c.titleFa}`
            : `فصل ${toPersianDigits(c.index)} · ${c.titleFa}`,
        ])
      ),
    [chapters]
  );

  const searchHits = useMemo(
    () => searchBookChapters(chapters, searchQuery, unlocked),
    [chapters, searchQuery, unlocked]
  );

  if (!open) return null;

  const totalStudyItems = bookmarks.length + highlights.length;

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
            {pdfUrl && (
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

        {/* 3 Clean Functional Tabs */}
        <div
          role="tablist"
          aria-label="بخش‌های پنل مطالعه"
          className="grid shrink-0 grid-cols-3 gap-1.5 border-b px-4 py-2.5"
          style={{ borderColor: theme.border }}
        >
          {(
            [
              { id: 'toc', label: 'فهرست', icon: List },
              { id: 'search', label: 'جستجو', icon: Search },
              {
                id: 'notes',
                label: totalStudyItems > 0 ? `یادداشت (${toPersianDigits(totalStudyItems)})` : 'یادداشت‌ها',
                icon: Highlighter,
              },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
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
                const chapterIndexStr = toPersianDigits(String(chapter.index).padStart(2, '0'));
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
                        {(() => {
                          const numberedMatch = chapter.titleFa.match(/^فصل\s+([۰-۹0-9]+)/);
                          if (chapter.index === 0) return 'پیش‌گفتار';
                          if (/^مقدمه/.test(chapter.titleFa)) return 'مقدمه';
                          if (/^جمع‌بندی/.test(chapter.titleFa)) return 'جمع‌بندی';
                          if (numberedMatch) return `فصل ${toPersianDigits(numberedMatch[1])}`;
                          return `فصل ${chapterIndexStr}`;
                        })()}{' '}
                        · {toPersianDigits(chapter.readingMinutes)} دقیقه مطالعه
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

          {/* TAB 2: IN-BOOK PERSIAN SEARCH */}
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
                  value={searchQuery}
                  onChange={(e) => onChangeSearchQuery(e.target.value)}
                  placeholder="عبارت یا واژه‌ای در متن کتاب بنویس..."
                  aria-label="جستجو در متن کتاب"
                  className="min-h-[44px] w-full rounded-xl border pr-10 pl-10 text-sm focus:outline-none"
                  style={{
                    backgroundColor: theme.bg,
                    borderColor: theme.border,
                    color: theme.ink,
                  }}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => onChangeSearchQuery('')}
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
                        {hit.chapterIndex === 0
                          ? 'پیش‌گفتار'
                          : `فصل ${toPersianDigits(hit.chapterIndex)}`}{' '}
                        · {hit.chapterTitleFa}
                      </p>
                      <p className="mt-1.5 text-xs leading-6" style={{ color: theme.ink }}>
                        {hit.snippetFa}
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
        </div>
      </div>
    </div>
  );
}
