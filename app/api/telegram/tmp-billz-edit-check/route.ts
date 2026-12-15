import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "crypto";

// VAQTINCHALIK tekshiruv: Billz kaliti tovarni tahrirlash huquqiga egami?
// Hech narsani o'zgartirmaydi: PATCH ga bo'sh tana {} yuboriladi (Billz 400/155 "o'zgartiriladigan maydon yo'q" yoki 403 qaytaradi).
// Tekshiruvdan keyin o'chiriladi.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const BASE = "https://api-admin.billz.ai";
const PLATFORM_ID = "7d4a4c38-dd84-4902-b744-0488b80a4c01";
const KEY_HASH = "01de33ae119a85f35ae4c88cf61ef737e5e7bebcdb4876c92d2153c0613a9737";

async function j(res: Response) {
  const t = await res.text();
  try { return JSON.parse(t); } catch { return t.slice(0, 300); }
}

export async function GET(req: Request) {
  const k = new URL(req.url).searchParams.get("k") ?? "";
  const h = createHash("sha256").update(k).digest();
  if (!timingSafeEqual(h, Buffer.from(KEY_HASH, "hex"))) return new NextResponse("Not found", { status: 404 });

  const secret = process.env.BILLZ_SECRET_TOKEN?.trim();
  if (!secret) return NextResponse.json({ error: "no token" });
  const hdr = { "Content-Type": "application/json", Accept: "application/json", "platform-id": PLATFORM_ID };
  const lr = await fetch(BASE + "/v1/auth/login", { method: "POST", headers: hdr, body: JSON.stringify({ secret_token: secret }), cache: "no-store" });
  const lb = await j(lr);
  const token = lb?.data?.access_token;
  if (!token) return NextResponse.json({ login: lr.status });
  const auth = { ...hdr, Authorization: "Bearer " + token };

  const pr = await fetch(BASE + "/v2/products?limit=2&page=1", { headers: auth, cache: "no-store" });
  const pb = await j(pr);
  const list = (pb?.products ?? pb?.data?.products ?? pb?.data ?? []) as Record<string, unknown>[];
  const first = Array.isArray(list) ? list[0] : undefined;
  const out: Record<string, unknown> = {
    login: lr.status,
    products_status: pr.status,
    products_top_keys: pb && typeof pb === "object" ? Object.keys(pb) : String(pb).slice(0, 200),
    product_keys: first ? Object.keys(first) : null,
    sample: first ? { id: first.id, name: first.name, sku: first.sku } : null,
  };
  if (first?.id) {
    const er = await fetch(BASE + "/v2/product/" + String(first.id) + "/patch-props", { method: "PATCH", headers: auth, body: "{}", cache: "no-store" });
    out.patch_status = er.status;
    out.patch_body = await j(er);
  }
  return NextResponse.json(out);
}
