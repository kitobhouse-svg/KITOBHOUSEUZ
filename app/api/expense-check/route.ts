// VAQTINCHA: xarajat va foyda hisobini tekshirish, faqat jurnalga yozadi, javobda ma'lumot yo'q.
import { NextResponse } from "next/server";
import { getGeneral, getProductSales, getShops, monthStart, sumGeneral, tashkentToday } from "@/lib/billz";
import { getShopExpenses, sumExpenses } from "@/lib/shop-expenses";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const today = tashkentToday();
    const start = monthStart(today);
    for (const shop of await getShops(true)) {
      const [g, p, ex] = await Promise.all([getGeneral(shop.id, start, today, "day"), getProductSales(shop.id, start, today), getShopExpenses(shop.id, start, today)]);
      const T = sumGeneral(g), E = sumExpenses(ex);
      const noCost = p.products.filter((x) => x.netSales > 0 && x.profit >= x.netSales * 0.999);
      console.log(`[xchk] ${shop.name} ${start}..${today} net=${T.net} gp=${T.profit} margin=${T.margin.toFixed(1)} exp=${E.all}/${ex.length} noCost=${noCost.length} noCostSum=${noCost.reduce((a, x) => a + x.netSales, 0)} names=${noCost.slice(0, 8).map((x) => x.name).join("|")}`);
      console.log(`[xchk] days ${g.map((r) => `${r.date.slice(0, 19)}:${Math.round(r.net)}/${Math.round(r.profit)}`).join(" ")}`);
      console.log(`[xchk] rows ${ex.map((e) => `${e.expense_date}:${e.amount}:${e.category}`).join(" ")}`);
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.log("[xchk] error", (e as Error).message);
    return NextResponse.json({ ok: false });
  }
}
