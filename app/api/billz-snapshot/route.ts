// VAQTINCHA: oxirgi 7 kunlik tushumni egaga Telegramga bir marta yuboradi. Javobda ma'lumot yo'q.
import { NextResponse } from "next/server";
import { addDays, getGeneral, getShops, tashkentToday } from "@/lib/billz";
import { getOwnerChat, getSetting, setSetting } from "@/lib/db";
import { sendMessage } from "@/lib/telegram";
export const dynamic = "force-dynamic";
const OY = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const som = (v: number) => Math.round(v).toLocaleString("ru-RU").replace(/[\s,]/g, " ") + " so'm";
export async function GET() {
  try {
    const key = "adhoc_7kun_2026-12-14";
    if (await getSetting(key)) return NextResponse.json({ ok: true, already: true });
    const today = tashkentToday();
    const start = addDays(today, -6);
    const shop = (await getShops(true)).find((s) => /kitob\s*house/i.test(s.name));
    const owner = await getOwnerChat();
    if (!shop || !owner) return NextResponse.json({ ok: false });
    const rows = await getGeneral(shop.id, start, today, "day");
    const byDay = new Map(rows.map((r) => [r.date.slice(0, 10), r.net]));
    const lines: string[] = [];
    let total = 0;
    for (let i = 0; i < 7; i++) {
      const d = addDays(start, i);
      const v = byDay.get(d) ?? 0;
      total += v;
      lines.push(`${Number(d.slice(8, 10))} ${OY[Number(d.slice(5, 7)) - 1]}: ${som(v)}`);
    }
    await sendMessage(owner.chat_id, lines.join("\n"));
    await setSetting(key, new Date().toISOString());
    console.log(`[adhoc7] sent days=${start}..${today} total=${Math.round(total)} lines=${JSON.stringify(lines)}`);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.log("[adhoc7] error", (e as Error).message);
    return NextResponse.json({ ok: false });
  }
}
