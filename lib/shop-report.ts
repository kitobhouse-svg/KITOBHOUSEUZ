// Do'konlar holati: Uzum (onlayn) va Billz (offlayn) bo'yicha bugun va oxirgi 7 kun.
// Faqat matn tayyorlaydi; yuborish lib/telegram.ts orqali faqat egaga.
import * as B from "@/lib/billz-cached";
import { hasBillz, sumGeneral, tashkentToday, addDays } from "@/lib/billz";
import { hasDb } from "@/lib/db";
import { getShopExpenses, sumExpenses } from "@/lib/shop-expenses";
import { getSupplierSummaries, totals } from "@/lib/shop-suppliers";
import { hasUzum, getShops as uzumShops, getSales as uzumSales, getStock as uzumStock, startOfTodayTashkent } from "@/lib/uzum";

const LOW_STOCK = 2;

function money(n: number) {
  return new Intl.NumberFormat("ru-RU").format(Math.round(n)) + " so'm";
}
function qty(n: number) {
  return new Intl.NumberFormat("ru-RU").format(Math.round(n * 100) / 100);
}
function short(s: string, max = 45) {
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}
function errText(e: unknown) {
  return short((e as Error)?.message ?? String(e), 120);
}

async function billzPart(today: string, weekStart: string): Promise<string[]> {
  if (!hasBillz()) return ["🏬 OFFLAYN DO'KONLAR", "Billz ulanmagan (BILLZ_SECRET_TOKEN yo'q)."];
  const out: string[] = ["🏬 OFFLAYN DO'KONLAR (Billz)"];
  let shops: { id: string; name: string }[] = [];
  try {
    shops = await B.shops();
  } catch (e) {
    return [...out, "Do'konlar ro'yxatini olib bo'lmadi: " + errText(e)];
  }
  if (!shops.length) return [...out, "Billz'da do'kon topilmadi."];

  for (const shop of shops) {
    out.push("", `📍 ${shop.name}`);
    try {
      const [dayRows, weekRows, products] = await Promise.all([
        B.general(shop.id, today, today, "day"),
        B.general(shop.id, weekStart, today, "day"),
        B.productSales(shop.id, weekStart, today),
      ]);
      const d = sumGeneral(dayRows);
      const w = sumGeneral(weekRows);
      out.push(
        `Bugun: sof tushum ${money(d.net)} · ${d.orders} ta chek · o'rtacha chek ${money(d.avgCheque)}`,
        `7 kun: sof tushum ${money(w.net)} · ${w.orders} ta chek · o'rtacha chek ${money(w.avgCheque)}`,
      );
      if (hasDb()) {
        try {
          const exps = await getShopExpenses(shop.id, weekStart, today);
          if (exps.length) {
            const ed = sumExpenses(exps.filter((e) => e.expense_date === today));
            const ew = sumExpenses(exps);
            out.push(
              `Xarajat bugun: ${money(ed.all)} · sof foyda ${money(d.profit - ed.operating)}`,
              `Xarajat 7 kun: ${money(ew.all)} · sof foyda ${money(w.profit - ew.operating)}`,
            );
          }
        } catch (e) {
          out.push("Xarajatlarni olib bo'lmadi: " + errText(e));
        }
        try {
          const sups = await getSupplierSummaries(shop.id, today);
          const st = totals(sups, today, 7);
          if (st.debt > 0) {
            out.push(`Yetkazib beruvchilarga qarz: ${money(st.debt)}${st.overdue ? ` · muddati o'tgan ${money(st.overdue)}` : ""}${st.dueSoon ? ` · 7 kunda to'lanadi ${money(st.dueSoon)}` : ""}`);
          }
        } catch (e) {
          out.push("Yetkazib beruvchilarni olib bo'lmadi: " + errText(e));
        }
      }
      if (w.returns > 0) out.push(`Qaytarishlar (7 kun): ${w.returns} ta, ${money(w.returnedSum)}`);

      const top = products.filter((p) => p.net > 0).sort((a, b) => b.net - a.net || b.gross - a.gross).slice(0, 5);
      if (top.length) {
        out.push("Eng ko'p sotilgan (7 kun):");
        top.forEach((p, i) => out.push(`${i + 1}. ${short(p.name)} — ${qty(p.net)} dona`));
      } else {
        out.push("7 kunda sotilgan kitob yo'q.");
      }

      const low = products
        .filter((p) => p.net > 0 && p.stockEnd >= 0 && p.stockEnd <= LOW_STOCK) // manfiy qoldiq (masalan, print xizmati) chiqmasin
        .sort((a, b) => a.stockEnd - b.stockEnd || b.net - a.net);
      if (low.length) {
        out.push(`⚠️ Sotilayotgan, lekin kam qolgan (${LOW_STOCK} tadan kam yoki teng): ${low.length} ta`);
        low.slice(0, 5).forEach((p) => out.push(`• ${short(p.name)} — qoldiq ${qty(p.stockEnd)}`));
        if (low.length > 5) out.push(`…yana ${low.length - 5} ta`);
      }
    } catch (e) {
      out.push("Ma'lumot olinmadi: " + errText(e));
    }
  }
  return out;
}

async function uzumPart(): Promise<string[]> {
  if (!hasUzum()) return ["🛒 ONLAYN DO'KON", "Uzum ulanmagan (UZUM_API_KEY yo'q)."];
  const out: string[] = ["🛒 ONLAYN DO'KON (Uzum Market)"];
  try {
    const shops = await uzumShops();
    if (!shops.length) return [...out, "Uzum'da do'kon topilmadi."];
    const ids = shops.map((s) => s.id);
    const now = Date.now();
    const todayStart = startOfTodayTashkent(now);
    const weekStart = todayStart - 6 * 24 * 3600 * 1000;
    const [sales, stock] = await Promise.all([uzumSales(ids, weekStart, now), uzumStock(ids)]);

    out.push(`📍 ${shops.map((s) => s.name).join(", ")}`);
    const products = new Set(stock.map((r) => r.productId)).size;
    const inStock = stock.reduce((a, r) => a + r.total, 0);
    out.push(products ? `Mahsulotlar: ${products} ta, omborda ${qty(inStock)} dona` : "Mahsulotlar: hozircha yo'q (do'kon bo'sh)");

    const sum = (list: typeof sales) => ({
      revenue: list.reduce((a, s) => a + s.revenue, 0),
      orders: new Set(list.map((s) => s.orderId)).size,
    });
    const d = sum(sales.filter((s) => s.date >= todayStart));
    const w = sum(sales);
    out.push(
      `Bugun: ${money(d.revenue)} · ${d.orders} ta buyurtma`,
      `7 kun: ${money(w.revenue)} · ${w.orders} ta buyurtma${w.orders ? ` · o'rtacha ${money(w.revenue / w.orders)}` : ""}`,
    );

    const byTitle = new Map<string, number>();
    for (const s of sales) byTitle.set(s.title, (byTitle.get(s.title) ?? 0) + s.qty);
    const top = [...byTitle.entries()].filter(([, q]) => q > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
    if (top.length) {
      out.push("Eng ko'p sotilgan (7 kun):");
      top.forEach(([t, q], i) => out.push(`${i + 1}. ${short(t)} — ${qty(q)} dona`));
    }
    const low = stock.filter((r) => r.total <= LOW_STOCK && r.sold > 0);
    if (low.length) {
      out.push(`⚠️ Kam qolgan: ${low.length} ta`);
      low.slice(0, 5).forEach((r) => out.push(`• ${short(r.title)} — qoldiq ${qty(r.total)}`));
    }
  } catch (e) {
    out.push("Ma'lumot olinmadi: " + errText(e));
  }
  return out;
}

export async function buildShopReport(): Promise<string> {
  const today = tashkentToday();
  const weekStart = addDays(today, -6);
  const [offline, online] = await Promise.all([billzPart(today, weekStart), uzumPart()]);
  const [y, m, d] = today.split("-");
  return [
    `📊 Kitob House — do'konlar holati`,
    `${d}.${m}.${y} · 7 kun: ${weekStart.slice(8)}.${weekStart.slice(5, 7)} – ${d}.${m}`,
    "",
    ...offline,
    "",
    ...online,
    "",
    "Yangilash: /holat",
  ].join("\n");
}

/** Telegram 4096 belgidan uzun xabarni qatorlar bo'yicha bo'ladi. */
export function splitMessage(text: string, max = 3900): string[] {
  const parts: string[] = [];
  let cur = "";
  for (const line of text.split("\n")) {
    if ((cur + "\n" + line).length > max && cur) {
      parts.push(cur);
      cur = line;
    } else {
      cur = cur ? cur + "\n" + line : line;
    }
  }
  if (cur) parts.push(cur);
  return parts;
}
