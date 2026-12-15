// VAQTINCHALIK (16-dekabr chegirma tahlili uchun): Billz'dan faqat O'QISH. Hech narsa yozmaydi.
// Ish tugagach bu fayl va middleware'dagi istisno olib tashlanadi.
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const BASE = "https://api-admin.billz.ai";
const PLATFORM_ID = "7d4a4c38-dd84-4902-b744-0488b80a4c01";
const ALLOWED = new Set(["/v1/shop", "/v1/stock-report-table", "/v1/product-general-table", "/v1/general-report-table", "/v2/products"]);

// Faqat Vercel Authentication bilan himoyalangan deployment manzillarida ishlaydi.
function okHost(req: Request) {
  const host = (req.headers.get("x-forwarded-host") ?? new URL(req.url).host).toLowerCase();
  return host.endsWith("-ilhom4.vercel.app") && host.startsWith("kitobhouse-");
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let tok: string | null = null;

async function login(): Promise<string> {
  if (tok) return tok;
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
  tok = t;
  return t;
}

async function get(path: string, params: URLSearchParams) {
  const token = await login();
  for (let i = 0; i < 6; i++) {
    const res = await fetch(`${BASE}${path}?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json", "platform-id": PLATFORM_ID },
      cache: "no-store",
    });
    if (res.status === 429 || res.status >= 500) { await sleep(800 * (i + 1)); continue; }
    const text = await res.text();
    let json: unknown = null;
    try { json = text ? JSON.parse(text) : null; } catch { /* matn */ }
    return { status: res.status, json, text: text.slice(0, 300) };
  }
  return { status: 0, json: null, text: "qayta urinishlar tugadi" };
}

// ?p=/v1/...&listKey=rows&pages=N&keys=a,b,c&<boshqa Billz parametrlari>
// keys berilsa har qatordan faqat shu maydonlar qaytadi (javob kichik bo'lishi uchun).
export async function GET(req: Request) {
  if (!okHost(req)) return NextResponse.json({ error: "not here" }, { status: 404 });
  const u = new URL(req.url);
  const p = u.searchParams.get("p") ?? "";
  if (!ALLOWED.has(p)) return NextResponse.json({ error: "path" }, { status: 400 });
  const listKey = u.searchParams.get("listKey") ?? "";
  const pages = Math.min(Number(u.searchParams.get("pages") ?? 1) || 1, 80);
  const startPage = Number(u.searchParams.get("page") ?? 1) || 1;
  const keys = (u.searchParams.get("keys") ?? "").split(",").filter(Boolean);
  const params = new URLSearchParams();
  for (const [k, v] of u.searchParams) if (!["p", "listKey", "pages", "keys", "page"].includes(k)) params.set(k, v);
  const limit = Number(params.get("limit") ?? 500);
  try {
    const rows: unknown[] = [];
    let first: Record<string, unknown> | null = null;
    let lastPage = startPage;
    let done = false;
    for (let page = startPage; page < startPage + pages; page++) {
      params.set("page", String(page));
      const r = await get(p, params);
      if (r.status !== 200) return NextResponse.json({ error: r.status, text: r.text, page, rows: rows.length });
      const body = (r.json ?? {}) as Record<string, unknown>;
      if (!first) first = body;
      lastPage = page;
      if (!listKey) return NextResponse.json(body);
      const list = (Array.isArray(body[listKey]) ? body[listKey] : []) as Record<string, unknown>[];
      for (const row of list) {
        if (!keys.length) rows.push(row);
        else rows.push(keys.map((k) => row[k] ?? null));
      }
      if (list.length < limit) { done = true; break; }
    }
    const meta: Record<string, unknown> = {};
    if (first) for (const [k, v] of Object.entries(first)) if (k !== listKey && !Array.isArray(v)) meta[k] = v;
    return NextResponse.json({ meta, keys, lastPage, done, n: rows.length, rows });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
