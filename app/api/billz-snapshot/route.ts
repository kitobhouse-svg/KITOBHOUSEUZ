// VAQTINCHA: bugungi raqamlarni faqat jurnalga yozadi, javobda ma'lumot yo'q.
import { NextResponse } from "next/server";
import { addDays, getGeneral, getShops, getTransactions, sumGeneral, tashkentToday } from "@/lib/billz";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const today = tashkentToday();
    const shop = (await getShops(true)).find((s) => /kitob\s*house/i.test(s.name));
    if (!shop) return NextResponse.json({ ok: false });
    const [tx, g, ty, gy] = await Promise.all([getTransactions(shop.id, today, today), getGeneral(shop.id, today, today, "day"), getTransactions(shop.id, addDays(today, -1), addDays(today, -1)), getGeneral(shop.id, addDays(today, -1), addDays(today, -1), "day")]);
    const T = sumGeneral(g), Y = sumGeneral(gy);
    const pay: Record<string, number> = {};
    for (const t of tx) for (const p of t.payments) pay[p.name] = (pay[p.name] ?? 0) + p.sum;
    console.log(`[chk] shop=${shop.name} today=${today} txns=${tx.length} txSum=${tx.reduce((a, t) => a + (t.type === "RETURN" ? -t.total : t.total), 0)} gen net=${T.net} gross=${T.gross} orders=${T.orders} pay=${JSON.stringify(pay)} times=${tx.map((t) => t.date.slice(11, 16)).join(",")} types=${[...new Set(tx.map((t) => t.type))].join(",")}`);
    console.log(`[chk] yesterday txns=${ty.length} txSum=${ty.reduce((a, t) => a + (t.type === "RETURN" ? -t.total : t.total), 0)} gen net=${Y.net} orders=${Y.orders} rawDate=${ty[0]?.date}`);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.log("[chk] error", (e as Error).message);
    return NextResponse.json({ ok: false });
  }
}
