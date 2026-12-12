// VAQTINCHA: 7 kunlik maslahat uchun jamlangan raqamlarni faqat server jurnaliga yozadi.
// Javobda hech qanday ma'lumot qaytmaydi.
import { NextResponse } from "next/server";
import * as B from "@/lib/billz-cached";
import { addDays, sumGeneral, tashkentToday } from "@/lib/billz";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function log(tag: string, v: unknown) {
  const s = JSON.stringify(v);
  for (let i = 0; i < s.length; i += 3000) console.log(`[snap] ${tag} ${i / 3000}: ${s.slice(i, i + 3000)}`);
}
const r0 = (n: number) => Math.round(n);

export async function GET() {
  try {
    const today = tashkentToday();
    const s7 = addDays(today, -6);
    const p7s = addDays(today, -13);
    const p7e = addDays(today, -7);
    const s30 = addDays(today, -29);
    const shops = await B.shops();
    log("shops", shops.map((s) => s.name));
    const shop = shops.find((s) => /kitob/i.test(s.name) && /book/i.test(s.name)) ?? shops.find((s) => /kitob/i.test(s.name)) ?? shops[0];
    if (!shop) return NextResponse.json({ ok: false });
    const [g14, txns, p7, p30, stock, sellers] = await Promise.all([
      B.general(shop.id, p7s, today, "day"),
      B.transactions(shop.id, s7, today),
      B.productSales(shop.id, s7, today),
      B.productSales(shop.id, s30, today),
      B.stock(shop.id, today),
      B.sellers(shop.id, s7, today),
    ]);
    const cur = g14.filter((r) => r.date.slice(0, 10) >= s7);
    const prev = g14.filter((r) => r.date.slice(0, 10) <= p7e);
    log("meta", { shop: shop.name, today, s7, p7s, p7e });
    log("days", cur.map((r) => ({ d: r.date.slice(0, 10), net: r0(r.net), gross: r0(r.gross), profit: r0(r.profit), disc: r0(r.discount), orders: r.orders, avg: r0(r.avgCheque), sold: r.sold, ret: r.returns, retSum: r0(r.returnedSum) })));
    const T = sumGeneral(cur), P = sumGeneral(prev);
    log("totals", { cur: { ...T }, prev: { ...P } });
    const sales = txns.filter((t) => t.type !== "RETURN");
    const hours: Record<string, [number, number]> = {};
    for (const t of sales) if (t.hour !== null) { const h = String(t.hour); hours[h] = hours[h] ?? [0, 0]; hours[h][0]++; hours[h][1] += r0(t.total); }
    const pay: Record<string, number> = {};
    for (const t of sales) for (const p of t.payments) pay[p.name] = (pay[p.name] ?? 0) + r0(p.sum);
    const qtyDist: Record<string, number> = {};
    for (const t of sales) { const k = t.qty >= 4 ? "4+" : String(Math.round(t.qty)); qtyDist[k] = (qtyDist[k] ?? 0) + 1; }
    const buckets = [[0, 50e3], [50e3, 100e3], [100e3, 200e3], [200e3, 500e3], [500e3, 1e12]].map(([a, b]) => sales.filter((t) => t.total >= a && t.total < b).length);
    const cashiers: Record<string, [number, number]> = {};
    for (const t of sales) { const k = t.cashier || "?"; cashiers[k] = cashiers[k] ?? [0, 0]; cashiers[k][0]++; cashiers[k][1] += r0(t.total); }
    const withCustomer = sales.filter((t) => t.customer).length;
    log("txns", { n: txns.length, sales: sales.length, returns: txns.length - sales.length, hours, pay, qtyDist, buckets, cashiers, withCustomer });
    const stockById = new Map(stock.map((s) => [s.id, s]));
    const top = [...p7].sort((a, b) => b.net - a.net).slice(0, 30).map((p) => ({ n: p.name, c: p.category, q: p.net, s: r0(p.netSales), pr: r0(p.profit), st: stockById.get(p.id)?.qty ?? null }));
    log("top7", top);
    const cat7: Record<string, [number, number, number]> = {};
    for (const p of p7) { cat7[p.category] = cat7[p.category] ?? [0, 0, 0]; cat7[p.category][0] += p.net; cat7[p.category][1] += r0(p.netSales); cat7[p.category][2] += r0(p.profit); }
    log("cat7", cat7);
    const lowMargin = p7.filter((p) => p.netSales > 0 && p.profit / p.netSales < 0.15).sort((a, b) => b.netSales - a.netSales).slice(0, 15).map((p) => ({ n: p.name, q: p.net, s: r0(p.netSales), pr: r0(p.profit) }));
    log("lowMargin7", lowMargin);
    const sold30 = new Map(p30.map((p) => [p.id, p]));
    const outBest = p30.filter((p) => p.net >= 2 && (stockById.get(p.id)?.qty ?? p.stockEnd) <= 0).sort((a, b) => b.net - a.net).slice(0, 20).map((p) => ({ n: p.name, q30: p.net, s30: r0(p.netSales) }));
    log("outOfStockBest30", outBest);
    const running = p7.filter((p) => { const s = stockById.get(p.id); return s && s.qty > 0 && s.qty <= 2; }).sort((a, b) => b.net - a.net).slice(0, 20).map((p) => ({ n: p.name, q7: p.net, st: stockById.get(p.id)?.qty }));
    log("runningOut7", running);
    const inStock = stock.filter((s) => s.qty > 0);
    const dead = inStock.filter((s) => !sold30.get(s.id)?.sold);
    const catStock: Record<string, [number, number, number]> = {};
    for (const s of inStock) { catStock[s.category] = catStock[s.category] ?? [0, 0, 0]; catStock[s.category][0] += s.qty; catStock[s.category][1] += r0(s.qty * s.retail); if (!sold30.get(s.id)?.sold) catStock[s.category][2] += r0(s.qty * s.retail); }
    log("stock", {
      types: inStock.length, units: inStock.reduce((a, s) => a + s.qty, 0), retail: r0(inStock.reduce((a, s) => a + s.qty * s.retail, 0)), supply: r0(inStock.reduce((a, s) => a + s.qty * s.supply, 0)),
      deadTypes: dead.length, deadUnits: dead.reduce((a, s) => a + s.qty, 0), deadRetail: r0(dead.reduce((a, s) => a + s.qty * s.retail, 0)), deadSupply: r0(dead.reduce((a, s) => a + s.qty * s.supply, 0)),
      soldTypes30: p30.filter((p) => p.net > 0).length,
    });
    log("catStock", catStock);
    log("deadTop", [...dead].sort((a, b) => b.qty * b.retail - a.qty * a.retail).slice(0, 20).map((s) => ({ n: s.name, c: s.category, q: s.qty, v: r0(s.qty * s.retail), li: s.lastImport.slice(0, 10) })));
    log("sellers", sellers.map((s) => ({ n: s.name, net: r0(s.net), o: s.orders, avg: r0(s.avgCheque) })));
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.log("[snap] error", (e as Error).message);
    return NextResponse.json({ ok: false });
  }
}
