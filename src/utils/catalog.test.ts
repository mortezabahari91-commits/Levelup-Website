import test from 'node:test';
import assert from 'node:assert/strict';
import {
  toPersianDigits,
  normalizeSearchText,
  formatToman,
  filterProducts,
  addToCart,
  updateCartQty,
  removeFromCart,
  calculateCartCount,
  calculateCartTotal,
  validateEmail,
  validateCheckout,
  isValidContact,
  generateOrderCode,
  parseSpeakerHash,
  isSafeHttpUrl,
  sanitizeStoredCart,
  sanitizeStoredOrders,
  sanitizeStoredLeads,
  MAX_CART_ITEM_QTY,
} from './catalog';
import type { Product } from '../data/catalog';

const SAMPLE_PRODUCTS: Product[] = [
  {
    id: 'p1',
    speakerId: 'goggins',
    format: 'book',
    formatLabelFa: 'کتاب',
    titleFa: 'نمی‌تونی به من آسیب بزنی',
    titleEn: "CAN'T HURT ME",
    subtitleFa: 'استقامت ذهنی',
    descriptionFa: 'قانون ۴۰ درصد برای ذهن',
    highlightsFa: [],
    metaText: '360p',
    priceToman: 329000,
    featured: true,
    curationNoteFa: 'note',
    accentStyle: 'obsidian',
  },
  {
    id: 'p2',
    speakerId: 'jocko',
    format: 'course',
    formatLabelFa: 'دوره و سمینار',
    titleFa: 'سمینار نظم',
    titleEn: 'DISCIPLINE',
    subtitleFa: 'نظم روزانه',
    descriptionFa: 'رهبری و نظم شخصی',
    highlightsFa: [],
    metaText: '10v',
    priceToman: 540000,
    featured: false,
    curationNoteFa: 'note',
    accentStyle: 'amber',
  },
  {
    id: 'p3',
    speakerId: 'goggins',
    format: 'audio',
    formatLabelFa: 'کتاب صوتی',
    titleFa: 'هرگز تمام نشو',
    titleEn: 'NEVER FINISHED',
    subtitleFa: 'روایت صوتی',
    descriptionFa: 'desc',
    highlightsFa: [],
    metaText: '7h',
    priceToman: 219000,
    featured: false,
    curationNoteFa: 'note',
    accentStyle: 'steel',
  },
];

test('Persian digit and Toman formatting', () => {
  assert.equal(toPersianDigits('01 / 05'), '۰۱ / ۰۵');
  assert.equal(formatToman(329000), '۳۲۹٬۰۰۰');
  assert.equal(formatToman(0), '۰');
  assert.equal(formatToman(Number.NaN), '۰');
});

test('normalizeSearchText handles Arabic yeh/kaf, ZWNJ, and Persian digits', () => {
  assert.equal(normalizeSearchText('كتاب صوتي'), 'کتاب صوتی');
  assert.equal(normalizeSearchText('نمی‌تونی'), 'نمی تونی');
  assert.equal(normalizeSearchText('قانون ۴۰ درصد'), 'قانون 40 درصد');
});

test('filterProducts filters by speaker, format, normalized Persian search query, and sort order', () => {
  const bySpeaker = filterProducts(SAMPLE_PRODUCTS, {
    speakerId: 'goggins',
    format: 'all',
    query: '',
    sortBy: 'featured',
  });
  assert.deepEqual(bySpeaker.map((p) => p.id), ['p1', 'p3']);

  const byFormat = filterProducts(SAMPLE_PRODUCTS, {
    speakerId: 'all',
    format: 'course',
    query: '',
    sortBy: 'featured',
  });
  assert.deepEqual(byFormat.map((p) => p.id), ['p2']);

  const byQuery = filterProducts(SAMPLE_PRODUCTS, {
    speakerId: 'all',
    format: 'all',
    query: 'never finished',
    sortBy: 'featured',
  });
  assert.deepEqual(byQuery.map((p) => p.id), ['p3']);

  // Arabic yeh + space instead of ZWNJ
  const byArabicYeh = filterProducts(SAMPLE_PRODUCTS, {
    speakerId: 'all',
    format: 'all',
    query: 'نمي توني',
    sortBy: 'featured',
  });
  assert.deepEqual(byArabicYeh.map((p) => p.id), ['p1']);

  // Latin digits matching Persian digits in descriptionFa
  const byDigits = filterProducts(SAMPLE_PRODUCTS, {
    speakerId: 'all',
    format: 'all',
    query: '40 درصد',
    sortBy: 'featured',
  });
  assert.deepEqual(byDigits.map((p) => p.id), ['p1']);

  const sortedAsc = filterProducts(SAMPLE_PRODUCTS, {
    speakerId: 'all',
    format: 'all',
    query: '',
    sortBy: 'price-asc',
  });
  assert.deepEqual(sortedAsc.map((p) => p.id), ['p3', 'p1', 'p2']);

  const sortedDesc = filterProducts(SAMPLE_PRODUCTS, {
    speakerId: 'all',
    format: 'all',
    query: '',
    sortBy: 'price-desc',
  });
  assert.deepEqual(sortedDesc.map((p) => p.id), ['p2', 'p1', 'p3']);

  const withFreeBook: Product[] = [
    ...SAMPLE_PRODUCTS,
    { ...SAMPLE_PRODUCTS[0], id: 'p-free', priceToman: 0, featured: false },
  ];
  const onlyFree = filterProducts(withFreeBook, {
    speakerId: 'all',
    format: 'all',
    access: 'free',
    query: '',
    sortBy: 'featured',
  });
  assert.deepEqual(onlyFree.map((p) => p.id), ['p-free']);

  const onlyPaid = filterProducts(withFreeBook, {
    speakerId: 'all',
    format: 'all',
    access: 'paid',
    query: '',
    sortBy: 'featured',
  });
  assert.deepEqual(onlyPaid.map((p) => p.id), ['p1', 'p2', 'p3']);
});

test('cart state transitions, clamping, and totals', () => {
  let cart = addToCart([], 'p1');
  cart = addToCart(cart, 'p1');
  cart = addToCart(cart, 'p3');
  assert.equal(calculateCartCount(cart), 3);
  assert.equal(calculateCartTotal(cart, SAMPLE_PRODUCTS), 329000 * 2 + 219000);

  cart = updateCartQty(cart, 'p1', 500);
  assert.equal(cart.find((c) => c.productId === 'p1')?.quantity, MAX_CART_ITEM_QTY);

  cart = updateCartQty(cart, 'p1', -98);
  assert.equal(cart.find((c) => c.productId === 'p1')?.quantity, 1);

  cart = updateCartQty(cart, 'p3', -1);
  assert.deepEqual(cart, [{ productId: 'p1', quantity: 1 }]);

  cart = removeFromCart(cart, 'p1');
  assert.equal(cart.length, 0);
});

test('email and checkout validation', () => {
  assert.equal(validateEmail('').ok, false);
  assert.equal(validateEmail('bad-email').ok, false);
  assert.deepEqual(validateEmail(' Ali@Example.com '), { ok: true, normalized: 'ali@example.com' });

  const badCheckout = validateCheckout({ fullName: '1234', contact: 'abcd', email: 'nope' });
  assert.equal(badCheckout.ok, false);
  assert.ok(badCheckout.errors.fullName);
  assert.ok(badCheckout.errors.contact);
  assert.ok(badCheckout.errors.email);

  assert.equal(isValidContact('09123456789'), true);
  assert.equal(isValidContact('۰۹۱۲-۳۴۵-۶۷۸۹'), true);
  assert.equal(isValidContact('+989123456789'), true);
  assert.equal(isValidContact('@ali_rezaei'), true);
  assert.equal(isValidContact('abcd'), false);
  assert.equal(isValidContact('09123'), false);

  const goodCheckout = validateCheckout({
    fullName: 'علی رضایی',
    contact: '@ali_rezaei',
    email: 'ali@example.com',
  });
  assert.equal(goodCheckout.ok, true);
});

test('order code uniqueness, speaker hash parsing, safe URLs, and storage sanitizers', () => {
  const firstCode = generateOrderCode(123456);
  assert.match(firstCode, /^LU-\d{4}$/);
  const secondCode = generateOrderCode(123456, [firstCode]);
  assert.notEqual(secondCode, firstCode);
  assert.match(secondCode, /^LU-\d{4}$/);

  assert.equal(parseSpeakerHash('#speaker/bruce-lee'), 'bruce-lee');
  assert.equal(parseSpeakerHash('#speaker/GOGGINS'), 'goggins');
  assert.equal(parseSpeakerHash('#catalog'), null);

  assert.equal(isSafeHttpUrl('https://instagram.com/levelup.farsi'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,hi'), false);
  assert.equal(isSafeHttpUrl(''), false);

  const validIds = new Set(['p1', 'p2']);
  const sanitizedCart = sanitizeStoredCart(
    [
      { productId: 'p1', quantity: 2 },
      { productId: 'p1', quantity: 3 },
      { productId: 'p2', quantity: Number.POSITIVE_INFINITY },
      { productId: 'p2', quantity: 1.5 },
      { productId: 'unknown', quantity: 1 },
      null,
    ],
    validIds
  );
  assert.deepEqual(sanitizedCart, [{ productId: 'p1', quantity: 5 }]);

  const sanitizedOrders = sanitizeStoredOrders([
    { orderCode: 'LU-1001', fullName: 'bad-missing-items' },
    {
      orderCode: 'LU-1002',
      fullName: 'علی',
      contact: '09123456789',
      email: 'ali@example.com',
      items: [{ productId: 'p1', titleFa: 'کتاب', quantity: 2, priceToman: 1000 }],
      totalToman: 0, // tampered total must be recomputed from items
      createdAt: '2026-01-01T00:00:00.000Z',
    },
  ]);
  assert.equal(sanitizedOrders.length, 1);
  assert.equal(sanitizedOrders[0].orderCode, 'LU-1002');
  assert.equal(sanitizedOrders[0].totalToman, 2000);

  const sanitizedLeads = sanitizeStoredLeads([
    ' Ali@Example.com ',
    'ali@example.com',
    'not-an-email',
    123,
    'sara@example.org',
  ]);
  assert.deepEqual(sanitizedLeads, ['ali@example.com', 'sara@example.org']);
});
