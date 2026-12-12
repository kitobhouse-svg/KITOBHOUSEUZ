// Uzum Market sotuvchi OpenAPI bilan ishlash (faqat o'qish, faqat serverda).
// Hujjat: https://api-seller.uzum.uz/api/seller-openapi/swagger/swagger-ui/
// Kalit Vercel'dagi UZUM_API_KEY o'zgaruvchisidan olinadi va hech qachon brauzerga chiqmaydi.
// Bu fayl Uzum'ga hech narsa yozmaydi: faqat GET so'rovlar.

const BASE = "https://api-seller.uzum.uz/api/seller-openapi";
const CACHE_SECONDS = 600; // Uzum limitlarini tejash uchun 10 daqiqa kesh
const TZ_OFFSET_MS = 5 * 60 * 60 * 1000; // Toshkent, UTC+5

export function hasUzum() {
  return Boolean(process.env.UZUM_API_KEY?.trim());
}

export class UzumError extends Error {
  constructor(public where: string, public status: number, message: string) {
    super(message);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Uzum soniyasiga bir nechta so'rovga ruxsat beradi: so'rovlarni ketma-ket, oraliq bilan yuboramiz.
let queue: Promise<unknown> = Promise.resolve();
const GAP_MS = 350;

function throttled<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.then(() => sleep(GAP_MS), () => sleep(GAP_MS));
  return run;
}

async function uzumGet(path: string, where: string): Promise<unknown> {
  const key = process.env.UZUM_API_KEY?.trim();
  if (!key) throw new UzumError(where, 0, "UZUM_API_KEY o'rnatilmagan");
  let res: Response | null = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    res = await throttled(() =>
      fetch(BASE + path, {
        method: "GET",
        headers: { Authorization: key, Accept: "application/json", "X-KH-Cache": "v3" },
        next: { revalidate: CACHE_SECONDS },
      }),
    );
    if (res.status !== 429) break;
    const ra = Number(res.headers.get("retry-after"));
    await sleep(Number.isFinite(ra) && ra > 0 ? Math.min(ra, 5) * 1000 : 1200 * (attempt + 1));
  }
  if (!res) throw new UzumError(where, 0, "javob yo'q");
  const text = await res.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  if (!res.ok) {
    throw new UzumError(where, res.status, errorText(body) || text.slice(0, 200) || res.statusText);
  }
  return body;
}

function errorText(body: unknown): string {
  if (!body || typeof body !== "object") return "";
  const b = body as Record<string, unknown>;
  const errs = b.errors;
  if (Array.isArray(errs) && errs.length) {
    return errs
      .map((e) => (typeof e === "object" && e ? String((e as Record<string, unknown>).message ?? (e as Record<string, unknown>).code ?? "") : String(e)))
      .filter(Boolean)
      .join("; ");
  }
  return String(b.message ?? b.error ?? "");
}

/** Uzum ba'zan javobni { payload: ... } ichiga o'raydi. */
function unwrap(body: unknown): unknown {
  if (body && typeof body === "object" && "payload" in (body as object)) {
    return (body as Record<string, unknown>).payload;
  }
  return body;
}

function num(v: unknown): number {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : 0;
}

// ───────────────────────── Do'konlar ─────────────────────────

export type Shop = { id: number; name: string };

export async function getShops(): Promise<Shop[]> {
  const body = unwrap(await uzumGet("/v1/shops", "Do'konlar"));
  const list = Array.isArray(body) ? body : [];
  return list
    .map((s) => s as Record<string, unknown>)
    .map((s) => ({ id: num(s.id ?? s.shopId), name: String(s.name ?? s.shopTitle ?? s.title ?? "Do'kon") }))
    .filter((s) => s.id > 0);
}

function shape(body: unknown): string {
  if (Array.isArray(body)) return `array(${body.length})`;
  if (body && typeof body === "object") {
    const b = body as Record<string, unknown>;
    return Object.keys(b)
      .map((k) => `${k}:${Array.isArray(b[k]) ? `array(${(b[k] as unknown[]).length})` : typeof b[k] === "number" ? b[k] : typeof b[k]}`)
      .join(",");
  }
  return typeof body;
}

// ───────────────────────── Sotuvlar (Moliya) ─────────────────────────

export type Sale = {
  orderId: number;
  productId: number;
  title: string;
  date: number; // ms
  qty: number;
  returns: number;
  unitPrice: number;
  revenue: number;
  profit: number;
  status: string;
};

const CANCELLED = new Set(["CANCELED", "CANCELLED"]);

function toMs(v: unknown): number {
  if (typeof v === "string" && !/^\d+$/.test(v)) {
    const t = Date.parse(v);
    return Number.isFinite(t) ? t : 0;
  }
  const n = num(v);
  if (!n) return 0;
  return n < 1e12 ? n * 1000 : n; // soniyada kelsa msga o'tkazamiz
}

function parseSale(raw: Record<string, unknown>): Sale {
  const qty = num(raw.amount ?? raw.quantity);
  const returns = num(raw.amountReturns);
  const unitPrice = num(raw.sellPrice ?? raw.sellerPrice ?? raw.price);
  const sold = Math.max(qty - returns, 0);
  return {
    orderId: num(raw.orderId),
    productId: num(raw.productId),
    title: String(raw.productTitle ?? raw.skuTitle ?? raw.title ?? "Nomsiz"),
    date: toMs(raw.date ?? raw.dateCreated ?? raw.createdAt ?? raw.orderDate),
    qty: sold,
    returns,
    unitPrice,
    revenue: unitPrice * sold,
    profit: num(raw.sellerProfit),
    status: String(raw.status ?? ""),
  };
}

async function salesPage(shopIds: number[], from: number, to: number, page: number, unit: "ms" | "s") {
  const p = new URLSearchParams();
  for (const id of shopIds) p.append("shopIds", String(id));
  p.set("page", String(page));
  p.set("size", "100");
  p.set("group", "false");
  p.set("dateFrom", String(unit === "ms" ? from : Math.floor(from / 1000)));
  p.set("dateTo", String(unit === "ms" ? to : Math.floor(to / 1000)));
  const rawBody = await uzumGet(`/v1/finance/orders?${p.toString()}`, "Sotuvlar");
  const body = unwrap(rawBody);
  const b = (body ?? {}) as Record<string, unknown>;
  if (page === 0) console.log(`[uzum] finance unit=${unit} shape=${shape(rawBody)} inner=${shape(body)}`);
  const items = (Array.isArray(b.orderItems) ? b.orderItems : Array.isArray(body) ? body : []) as Record<string, unknown>[];
  return { items, total: num(b.totalElements) };
}

async function salesWindow(shopIds: number[], from: number, to: number, unit: "ms" | "s") {
  const out: Record<string, unknown>[] = [];
  for (let page = 0; page < 40; page++) {
    const { items, total } = await salesPage(shopIds, from, to, page, unit);
    out.push(...items);
    if (items.length < 100 || (total && out.length >= total)) break;
  }
  return out;
}

/**
 * [from, to] oraliqdagi sotuvlar. Uzum hujjatlarida dateFrom birligi turlicha
 * ko'rsatilgan (ms yoki soniya), shuning uchun avval ms, bo'sh kelsa soniya bilan so'raymiz.
 * Oraliq ~31 kunlik bo'laklarga bo'linadi.
 */
export async function getSales(shopIds: number[], from: number, to: number): Promise<Sale[]> {
  const step = 31 * 24 * 3600 * 1000;
  const windows: [number, number][] = [];
  for (let s = from; s < to; s += step) windows.push([s, Math.min(s + step - 1, to)]);

  // Birlikni eng yangi oynada aniqlaymiz
  const last = windows[windows.length - 1];
  let unit: "ms" | "s" = "ms";
  let lastItems = await salesWindow(shopIds, last[0], last[1], "ms");
  if (lastItems.length === 0) {
    const alt = await salesWindow(shopIds, last[0], last[1], "s");
    if (alt.length > 0) {
      unit = "s";
      lastItems = alt;
    }
  }
  const all = [...lastItems];
  for (const w of windows.slice(0, -1)) all.push(...(await salesWindow(shopIds, w[0], w[1], unit)));

  const seen = new Set<string>();
  const sales: Sale[] = [];
  for (const raw of all) {
    const id = String(raw.id ?? `${raw.orderId}-${raw.productId}-${raw.skuTitle}`);
    if (seen.has(id)) continue;
    seen.add(id);
    const s = parseSale(raw);
    if (CANCELLED.has(s.status.toUpperCase())) continue;
    if (s.date && (s.date < from || s.date > to)) continue;
    sales.push(s);
  }
  return sales;
}

// ───────────────────────── Mahsulotlar va qoldiq ─────────────────────────

export type StockRow = {
  productId: number;
  title: string;
  sku: string;
  fbo: number;
  fbs: number;
  total: number;
  sold: number;
  price: number;
};

export async function getStock(shopIds: number[]): Promise<StockRow[]> {
  const rows: StockRow[] = [];
  for (const shopId of shopIds) {
    for (let page = 0; page < 30; page++) {
      const rawBody = await uzumGet(`/v1/product/shop/${shopId}?size=100&page=${page}`, "Mahsulotlar");
      const body = unwrap(rawBody);
      const b = (body ?? {}) as Record<string, unknown>;
      if (page === 0) console.log(`[uzum] products shape=${shape(rawBody)} inner=${shape(body)}`);
      const products = (Array.isArray(b.productList) ? b.productList : Array.isArray(b.content) ? b.content : Array.isArray(body) ? body : []) as Record<string, unknown>[];
      for (const p of products) {
        const title = String(p.title ?? p.productTitle ?? "Nomsiz");
        const skus = (Array.isArray(p.skuList) ? p.skuList : []) as Record<string, unknown>[];
        if (skus.length === 0) {
          const fbo = num(p.quantityActive);
          const fbs = num(p.quantityFbs);
          rows.push({ productId: num(p.productId ?? p.id), title, sku: "", fbo, fbs, total: fbo + fbs, sold: num(p.quantitySold), price: num(p.price) });
        }
        for (const s of skus) {
          const fbo = num(s.quantityActive);
          const fbs = num(s.quantityFbs);
          rows.push({
            productId: num(p.productId ?? p.id),
            title,
            sku: String(s.skuTitle ?? s.skuFullTitle ?? ""),
            fbo,
            fbs,
            total: fbo + fbs,
            sold: num(s.quantitySold),
            price: num(s.price ?? s.sellPrice),
          });
        }
      }
      const total = num(b.totalProductsAmount ?? b.totalElements);
      if (products.length < 100 || (total && rows.length >= total)) break;
    }
  }
  return rows;
}

// ───────────────────────── Hisob-kitob yordamchilari ─────────────────────────

/** Toshkent vaqti bo'yicha kun kaliti: 2026-12-12 */
export function dayKey(ms: number) {
  return new Date(ms + TZ_OFFSET_MS).toISOString().slice(0, 10);
}

/** Toshkent vaqti bo'yicha oy kaliti: 2026-12 */
export function monthKey(ms: number) {
  return new Date(ms + TZ_OFFSET_MS).toISOString().slice(0, 7);
}

/** Toshkent bo'yicha bugungi kun boshlanishi (ms, UTC) */
export function startOfTodayTashkent(now = Date.now()) {
  const local = new Date(now + TZ_OFFSET_MS);
  return Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - TZ_OFFSET_MS;
}

/** Toshkent bo'yicha n oy oldingi oy boshlanishi (ms, UTC) */
export function startOfMonthTashkent(monthsBack: number, now = Date.now()) {
  const local = new Date(now + TZ_OFFSET_MS);
  return Date.UTC(local.getUTCFullYear(), local.getUTCMonth() - monthsBack, 1) - TZ_OFFSET_MS;
}
