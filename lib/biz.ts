import { db } from "@/lib/db";

// Biznes moliyasi: har bir yo'nalishning puli alohida, keyin bitta umumiy hisobotda jamlanadi.
// Kitob House: Billz (sof tushum, yalpi foyda) + shop_expenses. Uzum va Ulgurji: biz_entries jadvali.
// Shaxsiy pul (finance_entries) bu yerga qo'shilmaydi.

export type Channel = "kitob_house" | "uzum" | "ulgurji";
export const CHANNELS: { key: Channel; label: string; icon: string; href: string }[] = [
  { key: "kitob_house", label: "Kitob House", icon: "🏪", href: "/biznes/kitob-house" },
  { key: "uzum", label: "Uzum", icon: "🛒", href: "/biznes/uzum" },
  { key: "ulgurji", label: "Ulgurji savdo", icon: "📦", href: "/biznes/ulgurji" },
];
export const channelOf = (k: string) => CHANNELS.find((c) => c.key === k) ?? null;

export type EntryChannel = "uzum" | "ulgurji";
export const isEntryChannel = (k: unknown): k is EntryChannel => k === "uzum" || k === "ulgurji";

/** Tovar uchun to'lov: tannarx. Foyda hisobida chiqim, lekin alohida ko'rsatiladi. */
export const GOODS = "Tovar xaridi (tannarx)";

export const BIZ_CATS: Record<EntryChannel, { kirim: string[]; chiqim: string[] }> = {
  uzum: {
    kirim: ["Uzum'dan tushum", "Boshqa kirim"],
    chiqim: [GOODS, "Uzum komissiyasi", "Logistika va yetkazish", "Reklama", "Qadoq", "Qaytarish va jarima", "Boshqa"],
  },
  ulgurji: {
    kirim: ["Ulgurji sotuv", "Mijozdan qarz qaytdi", "Boshqa kirim"],
    chiqim: [GOODS, "Yetkazib berish va transport", "Ish haqi", "Reklama", "Qadoq", "Boshqa"],
  },
};

export type BizEntry = {
  id: number;
  channel: Channel;
  type: "kirim" | "chiqim";
  amount: number;
  category: string;
  note: string;
  counterparty: string;
  entry_date: string;
  source: string;
  created_at: string;
};

export type BizSum = { income: number; expense: number; goods: number; net: number; byCat: Record<string, number> };

export function sumBiz(list: BizEntry[]): BizSum {
  let income = 0;
  let expense = 0;
  let goods = 0;
  const byCat: Record<string, number> = {};
  for (const e of list) {
    if (e.type === "kirim") income += e.amount;
    else {
      expense += e.amount;
      if (e.category === GOODS) goods += e.amount;
    }
    const k = `${e.type}:${e.category}`;
    byCat[k] = (byCat[k] ?? 0) + e.amount;
  }
  return { income, expense, goods, net: income - expense, byCat };
}

// ───────── Davr ─────────

export type BizPeriod = { key: string; start: string; end: string; label: string };
export const BIZ_PERIODS: [string, string][] = [
  ["oy", "Bu oy"],
  ["otgan", "O'tgan oy"],
  ["30", "30 kun"],
  ["yil", "Bu yil"],
];

const OY = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const isDay = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
function shift(day: string, n: number) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function monthEnd(start: string) {
  const d = new Date(`${start}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1, 0);
  return d.toISOString().slice(0, 10);
}
export function bizDay(d: string) {
  return `${Number(d.slice(8, 10))} ${OY[Number(d.slice(5, 7)) - 1]}`;
}

export function resolveBizPeriod(sp: { davr?: string; dan?: string; gacha?: string }, today: string): BizPeriod {
  if (isDay(sp.dan) && isDay(sp.gacha) && sp.dan <= sp.gacha) {
    return { key: "oraliq", start: sp.dan, end: sp.gacha > today ? today : sp.gacha, label: `${bizDay(sp.dan)} – ${bizDay(sp.gacha)}` };
  }
  const mStart = `${today.slice(0, 7)}-01`;
  switch (sp.davr) {
    case "otgan": {
      const s = `${shift(mStart, -1).slice(0, 7)}-01`;
      return { key: "otgan", start: s, end: monthEnd(s), label: `${OY[Number(s.slice(5, 7)) - 1][0].toUpperCase()}${OY[Number(s.slice(5, 7)) - 1].slice(1)} ${s.slice(0, 4)}` };
    }
    case "30":
      return { key: "30", start: shift(today, -29), end: today, label: "Oxirgi 30 kun" };
    case "yil":
      return { key: "yil", start: `${today.slice(0, 4)}-01-01`, end: today, label: `${today.slice(0, 4)}-yil` };
    default:
      return { key: "oy", start: mStart, end: today, label: `${OY[Number(today.slice(5, 7)) - 1][0].toUpperCase()}${OY[Number(today.slice(5, 7)) - 1].slice(1)} ${today.slice(0, 4)}` };
  }
}

// ───────── Baza ─────────

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export async function getBizEntries(channel: Channel | null, from: string, to: string): Promise<BizEntry[]> {
  const c = await db();
  let q = c.from("biz_entries").select("*").gte("entry_date", from).lte("entry_date", to);
  if (channel) q = q.eq("channel", channel);
  const rows = check(await q.order("entry_date", { ascending: false }).order("id", { ascending: false }).limit(5000)) as BizEntry[];
  return rows.map((r) => ({ ...r, amount: Number(r.amount) }));
}

export async function addBizEntry(row: Omit<BizEntry, "id" | "created_at">) {
  const c = await db();
  check(await c.from("biz_entries").insert(row));
}

export async function deleteBizEntry(id: number) {
  const c = await db();
  check(await c.from("biz_entries").delete().eq("id", id));
}

export function som(v: number) {
  return Math.round(v).toLocaleString("ru-RU").replace(/[\s,]/g, " ") + " so'm";
}
