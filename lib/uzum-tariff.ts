// Uzum Market tariflari: komissiya, logistika (log-yig'im) va saqlash.
// Manba: Uzum'ning "Uzum-kalkulyator-logistika-saqlash" fayli, Ilhom 2026-12-17 da yuborgan.
// Tarif o'zgarsa, shu fayldagi raqamlarni yangilang (TARIFF_DATE ham).

export const TARIFF_DATE = "2026-12-17";

export type Scheme = "FBO" | "FBS";
export type Cat = { id: number; name: string; fbo: number | null; fbs: number };

/** Logistika: 1 litrgacha 5250, har qo'shimcha litr +250, eng ko'pi 50 000. Litr yuqoriga yaxlitlanadi. */
export const LOG_BASE = 5250;
export const LOG_PER_L = 250;
export const LOG_MAX = 50000;

/** Saqlash (standart tarif; kitob va kanselyariya maxsus tarif ro'yxatida yo'q). So'm / litr / kun. */
export const STORAGE_STD = [
  { from: 0, rate: 0, label: "0–60 kun: bepul" },
  { from: 61, rate: 12, label: "61–180 kun: 12 so'm/litr/kun" },
  { from: 181, rate: 18, label: "181–360 kun: 18 so'm/litr/kun" },
  { from: 361, rate: 24, label: "361+ kun: 24 so'm/litr/kun" },
];
export const STORAGE_MAX_DAY = 5000;
/** Yangi stok bepul saqlanadi: Kitoblar va Kanselyariya (qog'oz mahsulotlari) uchun 60 kun (2-ilova). */
export const FREE_NEW_STOCK_DAYS = 60;

/** Fayldagi Kitoblar toifalari (chegirmadan keyingi komissiya, %). Fayl nusxasi 1000 qatorda kesilgan, shuning uchun hamma toifa yo'q. */
export const BOOK_CATS: Cat[] = [
  { id: 11706, name: "Badiiy adabiyot / Fentezi", fbo: 20.5, fbs: 20.5 },
  { id: 12293, name: "Badiiy adabiyot / Hazil-mutoyiba", fbo: 20.0, fbs: 20.0 },
  { id: 12189, name: "Badiiy adabiyot / Sentimental nasr", fbo: 22.0, fbs: 22.0 },
  { id: 12063, name: "Bolalarga va ota-onalarga / Badiiy adabiyot / Hazil-mutoyiba", fbo: 17.5, fbs: 17.5 },
  { id: 12258, name: "Bolalarga va ota-onalarga / Bolalarning rivojlanishi / Umumiy qobiliyatlarni rivojlantirish", fbo: 17.5, fbs: 17.5 },
  { id: 14, name: "Diniy kitoblar / Xristianlik / Muqaddas matnlar", fbo: 20.0, fbs: 20.0 },
  { id: 12296, name: "Jurnallar, gazetalar", fbo: 20.0, fbs: 20.0 },
  { id: 12168, name: "Komikslar", fbo: null, fbs: 17.5 },
  { id: 12013, name: "Nobadiiy adabiyot / Biznes-adabiyot / Biznes taʼlimi va karyerani rivojlantirish", fbo: 17.5, fbs: 17.5 },
  { id: 12344, name: "Nobadiiy adabiyot / Biznes-adabiyot / Investitsiyalar va koʻchmas mulk", fbo: 18.0, fbs: 18.0 },
  { id: 11755, name: "Nobadiiy adabiyot / Biznes-adabiyot / Marketing va sotish", fbo: 20.0, fbs: 20.0 },
  { id: 11579, name: "Nobadiiy adabiyot / Biznes-adabiyot / Menejment va boshqaruv", fbo: 18.0, fbs: 18.0 },
  { id: 12072, name: "Nobadiiy adabiyot / Biznes-adabiyot / Moliya", fbo: 18.0, fbs: 18.0 },
  { id: 10621, name: "Nobadiiy adabiyot / Ilmiy va ilmiy ommabop adabiyotlar / Harbiy ish", fbo: 18.0, fbs: 18.0 },
  { id: 10445, name: "Nobadiiy adabiyot / Ilmiy va ilmiy ommabop adabiyotlar / Ilmiy psixologiya", fbo: 18.0, fbs: 18.0 },
  { id: 11563, name: "Nobadiiy adabiyot / Kompyuter texnologiyalari / 1С", fbo: 18.0, fbs: 18.0 },
  { id: 11950, name: "Nobadiiy adabiyot / Kompyuter texnologiyalari / Internet va ijtimoiy tarmoqlar", fbo: 18.0, fbs: 18.0 },
  { id: 12035, name: "Nobadiiy adabiyot / Kompyuter texnologiyalari / Kompyuter tarmoqlari", fbo: 20.0, fbs: 20.0 },
  { id: 12298, name: "Nobadiiy adabiyot / Kompyuter texnologiyalari / Operatsion tizimlar", fbo: 20.0, fbs: 20.0 },
  { id: 11654, name: "Nobadiiy adabiyot / Oʻz-oʻzini rivojlantirish va psixologiya / Munosabatlar va oila psixologiyasi", fbo: 18.5, fbs: 18.5 },
  { id: 2797, name: "Nobadiiy adabiyot / Sanʼat va madaniyat / Dizayn va arxitektura", fbo: 18.0, fbs: 18.0 },
  { id: 11651, name: "Nobadiiy adabiyot / Sayohat, yoʻlboshchilar", fbo: 20.0, fbs: 20.0 },
  { id: 11586, name: "Nobadiiy adabiyot / Tarix / Jahon tarixi", fbo: 20.0, fbs: 20.0 },
  { id: 11703, name: "Nobadiiy adabiyot / Tibbiyot / Veterinariya", fbo: 18.0, fbs: 18.0 },
  { id: 11729, name: "Nobadiiy adabiyot / Uy va xobbi / Krossvordlar. Skanvordlar. Boshqotirmalar. O'yinlar", fbo: 20.0, fbs: 20.0 },
  { id: 12335, name: "Nobadiiy adabiyot / Yuridik adabiyot / Huquq", fbo: 18.0, fbs: 18.0 },
  { id: 11571, name: "Oʻquv adabiyoti / YaDI", fbo: 20.0, fbs: 20.0 },];

/** Bloknotlar komissiyasi: Ilhom Uzum kabinetidan aytgan (2026-12-17); fayl nusxasida bu qator yo'q. */
export const NOTEBOOK_COMMISSION = 20.5;

/** Kanselyariya > Qog'oz mahsulotlari toifalari (faylda ko'ringanlari). */
export const PAPER_CATS: Cat[] = [
  { id: 12186, name: "Qogʻoz mahsulotlari / Chizish uchun albomlar", fbo: 11.0, fbs: 11.0 },
  { id: 11945, name: "Qogʻoz mahsulotlari / Faks uchun qogʻoz", fbo: 11.0, fbs: 11.0 },
  { id: 11784, name: "Qogʻoz mahsulotlari / Hisob-kitob kitoblari", fbo: 20.0, fbs: 20.0 },
  { id: 12030, name: "Qogʻoz mahsulotlari / Karton / Karton", fbo: 11.0, fbs: 11.0 },
  { id: 11795, name: "Qogʻoz mahsulotlari / Katta formatli qogʻoz", fbo: 20.0, fbs: 20.0 },
  { id: 12018, name: "Qogʻoz mahsulotlari / Pochta qutilari", fbo: 11.0, fbs: 11.0 },
  { id: 11941, name: "Qogʻoz mahsulotlari / Rangli folga", fbo: 11.0, fbs: 11.0 },
  { id: 12169, name: "Qogʻoz mahsulotlari / Rangli qogʻoz", fbo: 10.5, fbs: 10.5 },
  { id: 12288, name: "Qogʻoz mahsulotlari / Stiker va qaydlar uchun qogʻozlar / Qaydlar uchun qogʻoz", fbo: 11.0, fbs: 11.0 },
  { id: 11715, name: "Qogʻoz mahsulotlari / Tilaklar kitoblar", fbo: 11.0, fbs: 11.0 },];

export function liters(l: number, w: number, h: number) {
  if (!(l > 0 && w > 0 && h > 0)) return 0;
  return Math.ceil((l * w * h) / 1_000_000 - 1e-9);
}

export function logisticsFee(lit: number) {
  if (lit <= 0) return LOG_MAX; // o'lcham yo'q: Uzum 50 000 oladi
  return Math.min(LOG_MAX, LOG_BASE + Math.max(0, lit - 1) * LOG_PER_L);
}

export function storageRate(days: number) {
  let r = STORAGE_STD[0];
  for (const t of STORAGE_STD) if (days >= t.from) r = t;
  return r;
}

/** Kuniga 1 dona uchun saqlash haqi (Uzum faylidagi ustun). */
export function storageDaily(lit: number, days: number) {
  return Math.min(STORAGE_MAX_DAY, Math.max(1, lit) * storageRate(days).rate);
}

/** 1 dona sotilgunicha taxminiy saqlash: kunlik haq × (omborda turgan kun − 60 bepul kun). */
export function storagePerUnit(lit: number, days: number) {
  const paid = Math.max(0, Math.round(days) - FREE_NEW_STOCK_DAYS);
  return storageDaily(lit, days) * paid;
}

export type Inputs = {
  cost: number; // kelish narxi
  price: number; // Uzumdagi sotuv narxi (mijoz to'laydigan)
  commission: number; // %
  scheme: Scheme;
  l: number; w: number; h: number; // mm
  days: number; // omborda o'rtacha necha kun turadi (FBO)
  extra: number; // qadoq, omborga eltish va h.k., 1 dona uchun
  tax: number; // % sotuvdan
};

export type Result = {
  lit: number;
  commission: number;
  logistics: number;
  storage: number;
  storageDaily: number;
  tax: number;
  extra: number;
  uzumTotal: number; // Uzum ushlab qoladigan jami
  payout: number; // Uzum sizga o'tkazadigan
  profit: number;
  margin: number; // foyda / sotuv narxi, %
  markup: number; // foyda / kelish narxi, %
};

export function fixedCosts(i: Inputs) {
  const lit = liters(i.l, i.w, i.h);
  const logistics = logisticsFee(lit);
  const storage = i.scheme === "FBO" ? storagePerUnit(lit, i.days) : 0;
  return { lit, logistics, storage };
}

export function calc(i: Inputs, price = i.price): Result {
  const { lit, logistics, storage } = fixedCosts(i);
  const commission = Math.round((price * i.commission) / 100);
  const tax = Math.round((price * i.tax) / 100);
  const uzumTotal = commission + logistics + storage;
  const payout = price - uzumTotal;
  const profit = payout - tax - i.extra - i.cost;
  return {
    lit,
    commission,
    logistics,
    storage,
    storageDaily: i.scheme === "FBO" ? storageDaily(lit, i.days) : 0,
    tax,
    extra: i.extra,
    uzumTotal,
    payout,
    profit,
    margin: price > 0 ? (profit / price) * 100 : 0,
    markup: i.cost > 0 ? (profit / i.cost) * 100 : 0,
  };
}

/** Kamida shu foyda qolishi uchun mijoz to'laydigan narx (aksiya narxi). */
export function priceForProfit(i: Inputs, target: number) {
  const { logistics, storage } = fixedCosts(i);
  const k = 1 - (i.commission + i.tax) / 100;
  if (k <= 0) return Infinity;
  return (i.cost + i.extra + logistics + storage + target) / k;
}

export function roundUp(n: number, step = 1000) {
  return Math.ceil(n / step) * step;
}

/**
 * Tavsiya: aksiyada d% chegirma bilan sotilganda ham maqsad foyda qolsin.
 * Aksiya narxi = maqsadga kerak narx; kartochka narxi = aksiya narxi / (1 − d), 1000 ga yuqoriga yaxlitlanadi.
 */
export function recommend(i: Inputs, target: number, discount: number) {
  const need = priceForProfit(i, target);
  const d = Math.min(90, Math.max(0, discount)) / 100;
  const card = roundUp(need / (1 - d));
  const promo = Math.round(card * (1 - d));
  return { need, card, promo, atPromo: calc(i, promo), atFull: calc(i, card), breakeven: roundUp(priceForProfit(i, 0), 100) };
}
