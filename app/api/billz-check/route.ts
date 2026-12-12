// VAQTINCHA: Billz ulanishini tekshirish uchun. Faqat sonlar va holat kodlari, hech qanday nom yoki summa qaytarmaydi.
import { NextResponse } from "next/server";
import { BillzError, addDays, getGeneral, getProductSales, getShops, getStock, getTransactions, hasBillz, sumGeneral, tashkentToday } from "@/lib/billz";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function probe<T>(fn: () => Promise<T>) {
  try {
    return { ok: true, v: await fn() };
  } catch (e) {
    return { ok: false, status: e instanceof BillzError ? e.status : 0, error: String((e as Error).message).slice(0, 120) };
  }
}
const pattern = (s: string) => s.replace(/\d/g, "9");

export async function GET() {
  if (!hasBillz()) return NextResponse.json({ configured: false });
  const today = tashkentToday();
  const start = addDays(today, -29);
  let shops: { id: string }[] = [];
  const allowed = await probe(async () => (shops = await getShops(true)).length);
  const all = await probe(async () => (await getShops(false)).length);
  const perShop = [];
  for (const [i, s] of shops.entries()) {
    perShop.push({
      shop: i + 1,
      general: await probe(async () => {
        const g = await getGeneral(s.id, start, today, "day");
        const t = sumGeneral(g);
        return { rows: g.length, datePattern: pattern(g[0]?.date ?? ""), netPositive: t.net > 0, ordersPositive: t.orders > 0, profitPositive: t.profit > 0 };
      }),
      txns: await probe(async () => {
        const x = await getTransactions(s.id, start, today);
        return { rows: x.length, datePattern: pattern(x[0]?.date ?? ""), withHour: x.filter((t) => t.hour !== null).length, types: [...new Set(x.map((t) => t.type))], withPayments: x.filter((t) => t.payments.length).length };
      }),
      products: await probe(async () => {
        const p = await getProductSales(s.id, start, today);
        return { rows: p.rawRows, products: p.products.length, withCategory: p.products.filter((x) => x.category !== "Kategoriyasiz").length };
      }),
      stock: await probe(async () => {
        const st = await getStock(s.id, today);
        return { rows: st.length, positive: st.filter((x) => x.qty > 0).length, withRetail: st.filter((x) => x.retail > 0).length, withSupply: st.filter((x) => x.supply > 0).length };
      }),
    });
  }
  return NextResponse.json({ configured: true, allowedShops: allowed, allShops: all, perShop });
}
