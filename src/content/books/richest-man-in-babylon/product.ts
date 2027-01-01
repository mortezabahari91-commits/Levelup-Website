import type { Product } from '../../../data/catalog';

export const product: Product = {
  id: 'richest-man-in-babylon',
  speakerId: 'george-samuel-clason',
  format: 'book',
  formatLabelFa: 'کتاب',
  titleFa: 'ثروتمندترین مرد بابل',
  titleEn: 'THE RICHEST MAN IN BABYLON',
  subtitleFa: 'درس‌هایی دربارهٔ مدیریت پول و ساختن ثروت',
  descriptionFa:
    'مجموعه‌ای از داستان‌های آموزنده در بابل باستان که اصول پس‌انداز، مدیریت هزینه‌ها و تصمیم‌گیری مالی را به زبان ساده بررسی می‌کند.',
  highlightsFa: [
    'عادت‌های پس‌انداز و مدیریت درآمد',
    'کنترل هزینه‌ها و بدهی‌ها',
    'شناخت ریسک و پرهیز از تصمیم‌های مالی عجولانه',
  ],
  metaText: '۱۴ بخش (مقدمه‌ها + ۱۰ داستان و ۲ پی‌نوشت) · ۱۲۸ صفحه در نسخهٔ مبدأ',
  priceToman: 0,
  featured: false,
  curationNoteFa:
    'پیش‌نمایش داخلی (Stage B تاییدشده برای استیجینگ)؛ اطلاعات مترجم، ناشر و قیمت پیش از انتشار عمومی باید از نسخهٔ مبدأ احراز شوند.',
  accentStyle: 'amber',
  coverImageUrl: '/assets/books/richest-man-in-babylon/cover.jpg',
  coverTheme: {
    bg: 'linear-gradient(160deg, #3a1f0e 0%, #1d110a 56%, #0c0907 100%)',
    spineBg: 'linear-gradient(180deg, #5c3314 0%, #2b1507 100%)',
    accent: '#e2b73b',
    titleColor: '#f6e3a1',
    mutedColor: 'rgba(236, 235, 230, 0.84)',
    badgeFa: 'نسخه اختصاصی لول‌آپ',
    taglineFa: 'درس‌هایی دربارهٔ مدیریت پول و ساختن ثروت',
    motif: 'ziggurat',
  },
  publicationStatus: 'staging',
};
