// VAQTINCHALIK: Billz'da ro'yxatdagi artikullarni "Kitob" ga o'zgartirish (Ilhom tasdiqlagan, 15-dekabr).
// Ish tugagach bu fayl va middleware'dagi istisno olib tashlanadi.
// Faqat artikul (sku) o'zgaradi: narx, qoldiq va boshqa maydonlarga tegilmaydi.
import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const BASE = "https://api-admin.billz.ai";
const PLATFORM_ID = "7d4a4c38-dd84-4902-b744-0488b80a4c01";
const KEY_HASH = "a92cbe0db46f83121ddc6565bfe70e7ef68b87e16d4401b08135df7cf3e83af1";
const NEW_SKU = "Kitob";

// Ilhom tasdiqlagan aniq artikullar (Billz'dagi yozilishi bilan) va 8 ta yozilishi boshqacha variant.
const TARGETS = new Set([
  "Jadid adabiyoti", "Diniy adabiyot", "Russkiy", "English", "English grammar", "Jahon adabiyoti",
  "O'zbek adabiyoti", "Ilmiy-ommabop", "Turk adabiyoti", "English books", "MM", "Shaxsiy rivojlanish",
  "Biografiya", "Deutsche", "PBOCCH", "MUTJEG", "Xalq dostoni", "Xalq dostonlari", "GRAGY",
  "Bolalar adabiyoti", "Psixologiya", "Ensiklopediya", "BNWOAH", "badiiy adabiyot",
  "English Grammar", "DIniy adabiyot", "Diniy adabiyoti", "O'zbek adabiyot", "Ilmiy ommabop",
  "English Books", "Turk adabiyti",
]);

// Yaqin (lekin aniq mos emas) yozuvlarni faqat hisobotda ko'rsatish uchun: o'zgartirilmaydi.
const norm = (s: string) => s.replace(/[‘’ʻʼ`ʼ]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
const NEAR = new Set([...TARGETS].map(norm));

function okKey(k: string | null) {
  if (!k) return false;
  const a = Buffer.from(createHash("sha256").update(k).digest("hex"));
  const b = Buffer.from(KEY_HASH);
  return a.length === b.length && timingSafeEqual(a, b);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function login(): Promise<string> {
  const secret = process.env.BILLZ_SECRET_TOKEN?.trim();
  if (!secret) throw new Error("BILLZ_SECRET_TOKEN yo'q");
  const res = await fetch(BASE + "/v1/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", "platform-id": PLATFORM_ID },
    body: JSON.stringify({ secret_token: secret }),
    cache: "no-store",
  });
  const body = (await res.json().catch(() => null)) as { data?: { access_token?: string } } | null;
  const t = body?.data?.access_token;
  if (!res.ok || !t) throw new Error("Billz kirish xatosi " + res.status);
  return t;
}

async function call(token: string, method: string, path: string, body?: unknown) {
  for (let i = 0; i < 5; i++) {
    const res = await fetch(BASE + path, {
      method,
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json", "Content-Type": "application/json", "platform-id": PLATFORM_ID },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
    if (res.status === 429 || res.status >= 500) { await sleep(700 * (i + 1)); continue; }
    const text = await res.text();
    let json: unknown = null;
    try { json = text ? JSON.parse(text) : null; } catch { /* matn */ }
    return { status: res.status, json, text: text.slice(0, 300) };
  }
  return { status: 0, json: null, text: "qayta urinishlar tugadi" };
}

type P = { id: string; sku: string; name: string; barcode: string; parent_id?: string; is_variative?: boolean };

async function allProducts(token: string) {
  const out: P[] = [];
  for (let page = 1; page <= 60; page++) {
    const r = await call(token, "GET", `/v2/products?limit=500&page=${page}&include_empty_stocks=true`);
    if (r.status !== 200) throw new Error(`Mahsulotlar ${r.status}: ${r.text}`);
    const rows = ((r.json as { products?: P[] })?.products ?? []) as P[];
    out.push(...rows);
    if (rows.length < 500) break;
  }
  return out;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  if (!okKey(url.searchParams.get("key"))) return new NextResponse("Not found", { status: 404 });
  const mode = url.searchParams.get("mode") ?? "dry";
  const started = Date.now();
  try {
    const token = await login();
    const products = await allProducts(token);
    const targets = products.filter((p) => TARGETS.has(p.sku ?? ""));
    const bySku: Record<string, number> = {};
    for (const p of targets) bySku[p.sku] = (bySku[p.sku] ?? 0) + 1;
    const near: Record<string, number> = {};
    for (const p of products) {
      const s = p.sku ?? "";
      if (!TARGETS.has(s) && NEAR.has(norm(s))) near[JSON.stringify(s)] = (near[JSON.stringify(s)] ?? 0) + 1;
    }
    const kitob = products.filter((p) => p.sku === NEW_SKU).length;
    const summary = { total_products: products.length, kitob_now: kitob, to_change: targets.length, by_sku: bySku, near_not_changed: near, variative: targets.filter((p) => p.is_variative || p.parent_id).length };
    if (mode !== "run") return NextResponse.json({ mode, ...summary });

    let changed = 0;
    const failed: { id: string; name: string; sku: string; status: number; err: string }[] = [];
    for (const p of targets) {
      if (Date.now() - started > 45_000) break;
      const r = await call(token, "PATCH", `/v2/product/${p.id}/patch-props`, { sku: NEW_SKU });
      const env = r.json as { status_code?: number; error?: { message?: string } } | null;
      if (r.status === 200 && (env?.status_code ?? 200) === 200) changed++;
      else failed.push({ id: p.id, name: p.name, sku: p.sku, status: r.status, err: env?.error?.message || r.text });
    }
    return NextResponse.json({ mode, ...summary, changed_this_call: changed, failed, seconds: Math.round((Date.now() - started) / 1000) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
