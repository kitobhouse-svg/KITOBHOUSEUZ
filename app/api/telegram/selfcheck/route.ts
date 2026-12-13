// VAQTINCHALIK: yangi bo'limlar tekshiruvi. Faqat holat, hech qanday summa yoki matn qaytarmaydi.
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { getBooks, getFinance, getSummaries } from "@/lib/personal";
import { askClaude } from "@/lib/ai";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  const out: Record<string, unknown> = {};
  try {
    out.finance = (await getFinance(null, null)).length;
    out.books = (await getBooks()).length;
    out.summaries = (await getSummaries("moliya")).length;
  } catch (e) {
    out.dbError = (e as Error).message;
  }
  const h = await headers();
  out.oidcHeader = Boolean(h.get("x-vercel-oidc-token"));
  out.oidcEnv = Boolean(process.env.VERCEL_OIDC_TOKEN);
  try {
    const r = await askClaude("Javobni bitta so'z bilan bering.", "Salom deb yozing.", 20);
    out.ai = { ok: true, model: r.model, len: r.text.length };
  } catch (e) {
    out.ai = { ok: false, error: (e as Error).message.slice(0, 300) };
  }
  return NextResponse.json(out);
}
