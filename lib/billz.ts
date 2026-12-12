// BILLZ (offline do'kon kassasi) API bilan ishlash: faqat o'qish, faqat serverda.
// Hujjat: https://docs.billz.io
// Kalit Vercel'dagi BILLZ_SECRET_TOKEN o'zgaruvchisidan olinadi va hech qachon brauzerga chiqmaydi.
// Bu fayl Billz'ga hech narsa yozmaydi: faqat kirish (token olish) va GET hisobotlar.

const BASE = "https://api-admin.billz.ai";
// Hujjatda integratsiyalar uchun ko'rsatilgan doimiy platforma identifikatori
const PLATFORM_ID = "7d4a4c38-dd84-4902-b744-0488b80a4c01";
const TZ_OFFSET_MS = 5 * 60 * 60 * 1000; // Toshkent, UTC+5
const DAY = 24 * 3600 * 1000;

export function hasBillz() {
  return Boolean(process.env.BILLZ_SECRET_TOKEN?.trim());
}

export class BillzError extends Error {
  constructor(public where: string, public status: number, message: string) {
    super(message);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Bir vaqtda ko'pi bilan 3 ta so'rov (Billz limitlarini buzmaslik uchun), 429 bo'lsa kutib qayta urinamiz.
const MAX_PARALLEL = 3;
let active = 0;
const waiters: (() => void)[] = [];
async function throttled<T>(fn: () => Promise<T>): Promise<T> {
  if (active >= MAX_PARALLEL) await new Promise<void>((r) => waiters.push(r));
  active++;
  try {
    return await fn();
  } finally {
    active--;
    waiters.shift()?.();
  }
}
const TIMEOUT_MS = 20_000;

function errorText(body: unknown): string {
  if (!body || typeof body !== "object") return "";
  const b = body as Record<string, unknown>;
  const e = b.error;
  if (e && typeof e === "object") return String((e as Record<string, unknown>).message ?? (e as Record<string, unknown>).code ?? "");
  return String(b.message ?? e ?? "");
}

async function readJson(res: Response): Promise<{ body: unknown; text: string }> {
  const text = await res.text();
  try {
    return { body: text ? JSON.parse(text) : null, text };
  } catch {
    return { body: null, text };
  }
}

// ───────────────────────── Token ─────────────────────────

let token: { value: string; until: number } | null = null;

async function login(): Promise<string> {
  const secret = process.env.BILLZ_SECRET_TOKEN?.trim();
  if (!secret) throw new BillzError("Kirish", 0, "BILLZ_SECRET_TOKEN o'rnatilmagan");
  let res: Response | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    res = await guarded("Kirish", () => throttled(() =>
      fetch(BASE + "/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json", "platform-id": PLATFORM_ID },
        body: JSON.stringify({ secret_token: secret }),
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }),
    ));
    if (res.status !== 429) break;
    await sleep(1500 * (attempt + 1));
  }
  if (!res) throw new BillzError("Kirish", 0, "javob yo'q");
  const { body, text } = await readJson(res);
  const data = ((body as Record<string, unknown>)?.data ?? {}) as Record<string, unknown>;
  const access = typeof data.access_token === "string" ? data.access_token : "";
  if (!res.ok || !access) {
    throw new BillzError("Kirish", res.status, errorText(body) || text.slice(0, 200) || res.statusText);
  }
  const ttl = Number(data.expires_in);
  // Muddatidan bir kun oldin yangilaymiz
  const life = Number.isFinite(ttl) && ttl > 0 ? ttl * 1000 : 7 * DAY;
  token = { value: access, until: Date.now() + Math.max(life - DAY, life / 2) };
  return access;
}

async function getToken(force = false) {
  if (!force && token && token.until > Date.now()) return token.value;
  return login();
}

// ───────────────────────── GET ─────────────────────────

type Params = Record<string, string | number | boolean | undefined | null>;

async function guarded(where: string, fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    const name = (e as Error).name;
    throw new BillzError(where, 0, name === "TimeoutError" || name === "AbortError" ? "Billz 20 soniyada javob bermadi, sahifani yangilang" : "Billz bilan aloqa uzildi");
  }
}

async function billzGet(path: string, params: Params, where: string): Promise<unknown> {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
  const url = `${BASE}${path}?${q.toString()}`;
  let res: Response | null = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    const access = await getToken(attempt > 0 && res?.status === 401);
    res = await guarded(where, () => throttled(() =>
      fetch(url, {
        method: "GET",
        headers: { Authorization: `Bearer ${access}`, Accept: "application/json", "platform-id": PLATFORM_ID },
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }),
    ));
    if (res.status === 401 && attempt === 0) continue; // token eskirgan: qayta kirib urinamiz
    if (res.status !== 429) break;
    const ra = Number(res.headers.get("retry-after"));
    await sleep(Number.isFinite(ra) && ra > 0 ? Math.min(ra, 5) * 1000 : 800 * 2 ** attempt);
  }
  if (!res) throw new BillzError(where, 0, "javob yo'q");
  const { body, text } = await readJson(res);
  if (!res.ok) throw new BillzError(where, res.status, errorText(body) || text.slice(0, 200) || res.statusText);
  return body;
}

/** Sahifalab hammasini oladi. listKey: javobdagi ro'yxat kaliti. */
async function billzAll(path: string, params: Params, listKey: string, where: string, maxPages = 40) {
  const limit = Number(params.limit ?? 500);
  const out: Record<string, unknown>[] = [];
  let first: Record<string, unknown> = {};
  for (let page = 1; page <= maxPages; page++) {
    const body = ((await billzGet(path, { ...params, limit, page }, where)) ?? {}) as Record<string, unknown>;
    if (page === 1) first = body;
    const rows = (Array.isArray(body[listKey]) ? body[listKey] : []) as Record<string, unknown>[];
    out.push(...rows);
    const count = num(body.count);
    if (rows.length === 0) break;
    if (count ? out.length >= count : rows.length < limit) break;
  }
  return { rows: out, first };
}

export function num(v: unknown): number {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : 0;
}
function str(v: unknown): string {
  return v === null || v === undefined ? "" : String(v);
}

// ───────────────────────── Do'konlar ─────────────────────────

export type Shop = { id: string; name: string };

export async function getShops(onlyAllowed = true): Promise<Shop[]> {
  const { rows } = await billzAll("/v1/shop", { limit: 100, only_allowed: onlyAllowed }, "shops", "Do'konlar", 5);
  return rows
    .map((s) => ({ id: str(s.id), name: str(s.name) || "Do'kon" }))
    .filter((s) => s.id)
    .sort((a, b) => a.name.localeCompare(b.name));
}

// ───────────────────────── Umumiy hisobot ─────────────────────────

export type GeneralRow = {
  date: string;
  gross: number; // yalpi sotuv
  net: number; // sof tushum (chegirma va qaytarishlarsiz)
  profit: number; // yalpi foyda
  discount: number;
  orders: number;
  returns: number;
  exchanges: number;
  avgCheque: number;
  sold: number;
  returnedQty: number;
  returnedSum: number;
  transactions: number;
};

function parseGeneral(r: Record<string, unknown>): GeneralRow {
  return {
    date: str(r.date),
    gross: num(r.gross_sales),
    net: num(r.net_gross_sales),
    profit: num(r.gross_profit),
    discount: num(r.discount_sum),
    orders: num(r.orders_count),
    returns: num(r.returns_count),
    exchanges: num(r.exchanges_count),
    avgCheque: num(r.average_cheque),
    sold: num(r.products_sold),
    returnedQty: num(r.products_returned),
    returnedSum: num(r.returned_retail_price),
    transactions: num(r.transactions_count),
  };
}

export type Detalization = "day" | "week" | "month" | "year";

export async function getGeneral(shopId: string, start: string, end: string, detalization: Detalization) {
  const { rows } = await billzAll(
    "/v1/general-report-table",
    { start_date: start, end_date: end, shop_ids: shopId, detalization, currency: "UZS", limit: 500 },
    "shop_stats_by_date",
    "Umumiy hisobot",
  );
  return rows.map(parseGeneral).sort((a, b) => a.date.localeCompare(b.date));
}

export function sumGeneral(rows: GeneralRow[]) {
  const t = rows.reduce(
    (a, r) => ({
      gross: a.gross + r.gross,
      net: a.net + r.net,
      profit: a.profit + r.profit,
      discount: a.discount + r.discount,
      orders: a.orders + r.orders,
      returns: a.returns + r.returns,
      sold: a.sold + r.sold,
      returnedQty: a.returnedQty + r.returnedQty,
      returnedSum: a.returnedSum + r.returnedSum,
    }),
    { gross: 0, net: 0, profit: 0, discount: 0, orders: 0, returns: 0, sold: 0, returnedQty: 0, returnedSum: 0 },
  );
  return { ...t, avgCheque: t.orders ? t.gross / t.orders : 0, margin: t.net ? (t.profit / t.net) * 100 : 0 };
}

// ───────────────────────── Cheklar (tranzaksiyalar) ─────────────────────────

export type Txn = {
  id: string;
  date: string; // Billz qaytargan matn
  hour: number | null; // Toshkent vaqti
  weekday: number | null; // 0 = dushanba
  type: string; // SALE / RETURN / EXCHANGE
  total: number;
  qty: number;
  returnedQty: number;
  cashier: string;
  sellers: string[];
  customer: string;
  payments: { name: string; sum: number }[];
};

/** Billz sanasini Toshkent soati va hafta kuniga aylantiradi. */
export function localParts(raw: string): { hour: number | null; weekday: number | null; day: string } {
  const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
  if (!m) return { hour: null, weekday: null, day: "" };
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/.test(raw.trim());
  if (hasZone) {
    const t = Date.parse(raw);
    if (Number.isFinite(t)) {
      const d = new Date(t + TZ_OFFSET_MS);
      return { hour: d.getUTCHours(), weekday: (d.getUTCDay() + 6) % 7, day: d.toISOString().slice(0, 10) };
    }
  }
  const dayDate = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return {
    hour: m[4] !== undefined ? Number(m[4]) : null,
    weekday: (dayDate.getUTCDay() + 6) % 7,
    day: `${m[1]}-${m[2]}-${m[3]}`,
  };
}

/** Billz chek turini ruscha yoki inglizcha qaytaradi: SALE / RETURN / EXCHANGE ga keltiramiz. */
function orderType(raw: string): string {
  const t = raw.trim().toUpperCase();
  if (/RETURN|ВОЗВРАТ/.test(t)) return "RETURN";
  if (/EXCHANGE|ОБМЕН/.test(t)) return "EXCHANGE";
  return "SALE";
}

export async function getTransactions(shopId: string, start: string, end: string) {
  const { rows } = await billzAll(
    "/v1/transaction-report-table",
    { start_date: start, end_date: end, shop_ids: shopId, limit: 500 },
    "rows",
    "Cheklar",
    60,
  );
  return rows.map((r): Txn => {
    const date = str(r.date);
    const p = localParts(date);
    const payments = (Array.isArray(r.payments) ? r.payments : []) as Record<string, unknown>[];
    return {
      id: str(r.row_id || r.order_id),
      date,
      hour: p.hour,
      weekday: p.weekday,
      type: orderType(str(r.order_type)),
      total: num(r.total_price),
      qty: num(r.sold_measurement_value),
      returnedQty: num(r.returned_measurement_value),
      cashier: str(r.cashier_name),
      sellers: (Array.isArray(r.seller_names) ? r.seller_names : []).map(str).filter(Boolean),
      customer: str(r.customer_name),
      payments: payments.map((x) => ({ name: str(x.payment_type_name) || "Boshqa", sum: num(x.sum) })),
    };
  });
}

// ───────────────────────── Mahsulotlar bo'yicha sotuv ─────────────────────────

export type ProductSale = {
  id: string;
  name: string;
  sku: string;
  category: string;
  brand: string;
  sold: number;
  returned: number;
  net: number; // sof sotilgan dona
  gross: number;
  netSales: number;
  profit: number;
  stockEnd: number;
};

function topCategory(r: Record<string, unknown>): string {
  const l1 = Array.isArray(r.level_1) ? (r.level_1 as unknown[]).map(str).filter(Boolean) : [];
  if (l1.length) return l1[0];
  const path = Array.isArray(r.categories_path) ? (r.categories_path as unknown[]).map(str).filter(Boolean) : [];
  if (path.length) return path[0].split("/")[0].trim();
  const cats = (Array.isArray(r.product_categories) ? r.product_categories : []) as Record<string, unknown>[];
  return str(cats[0]?.name) || "Kategoriyasiz";
}

export async function getProductSales(shopId: string, start: string, end: string) {
  const { rows, first } = await billzAll(
    "/v1/product-general-table",
    { start_date: start, end_date: end, shop_ids: shopId, currency: "UZS", price_type: 0, limit: 500 },
    "products_stats_by_date",
    "Kitoblar bo'yicha sotuv",
    40,
  );
  // Bir mahsulot bir necha qatorda kelishi mumkin: birlashtiramiz
  const map = new Map<string, ProductSale>();
  for (const r of rows) {
    const id = str(r.product_id) || str(r.product_name);
    const cur =
      map.get(id) ??
      ({
        id,
        name: str(r.product_name) || "Nomsiz",
        sku: str(r.product_sku),
        category: topCategory(r),
        brand: str(r.product_brand_name),
        sold: 0,
        returned: 0,
        net: 0,
        gross: 0,
        netSales: 0,
        profit: 0,
        stockEnd: num(r.left_end_date),
      } as ProductSale);
    cur.sold += num(r.sold_measurement_value);
    cur.returned += num(r.returned_measurement_value);
    cur.net += num(r.net_sold_measurement_value);
    cur.gross += num(r.gross_sales);
    cur.netSales += num(r.net_sales);
    cur.profit += num(r.net_profit);
    map.set(id, cur);
  }
  const total = (first.products_stats_total ?? null) as Record<string, unknown> | null;
  return { products: [...map.values()], total, rawRows: rows.length };
}

// ───────────────────────── Sotuvchilar ─────────────────────────

export type SellerRow = { id: string; name: string; net: number; gross: number; profit: number; orders: number; avgCheque: number; sold: number; returnedSum: number };

export async function getSellers(shopId: string, start: string, end: string) {
  const { rows } = await billzAll(
    "/v1/seller-general-table",
    { start_date: start, end_date: end, shop_ids: shopId, detalization: "year", currency: "UZS", hide_sellers_without_sales: true, limit: 500 },
    "seller_stats_by_date",
    "Sotuvchilar",
    10,
  );
  const map = new Map<string, SellerRow>();
  for (const r of rows) {
    const id = str(r.seller_id) || str(r.seller_name);
    const cur = map.get(id) ?? { id, name: str(r.seller_name) || "Noma'lum", net: 0, gross: 0, profit: 0, orders: 0, avgCheque: 0, sold: 0, returnedSum: 0 };
    cur.net += num(r.net_gross_sales);
    cur.gross += num(r.gross_sales);
    cur.profit += num(r.net_gross_profit);
    cur.orders += num(r.orders_count);
    cur.sold += num(r.sold_measurement_value);
    cur.returnedSum += num(r.sum_returned);
    map.set(id, cur);
  }
  return [...map.values()].map((s) => ({ ...s, avgCheque: s.orders ? s.gross / s.orders : 0 })).sort((a, b) => b.net - a.net);
}

// ───────────────────────── Qoldiq ─────────────────────────

export type StockRow = { id: string; name: string; sku: string; category: string; qty: number; retail: number; supply: number; lastImport: string };

export async function getStock(shopId: string, date: string) {
  const { rows } = await billzAll(
    "/v1/stock-report-table",
    { shop_ids: shopId, report_date: date, currency: "UZS", limit: 500 },
    "rows",
    "Qoldiq",
    60,
  );
  return rows.map(
    (r): StockRow => ({
      id: str(r.product_id) || str(r.product_name),
      name: str(r.product_name) || "Nomsiz",
      sku: str(r.product_sku),
      category: topCategory(r),
      qty: num(r.measurement_value),
      retail: num(r.retail_price),
      supply: num(r.supply_price),
      lastImport: str(r.last_import),
    }),
  );
}

// ───────────────────────── Sana yordamchilari (Toshkent) ─────────────────────────

export function tashkentToday(now = Date.now()): string {
  return new Date(now + TZ_OFFSET_MS).toISOString().slice(0, 10);
}
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / DAY) + 1;
}
export function monthStart(day: string, monthsBack = 0): string {
  const [y, m] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 - monthsBack, 1)).toISOString().slice(0, 10);
}
export function monthEnd(day: string): string {
  const [y, m] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}
