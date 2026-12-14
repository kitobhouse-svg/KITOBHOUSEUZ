import { db } from "@/lib/db";

// Shaxsiy moliya va kitoblar uchun ma'lumotlar qatlami (faqat server, APP_PASSWORD kaliti bilan).

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export const EXPENSE_CATEGORIES = [
  "Oziq-ovqat",
  "Kafe va restoran",
  "Transport",
  "Uy-joy / ijara",
  "Kommunal",
  "Aloqa va internet",
  "Kiyim",
  "Sog'liq",
  "Ta'lim va kitoblar",
  "Ko'ngilochar",
  "Sovg'a va xayriya",
  "Oila",
  "Qarz to'lovi",
  "Biznes xarajati",
  "Boshqa",
];
export const INCOME_CATEGORIES = ["Ish haqi", "Do'kon / biznes", "Marketing xizmati", "Sovg'a", "Qarz qaytdi", "Boshqa"];

export type FinanceEntry = {
  id: number;
  type: "kirim" | "chiqim";
  amount: number;
  category: string;
  note: string;
  entry_date: string;
  created_at: string;
  account_id?: number | null;
  source?: string;
  recurring_id?: number | null;
};

export type BookNote = {
  id: number;
  title: string;
  author: string;
  genre: string;
  rating: number | null;
  status: "o'qilmoqda" | "o'qildi" | "tashlandi";
  finished_on: string | null;
  thoughts: string;
  quotes: string;
  created_at: string;
  updated_at: string;
};

export type AiSummary = { id: number; scope: "moliya" | "kitoblar"; period: string; body: string; model: string; created_at: string };

/* ---------- Sana yordamchilari (Toshkent vaqti) ---------- */

export function todayTashkent(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(new Date());
}

function parse(d: string) {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day));
}
export function iso(d: Date) {
  return d.toISOString().slice(0, 10);
}
export function addDays(d: string, n: number) {
  const x = parse(d);
  x.setUTCDate(x.getUTCDate() + n);
  return iso(x);
}

export type Period = "kun" | "hafta" | "oy" | "yil" | "hammasi";
export const PERIODS: { key: Period; label: string }[] = [
  { key: "kun", label: "Kun" },
  { key: "hafta", label: "Hafta" },
  { key: "oy", label: "Oy" },
  { key: "yil", label: "Yil" },
  { key: "hammasi", label: "Hammasi" },
];

const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
export function humanDate(d: string) {
  const x = parse(d);
  return `${x.getUTCDate()}-${MONTHS[x.getUTCMonth()]}`;
}
export function monthLabel(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

/** Davr chegaralari: [from, to] (ikkalasi ham kiradi). */
export function periodRange(p: Period, anchor: string): { from: string | null; to: string | null; label: string; prev: string; next: string } {
  const a = parse(anchor);
  if (p === "kun") {
    return { from: anchor, to: anchor, label: humanDate(anchor), prev: addDays(anchor, -1), next: addDays(anchor, 1) };
  }
  if (p === "hafta") {
    const dow = (a.getUTCDay() + 6) % 7; // dushanba = 0
    const from = addDays(anchor, -dow);
    const to = addDays(from, 6);
    return { from, to, label: `${humanDate(from)} – ${humanDate(to)}`, prev: addDays(from, -7), next: addDays(from, 7) };
  }
  if (p === "oy") {
    const y = a.getUTCFullYear();
    const m = a.getUTCMonth();
    const from = iso(new Date(Date.UTC(y, m, 1)));
    const to = iso(new Date(Date.UTC(y, m + 1, 0)));
    return {
      from,
      to,
      label: monthLabel(from.slice(0, 7)),
      prev: iso(new Date(Date.UTC(y, m - 1, 1))),
      next: iso(new Date(Date.UTC(y, m + 1, 1))),
    };
  }
  if (p === "yil") {
    const y = a.getUTCFullYear();
    return { from: `${y}-01-01`, to: `${y}-12-31`, label: `${y}-yil`, prev: `${y - 1}-01-01`, next: `${y + 1}-01-01` };
  }
  return { from: null, to: null, label: "Barcha vaqt", prev: anchor, next: anchor };
}

/* ---------- Moliya ---------- */

export async function getFinance(from: string | null, to: string | null): Promise<FinanceEntry[]> {
  const c = await db();
  let q = c.from("finance_entries").select("*").order("entry_date", { ascending: false }).order("id", { ascending: false });
  if (from) q = q.gte("entry_date", from);
  if (to) q = q.lte("entry_date", to);
  const rows = check(await q.limit(5000)) as FinanceEntry[];
  return rows.map((r) => ({ ...r, amount: Number(r.amount) }));
}

export async function addFinance(row: Omit<FinanceEntry, "id" | "created_at">) {
  const c = await db();
  check(await c.from("finance_entries").insert(row));
}

export async function deleteFinance(id: number) {
  const c = await db();
  check(await c.from("finance_entries").delete().eq("id", id));
}

export function sumBy(entries: FinanceEntry[]) {
  let income = 0;
  let expense = 0;
  const byCatExp: Record<string, number> = {};
  const byCatInc: Record<string, number> = {};
  for (const e of entries) {
    if (e.type === "kirim") {
      income += e.amount;
      byCatInc[e.category] = (byCatInc[e.category] ?? 0) + e.amount;
    } else {
      expense += e.amount;
      byCatExp[e.category] = (byCatExp[e.category] ?? 0) + e.amount;
    }
  }
  const sort = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1]);
  return { income, expense, balance: income - expense, expCats: sort(byCatExp), incCats: sort(byCatInc) };
}

/* ---------- Kitoblar ---------- */

export async function getBooks(): Promise<BookNote[]> {
  const c = await db();
  return check(
    await c.from("book_notes").select("*").order("finished_on", { ascending: false, nullsFirst: true }).order("id", { ascending: false }),
  ) as BookNote[];
}

export async function addBook(row: Omit<BookNote, "id" | "created_at" | "updated_at">) {
  const c = await db();
  check(await c.from("book_notes").insert(row));
}

export async function updateBook(id: number, row: Partial<BookNote>) {
  const c = await db();
  check(await c.from("book_notes").update({ ...row, updated_at: new Date().toISOString() }).eq("id", id));
}

export async function deleteBook(id: number) {
  const c = await db();
  check(await c.from("book_notes").delete().eq("id", id));
}

/* ---------- Claude xulosalari ---------- */

export async function getSummaries(scope: "moliya" | "kitoblar", limit = 5): Promise<AiSummary[]> {
  const c = await db();
  return check(
    await c.from("ai_summaries").select("*").eq("scope", scope).order("created_at", { ascending: false }).limit(limit),
  ) as AiSummary[];
}

export async function getSummary(id: number): Promise<AiSummary | null> {
  const c = await db();
  return check(await c.from("ai_summaries").select("*").eq("id", id).maybeSingle()) as AiSummary | null;
}

export async function saveSummary(row: Omit<AiSummary, "id" | "created_at">) {
  const c = await db();
  return check(await c.from("ai_summaries").insert(row).select("id").single()) as { id: number };
}

export async function deleteSummary(id: number) {
  const c = await db();
  check(await c.from("ai_summaries").delete().eq("id", id));
}
