import type {
  HighlightColorId,
  ReaderFontId,
  ReaderMeasure,
  ReaderPreferences,
  ReaderThemePreset,
  ResolvedThemeTokens,
} from './types';

const READER_FONTS_LINK_ID = 'levelup-reader-fonts';
const READER_FONTS_STYLESHEET_URL =
  'https://fonts.googleapis.com/css2?family=Amiri:ital,wght@0,400;0,700;1,400&family=Noto+Naskh+Arabic:wght@400;500;700&family=Rubik:wght@400;500;700&display=swap';

/**
 * Lazily injects the reader-only Google Fonts stylesheet (Amiri, Noto Naskh Arabic, Rubik)
 * into `<head>` the first time a book is opened. Idempotent and safe in SSR/Node.
 */
export function ensureReaderFontsLoaded(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById(READER_FONTS_LINK_ID)) return;
  const link = document.createElement('link');
  link.id = READER_FONTS_LINK_ID;
  link.rel = 'stylesheet';
  link.href = READER_FONTS_STYLESHEET_URL;
  document.head.appendChild(link);
}

export const READER_FONT_OPTIONS: Array<{
  id: ReaderFontId;
  labelFa: string;
  subtitleFa: string;
  cssFamily: string;
}> = [
  {
    id: 'vazirmatn',
    labelFa: 'وزیرمتن',
    subtitleFa: 'مدرن و شفاف',
    cssFamily: "'Vazirmatn', 'Tahoma', system-ui, sans-serif",
  },
  {
    id: 'amiri',
    labelFa: 'امیری',
    subtitleFa: 'نسخ ادبی و کتابی',
    cssFamily: "'Amiri', 'Vazirmatn', Georgia, serif",
  },
  {
    id: 'noto-naskh',
    labelFa: 'نوتو نسخ',
    subtitleFa: 'چاپی و خوانا',
    cssFamily: "'Noto Naskh Arabic', 'Vazirmatn', serif",
  },
  {
    id: 'rubik',
    labelFa: 'روبیک',
    subtitleFa: 'نرم و معاصر',
    cssFamily: "'Rubik', 'Vazirmatn', system-ui, sans-serif",
  },
];

export const READER_THEME_PRESETS: Array<{
  id: Exclude<ReaderThemePreset, 'custom'>;
  labelFa: string;
  bg: string;
  surface: string;
  surfaceElevated: string;
  ink: string;
  muted: string;
  border: string;
  accent: string;
  accentInk: string;
  isDark: boolean;
}> = [
  {
    id: 'obsidian',
    labelFa: 'شبِ آبسیدین',
    bg: '#0B0B0A',
    surface: '#141412',
    surfaceElevated: '#1C1C19',
    ink: '#ECEBE6',
    muted: '#9A9890',
    border: 'rgba(236, 235, 230, 0.14)',
    accent: '#FFD400',
    accentInk: '#080808',
    isDark: true,
  },
  {
    id: 'sepia',
    labelFa: 'کاغذ گرم',
    bg: '#F5EFE2',
    surface: '#EBE3D2',
    surfaceElevated: '#E2D8C3',
    ink: '#2B241B',
    muted: '#6D604E',
    border: 'rgba(43, 36, 27, 0.14)',
    accent: '#9A6B16',
    accentInk: '#FBF9F5',
    isDark: false,
  },
  {
    id: 'paper',
    labelFa: 'روزِ روشن',
    bg: '#FBFBF9',
    surface: '#F2F1EC',
    surfaceElevated: '#E8E6DF',
    ink: '#171717',
    muted: '#666660',
    border: 'rgba(23, 23, 23, 0.12)',
    accent: '#A16207',
    accentInk: '#FFFFFF',
    isDark: false,
  },
  {
    id: 'slate',
    labelFa: 'سرمه‌ای آرام',
    bg: '#11161D',
    surface: '#18202A',
    surfaceElevated: '#212B38',
    ink: '#E2E8F0',
    muted: '#94A3B8',
    border: 'rgba(226, 232, 240, 0.14)',
    accent: '#F5B700',
    accentInk: '#0B1016',
    isDark: true,
  },
];

export const HIGHLIGHT_COLORS: Record<
  HighlightColorId,
  {
    labelFa: string;
    swatch: string;
    darkBg: string;
    lightBg: string;
    border: string;
  }
> = {
  gold: {
    labelFa: 'طلایی',
    swatch: '#FFD400',
    darkBg: 'rgba(255, 212, 0, 0.24)',
    lightBg: 'rgba(255, 212, 0, 0.36)',
    border: '#D9A700',
  },
  sage: {
    labelFa: 'سبز',
    swatch: '#34D399',
    darkBg: 'rgba(52, 211, 153, 0.22)',
    lightBg: 'rgba(52, 211, 153, 0.30)',
    border: '#10B981',
  },
  sky: {
    labelFa: 'آبی',
    swatch: '#60A5FA',
    darkBg: 'rgba(96, 165, 250, 0.24)',
    lightBg: 'rgba(96, 165, 250, 0.30)',
    border: '#3B82F6',
  },
  rose: {
    labelFa: 'مرجانی',
    swatch: '#FB7185',
    darkBg: 'rgba(251, 113, 133, 0.24)',
    lightBg: 'rgba(251, 113, 133, 0.30)',
    border: '#F43F5E',
  },
};

export const MEASURE_WIDTH_PX: Record<ReaderMeasure, number> = {
  narrow: 560,
  standard: 680,
  wide: 840,
};

export const DEFAULT_READER_PREFS: ReaderPreferences = {
  fontFamily: 'vazirmatn',
  fontSizePx: 18,
  lineHeight: 1.85,
  measure: 'standard',
  textAlign: 'right',
  layoutMode: 'scroll',
  themePreset: 'obsidian',
  customColors: {
    background: '#161412',
    text: '#F2ECE1',
    accent: '#FFD400',
  },
  brightness: 1,
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function isValidHexColor(hex: string): boolean {
  return HEX_COLOR_RE.test(hex);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = isValidHexColor(hex) ? hex.slice(1) : '000000';
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixHex(baseHex: string, mixWithHex: string, weight: number): string {
  const [r1, g1, b1] = hexToRgb(baseHex);
  const [r2, g2, b2] = hexToRgb(mixWithHex);
  const w = Math.max(0, Math.min(1, weight));
  return rgbToHex(r1 + (r2 - r1) * w, g1 + (g2 - g1) * w, b1 + (b2 - b1) * w);
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function computeContrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function getFontCssFamily(fontId: ReaderFontId): string {
  return (
    READER_FONT_OPTIONS.find((f) => f.id === fontId)?.cssFamily ??
    READER_FONT_OPTIONS[0].cssFamily
  );
}

export function resolveReaderTheme(prefs: ReaderPreferences): ResolvedThemeTokens {
  if (prefs.themePreset !== 'custom') {
    const preset =
      READER_THEME_PRESETS.find((t) => t.id === prefs.themePreset) ?? READER_THEME_PRESETS[0];
    const [ar, ag, ab] = hexToRgb(preset.accent);
    return {
      bg: preset.bg,
      surface: preset.surface,
      surfaceElevated: preset.surfaceElevated,
      ink: preset.ink,
      muted: preset.muted,
      border: preset.border,
      accent: preset.accent,
      accentInk: preset.accentInk,
      accentSoft: `rgba(${ar}, ${ag}, ${ab}, 0.16)`,
      isDark: preset.isDark,
      contrastRatio: computeContrastRatio(preset.bg, preset.ink),
    };
  }

  const bg = isValidHexColor(prefs.customColors.background)
    ? prefs.customColors.background
    : DEFAULT_READER_PREFS.customColors.background;
  const ink = isValidHexColor(prefs.customColors.text)
    ? prefs.customColors.text
    : DEFAULT_READER_PREFS.customColors.text;
  const accent = isValidHexColor(prefs.customColors.accent)
    ? prefs.customColors.accent
    : DEFAULT_READER_PREFS.customColors.accent;

  const isDark = relativeLuminance(bg) < 0.35;
  const surface = mixHex(bg, isDark ? '#FFFFFF' : '#000000', isDark ? 0.06 : 0.05);
  const surfaceElevated = mixHex(bg, isDark ? '#FFFFFF' : '#000000', isDark ? 0.11 : 0.09);
  const muted = mixHex(ink, bg, 0.38);
  const [ir, ig, ib] = hexToRgb(ink);
  const [ar, ag, ab] = hexToRgb(accent);
  const accentInk = relativeLuminance(accent) > 0.42 ? '#080808' : '#FFFFFF';

  return {
    bg,
    surface,
    surfaceElevated,
    ink,
    muted,
    border: `rgba(${ir}, ${ig}, ${ib}, 0.16)`,
    accent,
    accentInk,
    accentSoft: `rgba(${ar}, ${ag}, ${ab}, 0.18)`,
    isDark,
    contrastRatio: computeContrastRatio(bg, ink),
  };
}
