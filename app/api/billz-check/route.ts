// VAQTINCHA: Billz ulanishini tekshirish uchun. Faqat sonlar va holat kodlari, hech qanday nom yoki summa qaytarmaydi.
import { NextResponse } from "next/server";
import { BillzError, addDays, getGeneral, getProductSales, getSellers, getShops, getStock, getTransactions, hasBillz, tashkentToday } from "@/lib/billz";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function probe(fn: () => Promise<number>) {
  try {
    return { ok: true, rows: await fn() };
  } catch (e) {
    return { ok: false, status: e instanceof BillzError ? e.status : 0, error: String((e as Error).message).slice(0, 120) };
  }
}

export async function GET() {
  if (!hasBillz()) return NextResponse.json({ configured: false });
  const today = tashkentToday();
  const start = addDays(today, -29);
  let shops: { id: string }[] = [];
  const shopsRes = await probe(async () => (shops = await getShops()).length);
  const perShop = [];
  for (const [i, s] of shops.entries()) {
    perShop.push({
      shop: i + 1,
      general: await probe(async () => (await getGeneral(s.id, start, today, "day")).length),
      txns: await probe(async () => (await getTransactions(s.id, start, today)).length),
      products: await probe(async () => (await getProductSales(s.id, start, today)).products.length),
      sellers: await probe(async () => (await getSellers(s.id, start, today)).length),
      stock: await probe(async () => (await getStock(s.id, today)).length),
    });
  }
  return NextResponse.json({ configured: true, shops: shopsRes, perShop });
}
