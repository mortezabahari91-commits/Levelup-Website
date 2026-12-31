import type { Product, ProductFormat } from '../data/catalog';

export type SortMode = 'featured' | 'price-asc' | 'price-desc';
export type AccessFilter = 'all' | 'free' | 'paid';

export interface CatalogFilterState {
  speakerId: string; // 'all' or speaker id
  format: ProductFormat | 'all';
  access?: AccessFilter;
  query: string;
  sortBy: SortMode;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface CheckoutFormInput {
  fullName: string;
  contact: string;
  email: string;
}

export interface OrderRecord {
  orderCode: string;
  fullName: string;
  contact: string;
  email: string;
  items: Array<{ productId: string; titleFa: string; quantity: number; priceToman: number }>;
  totalToman: number;
  createdAt: string;
}

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const PERSIAN_DIGIT_MAP: Record<string, string> = {
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
};

export const MAX_CART_ITEM_QTY = 99;

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

export function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[يیى]/g, 'ی')
    .replace(/[كک]/g, 'ک')
    .replace(/[ةۀ]/g, 'ه')
    .replace(/[أإآ]/g, 'ا')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[۰-۹٠-٩]/g, (ch) => PERSIAN_DIGIT_MAP[ch] ?? ch)
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatToman(amount: number): string {
  if (!Number.isFinite(amount)) return toPersianDigits(0);
  const formatted = Math.max(0, Math.round(amount)).toLocaleString('en-US').replace(/,/g, '٬');
  return toPersianDigits(formatted);
}

export function filterProducts(
  products: Product[],
  filter: CatalogFilterState,
  speakerLookup?: Record<string, { nameFa: string; nameEn: string }>
): Product[] {
  const q = normalizeSearchText(filter.query);

  const access = filter.access ?? 'all';
  const filtered = products.filter((p) => {
    if (filter.speakerId !== 'all' && p.speakerId !== filter.speakerId) {
      return false;
    }
    if (filter.format !== 'all' && p.format !== filter.format) {
      return false;
    }
    if (access === 'free' && p.priceToman !== 0) {
      return false;
    }
    if (access === 'paid' && p.priceToman === 0) {
      return false;
    }
    if (q) {
      const sp = speakerLookup?.[p.speakerId];
      const haystack = normalizeSearchText(
        [
          p.titleFa,
          p.titleEn,
          p.subtitleFa,
          p.descriptionFa,
          p.formatLabelFa,
          sp?.nameFa ?? '',
          sp?.nameEn ?? '',
        ].join(' ')
      );
      if (!haystack.includes(q)) {
        return false;
      }
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (filter.sortBy === 'price-asc') return a.priceToman - b.priceToman;
    if (filter.sortBy === 'price-desc') return b.priceToman - a.priceToman;
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    return 0;
  });
}

export function addToCart(cart: CartItem[], productId: string): CartItem[] {
  const existing = cart.find((item) => item.productId === productId);
  if (existing) {
    return cart.map((item) =>
      item.productId === productId
        ? { ...item, quantity: Math.min(MAX_CART_ITEM_QTY, item.quantity + 1) }
        : item
    );
  }
  return [...cart, { productId, quantity: 1 }];
}

export function updateCartQty(cart: CartItem[], productId: string, delta: number): CartItem[] {
  if (!Number.isFinite(delta)) return cart;
  return cart
    .map((item) =>
      item.productId === productId
        ? { ...item, quantity: Math.min(MAX_CART_ITEM_QTY, item.quantity + Math.trunc(delta)) }
        : item
    )
    .filter((item) => item.quantity > 0);
}

export function removeFromCart(cart: CartItem[], productId: string): CartItem[] {
  return cart.filter((item) => item.productId !== productId);
}

export function calculateCartCount(cart: CartItem[]): number {
  return cart.reduce((sum, item) => sum + item.quantity, 0);
}

export function calculateCartTotal(cart: CartItem[], products: Product[]): number {
  const priceMap = new Map(products.map((p) => [p.id, p.priceToman]));
  return cart.reduce((sum, item) => sum + (priceMap.get(item.productId) ?? 0) * item.quantity, 0);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(raw: string): { ok: boolean; normalized: string; error?: string } {
  const normalized = raw.trim().toLowerCase();
  if (!normalized) {
    return { ok: false, normalized, error: 'لطفاً آدرس ایمیلت رو وارد کن.' };
  }
  if (!EMAIL_RE.test(normalized)) {
    return { ok: false, normalized, error: 'فرمت ایمیل معتبر نیست؛ دوباره بررسی کن.' };
  }
  return { ok: true, normalized };
}

const IRAN_MOBILE_RE = /^(?:0|\+?98)9\d{9}$/;
const TELEGRAM_HANDLE_RE = /^@[a-zA-Z][a-zA-Z0-9_]{3,31}$/;

export function normalizeDigits(input: string): string {
  return input.replace(/[۰-۹٠-٩]/g, (ch) => PERSIAN_DIGIT_MAP[ch] ?? ch);
}

export function isValidContact(raw: string): boolean {
  const normalized = normalizeDigits(raw).trim();
  if (!normalized) return false;
  if (TELEGRAM_HANDLE_RE.test(normalized)) return true;
  const compactPhone = normalized.replace(/[\s\-().]/g, '');
  return IRAN_MOBILE_RE.test(compactPhone);
}

export function validateCheckout(input: CheckoutFormInput): {
  ok: boolean;
  errors: Partial<Record<keyof CheckoutFormInput, string>>;
} {
  const errors: Partial<Record<keyof CheckoutFormInput, string>> = {};
  const trimmedName = input.fullName.trim();
  const letterCount = trimmedName.match(/\p{L}/gu)?.length ?? 0;
  if (trimmedName.length < 2 || letterCount < 2) {
    errors.fullName = 'لطفاً نام و نام خانوادگی معتبر (حداقل ۲ حرف) وارد کن.';
  }
  if (!isValidContact(input.contact)) {
    errors.contact = 'شماره موبایل معتبر (مثل ۰۹۱۲۳۴۵۶۷۸۹) یا آیدی تلگرام با @ وارد کن.';
  }
  const emailRes = validateEmail(input.email);
  if (!emailRes.ok) {
    errors.email = emailRes.error;
  }
  return { ok: Object.keys(errors).length === 0, errors };
}

export function generateOrderCode(seed = Date.now(), existingCodes: string[] = []): string {
  const used = new Set(existingCodes);
  const base = Math.abs(Math.trunc(seed)) % 9000;
  for (let offset = 0; offset < 9000; offset++) {
    const code = `LU-${1000 + ((base + offset) % 9000)}`;
    if (!used.has(code)) return code;
  }
  return `LU-${1000 + base}`;
}

export function parseSpeakerHash(hash: string): string | null {
  const match = hash.match(/^#speaker\/([a-z0-9-]+)$/i);
  return match ? match[1].toLowerCase() : null;
}

export function isSafeHttpUrl(raw?: string | null): boolean {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeStoredCart(raw: unknown, validProductIds: Set<string>): CartItem[] {
  if (!Array.isArray(raw)) return [];
  const deduped = new Map<string, number>();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const { productId, quantity } = entry as Record<string, unknown>;
    if (
      typeof productId === 'string' &&
      validProductIds.has(productId) &&
      typeof quantity === 'number' &&
      Number.isInteger(quantity) &&
      quantity > 0
    ) {
      const nextQty = Math.min(MAX_CART_ITEM_QTY, (deduped.get(productId) ?? 0) + quantity);
      deduped.set(productId, nextQty);
    }
  }
  return Array.from(deduped.entries()).map(([productId, quantity]) => ({ productId, quantity }));
}

export function sanitizeStoredOrders(raw: unknown, maxOrders = 50): OrderRecord[] {
  if (!Array.isArray(raw)) return [];
  const valid: OrderRecord[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    if (
      typeof rec.orderCode !== 'string' ||
      typeof rec.fullName !== 'string' ||
      typeof rec.contact !== 'string' ||
      typeof rec.email !== 'string' ||
      typeof rec.totalToman !== 'number' ||
      !Number.isFinite(rec.totalToman) ||
      rec.totalToman < 0 ||
      typeof rec.createdAt !== 'string' ||
      !Array.isArray(rec.items)
    ) {
      continue;
    }
    const items: OrderRecord['items'] = [];
    for (const item of rec.items) {
      if (!item || typeof item !== 'object') continue;
      const it = item as Record<string, unknown>;
      if (
        typeof it.productId === 'string' &&
        typeof it.titleFa === 'string' &&
        typeof it.quantity === 'number' &&
        Number.isInteger(it.quantity) &&
        it.quantity > 0 &&
        typeof it.priceToman === 'number' &&
        Number.isFinite(it.priceToman) &&
        it.priceToman >= 0
      ) {
        items.push({
          productId: it.productId,
          titleFa: it.titleFa,
          quantity: Math.min(MAX_CART_ITEM_QTY, it.quantity),
          priceToman: Math.round(it.priceToman),
        });
      }
    }
    if (items.length === 0) continue;
    const recomputedTotal = items.reduce((sum, it) => sum + it.priceToman * it.quantity, 0);
    valid.push({
      orderCode: rec.orderCode,
      fullName: rec.fullName,
      contact: rec.contact,
      email: rec.email,
      items,
      totalToman: recomputedTotal,
      createdAt: rec.createdAt,
    });
    if (valid.length >= maxOrders) break;
  }
  return valid;
}

export function sanitizeStoredLeads(raw: unknown, maxEntries = 50): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const valid: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'string') continue;
    const res = validateEmail(entry);
    if (!res.ok || seen.has(res.normalized)) continue;
    seen.add(res.normalized);
    valid.push(res.normalized);
    if (valid.length >= maxEntries) break;
  }
  return valid;
}
