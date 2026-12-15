import { db, getSetting } from "@/lib/db";
import { addDays, todayTashkent, type FinanceEntry } from "@/lib/personal";

// Shaxsiy moliya tizimi: hisoblar, toifalar, o'tkazmalar, byudjet, maqsadlar, qarzlar, doimiy to'lovlar.
// Hammasi faqat serverda, APP_PASSWORD kaliti bilan (RLS).

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}
const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

export type Currency = "UZS" | "USD";
export type AccountKind = "naqd" | "karta" | "bank" | "elektron" | "jamgarma" | "boshqa";
export const ACCOUNT_KINDS: { key: AccountKind; label: string; icon: string }[] = [
  { key: "naqd", label: "Naqd pul", icon: "💵" },
  { key: "karta", label: "Plastik karta", icon: "💳" },
  { key: "bank", label: "Bank hisobi / omonat", icon: "🏦" },
  { key: "elektron", label: "Elektron hamyon", icon: "📱" },
  { key: "jamgarma", label: "Jamg'arma", icon: "🏦" },
  { key: "boshqa", label: "Boshqa", icon: "📦" },
];

export type Account = {
  id: number;
  name: string;
  kind: AccountKind;
  currency: Currency;
  opening_balance: number;
  opening_date: string;
  icon: string;
  is_archived: boolean;
  sort: number;
  note: string;
  balance: number;
  last_checked_on: string | null;
};

export type Need = "zarur" | "ixtiyoriy" | "biznes";
export const NEED_LABEL: Record<Need, string> = { zarur: "Zarur", ixtiyoriy: "Ixtiyoriy", biznes: "Biznes" };

export type Category = {
  id: number;
  type: "kirim" | "chiqim";
  name: string;
  parent_id: number | null;
  need: Need | null;
  icon: string;
  sort: number;
  is_archived: boolean;
};

export type Transfer = {
  id: number;
  from_account_id: number;
  to_account_id: number;
  amount: number;
  to_amount: number | null;
  transfer_date: string;
  note: string;
};

export type Budget = { id: number; month: string; category: string; amount: number };

export type Goal = {
  id: number;
  name: string;
  icon: string;
  target_amount: number;
  currency: Currency;
  target_date: string | null;
  priority: number;
  status: "faol" | "bajarildi" | "toxtatildi";
  note: string;
  saved: number;
  created_at: string;
};
export type GoalContribution = { id: number; goal_id: number; amount: number; contrib_date: string; note: string };

export type Debt = {
  id: number;
  kind: "oldim" | "berdim";
  person: string;
  amount: number;
  currency: Currency;
  account_id: number | null;
  start_date: string;
  due_date: string | null;
  note: string;
  closed_at: string | null;
  paid: number;
  remaining: number;
};
export type DebtPayment = { id: number; debt_id: number; amount: number; pay_date: string; account_id: number | null; note: string };

export type Frequency = "haftalik" | "oylik" | "choraklik" | "yillik";
export const FREQUENCIES: { key: Frequency; label: string; perMonth: number }[] = [
  { key: "haftalik", label: "Har hafta", perMonth: 52 / 12 },
  { key: "oylik", label: "Har oy", perMonth: 1 },
  { key: "choraklik", label: "Har 3 oyda", perMonth: 1 / 3 },
  { key: "yillik", label: "Har yili", perMonth: 1 / 12 },
];

export type Recurring = {
  id: number;
  name: string;
  type: "kirim" | "chiqim";
  amount: number;
  category: string;
  account_id: number | null;
  frequency: Frequency;
  next_date: string;
  is_active: boolean;
  note: string;
};

export type BalanceCheck = {
  id: number;
  account_id: number;
  checked_on: string;
  actual_balance: number;
  expected_balance: number | null;
  note: string;
};

/* ---------- Sana yordamchilari ---------- */

export function monthStart(d: string) {
  return d.slice(0, 7) + "-01";
}
export function monthEnd(ym: string) {
  const [y, m] = ym.slice(0, 7).split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}
export function addMonths(d: string, n: number) {
  const [y, m, day] = d.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, last));
  return target.toISOString().slice(0, 10);
}
export function nextDate(d: string, f: Frequency) {
  if (f === "haftalik") return addDays(d, 7);
  if (f === "oylik") return addMonths(d, 1);
  if (f === "choraklik") return addMonths(d, 3);
  return addMonths(d, 12);
}
export function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
}

/* ---------- Valyuta ---------- */

/** USD kursi: Sozlamalarda qo'lda kiritilgan bo'lsa o'sha, aks holda Markaziy bank kursi. */
export async function getUsdRate(): Promise<{ rate: number | null; source: "qo'lda" | "MB" | null; date?: string }> {
  try {
    const manual = Number(await getSetting("fin_usd_rate"));
    if (manual > 0) return { rate: manual, source: "qo'lda" };
  } catch {}
  const cbu = await getCbuRate();
  if (cbu) return { rate: cbu.rate, source: "MB", date: cbu.date };
  return { rate: null, source: null };
}

export async function getCbuRate(): Promise<{ rate: number; date: string } | null> {
  try {
    const res = await fetch("https://cbu.uz/uz/arkhiv-kursov-valyut/json/USD/", {
      next: { revalidate: 21600 },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { Rate?: string; Date?: string }[];
    const rate = Number(j?.[0]?.Rate);
    return rate > 0 ? { rate, date: j[0].Date ?? "" } : null;
  } catch {
    return null;
  }
}

export function toUzs(amount: number, currency: Currency | null | undefined, rate: number | null) {
  if (currency === "USD") return rate ? amount * rate : 0;
  return amount;
}

/* ---------- Hisoblar ---------- */

export async function getAccounts(includeArchived = false): Promise<Account[]> {
  const c = await db();
  let q = c.from("fin_account_balances").select("*").order("sort").order("id");
  if (!includeArchived) q = q.eq("is_archived", false);
  const rows = check(await q) as Account[];
  return rows.map((r) => ({ ...r, opening_balance: num(r.opening_balance), balance: num(r.balance) }));
}

export async function getAccount(id: number): Promise<Account | null> {
  const c = await db();
  const r = check(await c.from("fin_account_balances").select("*").eq("id", id).maybeSingle()) as Account | null;
  return r ? { ...r, opening_balance: num(r.opening_balance), balance: num(r.balance) } : null;
}

export async function insertRow(table: string, row: Record<string, unknown>) {
  const c = await db();
  return check(await c.from(table).insert(row).select("id").single()) as { id: number };
}
export async function updateRow(table: string, id: number, patch: Record<string, unknown>) {
  const c = await db();
  check(await c.from(table).update(patch).eq("id", id));
}
export async function deleteRow(table: string, id: number) {
  const c = await db();
  check(await c.from(table).delete().eq("id", id));
}

/* ---------- Toifalar ---------- */

export async function getCategories(includeArchived = false): Promise<Category[]> {
  const c = await db();
  let q = c.from("fin_categories").select("*").order("sort").order("name");
  if (!includeArchived) q = q.eq("is_archived", false);
  return check(await q) as Category[];
}

export type CatTree = { group: Category; children: Category[] }[];

export function catTree(cats: Category[], type: "kirim" | "chiqim"): CatTree {
  const list = cats.filter((c) => c.type === type);
  return list
    .filter((c) => !c.parent_id)
    .map((g) => ({ group: g, children: list.filter((c) => c.parent_id === g.id) }));
}

/** Toifa nomidan guruh nomini topadi (guruhning o'zi bo'lsa o'zini qaytaradi). Noma'lum nom o'z holicha qoladi. */
export function makeGroupOf(cats: Category[]) {
  const byKey = new Map(cats.map((c) => [`${c.type}|${c.name}`, c]));
  const byId = new Map(cats.map((c) => [c.id, c]));
  return (type: "kirim" | "chiqim", name: string) => {
    const c = byKey.get(`${type}|${name}`);
    if (!c) return name;
    if (c.parent_id) return byId.get(c.parent_id)?.name ?? name;
    return c.name;
  };
}

export function makeNeedOf(cats: Category[]) {
  const byKey = new Map(cats.map((c) => [`${c.type}|${c.name}`, c]));
  const byId = new Map(cats.map((c) => [c.id, c]));
  return (name: string): Need => {
    const c = byKey.get(`chiqim|${name}`);
    if (!c) return "ixtiyoriy";
    if (c.need) return c.need;
    const p = c.parent_id ? byId.get(c.parent_id) : null;
    return p?.need ?? "ixtiyoriy";
  };
}

/* ---------- O'tkazmalar, tekshiruvlar ---------- */

export async function getTransfers(from: string | null, to: string | null, limit = 200): Promise<Transfer[]> {
  const c = await db();
  let q = c.from("fin_transfers").select("*").order("transfer_date", { ascending: false }).order("id", { ascending: false });
  if (from) q = q.gte("transfer_date", from);
  if (to) q = q.lte("transfer_date", to);
  const rows = check(await q.limit(limit)) as Transfer[];
  return rows.map((r) => ({ ...r, amount: num(r.amount), to_amount: r.to_amount === null ? null : num(r.to_amount) }));
}

export async function getChecks(limit = 30): Promise<BalanceCheck[]> {
  const c = await db();
  const rows = check(await c.from("fin_balance_checks").select("*").order("checked_on", { ascending: false }).order("id", { ascending: false }).limit(limit)) as BalanceCheck[];
  return rows.map((r) => ({ ...r, actual_balance: num(r.actual_balance), expected_balance: r.expected_balance === null ? null : num(r.expected_balance) }));
}

/* ---------- Byudjet ---------- */

export async function getBudgets(month: string): Promise<Budget[]> {
  const c = await db();
  const rows = check(await c.from("fin_budgets").select("*").eq("month", monthStart(month))) as Budget[];
  return rows.map((r) => ({ ...r, amount: num(r.amount) }));
}

/** Byudjet yo'q oy uchun: eng yaqin oldingi oyning byudjeti (taklif sifatida). */
export async function getLatestBudgetsBefore(month: string): Promise<Budget[]> {
  const c = await db();
  const last = check(await c.from("fin_budgets").select("month").lt("month", monthStart(month)).order("month", { ascending: false }).limit(1)) as { month: string }[];
  return last.length ? getBudgets(last[0].month) : [];
}

export async function upsertBudgets(rows: { month: string; category: string; amount: number }[]) {
  if (!rows.length) return;
  const c = await db();
  check(await c.from("fin_budgets").upsert(rows, { onConflict: "month,category" }));
}

export async function deleteBudget(month: string, category: string) {
  const c = await db();
  check(await c.from("fin_budgets").delete().eq("month", monthStart(month)).eq("category", category));
}

/* ---------- Maqsadlar ---------- */

export async function getGoals(): Promise<Goal[]> {
  const c = await db();
  const rows = check(await c.from("fin_goal_progress").select("*").order("status").order("priority").order("id")) as Goal[];
  return rows.map((r) => ({ ...r, target_amount: num(r.target_amount), saved: num(r.saved) }));
}

export async function getContributions(limit = 100): Promise<GoalContribution[]> {
  const c = await db();
  const rows = check(await c.from("fin_goal_contributions").select("*").order("contrib_date", { ascending: false }).order("id", { ascending: false }).limit(limit)) as GoalContribution[];
  return rows.map((r) => ({ ...r, amount: num(r.amount) }));
}

/* ---------- Qarzlar ---------- */

export async function getDebts(): Promise<Debt[]> {
  const c = await db();
  const rows = check(await c.from("fin_debt_status").select("*").order("closed_at", { ascending: true, nullsFirst: true }).order("due_date", { ascending: true, nullsFirst: false })) as Debt[];
  return rows.map((r) => ({ ...r, amount: num(r.amount), paid: num(r.paid), remaining: num(r.remaining) }));
}

export async function getDebt(id: number): Promise<Debt | null> {
  const c = await db();
  const r = check(await c.from("fin_debt_status").select("*").eq("id", id).maybeSingle()) as Debt | null;
  return r ? { ...r, amount: num(r.amount), paid: num(r.paid), remaining: num(r.remaining) } : null;
}

export async function getDebtPayments(): Promise<DebtPayment[]> {
  const c = await db();
  const rows = check(await c.from("fin_debt_payments").select("*").order("pay_date", { ascending: false }).order("id", { ascending: false }).limit(300)) as DebtPayment[];
  return rows.map((r) => ({ ...r, amount: num(r.amount) }));
}

/* ---------- Doimiy to'lovlar ---------- */

export async function getRecurring(includeInactive = true): Promise<Recurring[]> {
  const c = await db();
  let q = c.from("fin_recurring").select("*").order("is_active", { ascending: false }).order("next_date");
  if (!includeInactive) q = q.eq("is_active", true);
  const rows = check(await q) as Recurring[];
  return rows.map((r) => ({ ...r, amount: num(r.amount) }));
}

export async function getRecurringOne(id: number): Promise<Recurring | null> {
  const c = await db();
  const r = check(await c.from("fin_recurring").select("*").eq("id", id).maybeSingle()) as Recurring | null;
  return r ? { ...r, amount: num(r.amount) } : null;
}

/* ---------- Hisob-kitob ---------- */

export type Totals = { income: number; expense: number; balance: number };

/** Yozuvlar summasi so'mda (USD hisobdagi yozuvlar kurs bo'yicha). */
export function entryUzs(e: FinanceEntry, accCur: Map<number, Currency>, rate: number | null) {
  const cur = e.account_id ? accCur.get(e.account_id) : "UZS";
  return toUzs(e.amount, cur ?? "UZS", rate);
}

export function totals(entries: FinanceEntry[], accCur: Map<number, Currency>, rate: number | null, filter?: (e: FinanceEntry) => boolean): Totals {
  let income = 0;
  let expense = 0;
  for (const e of entries) {
    if (filter && !filter(e)) continue;
    const v = entryUzs(e, accCur, rate);
    if (e.type === "kirim") income += v;
    else expense += v;
  }
  return { income, expense, balance: income - expense };
}

export function accCurrencyMap(accounts: Account[]) {
  return new Map(accounts.map((a) => [a.id, a.currency] as [number, Currency]));
}

export function fmt(n: number) {
  return new Intl.NumberFormat("ru-RU").format(Math.round(n)).replace(/ /g, " ");
}
export function money(n: number, cur: Currency | null | undefined = "UZS") {
  if (cur === "USD") return "$" + new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(n);
  return fmt(n) + " so'm";
}

/** "45 000", "1,5 mln", "45k", "45 ming" kabi yozuvlarni songa aylantiradi. */
export function parseAmount(raw: unknown): number {
  let s = String(raw ?? "").trim().toLowerCase().replace(/ /g, " ");
  let mult = 1;
  if (/(mln|million)/.test(s)) mult = 1_000_000;
  else if (/(ming|k\b|тыс)/.test(s)) mult = 1000;
  s = s.replace(/[^\d.,-]/g, "");
  if (/^\d{1,3}([ ,.]\d{3})+$/.test(s) && mult === 1) s = s.replace(/[ ,.]/g, "");
  s = s.replace(/\s/g, "").replace(",", ".");
  const n = Number(s) * mult;
  return isFinite(n) ? n : NaN;
}

export function isDate(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
}

export { todayTashkent };

export async function getEntry(id: number): Promise<FinanceEntry | null> {
  const c = await db();
  const r = check(await c.from("finance_entries").select("*").eq("id", id).maybeSingle()) as FinanceEntry | null;
  return r ? { ...r, amount: num(r.amount) } : null;
}

/** Claude xulosasi uchun hisoblar, byudjet, maqsad, qarz va doimiy to'lovlar haqida qisqa matn. */
export async function financeContext(anchor: string, entries: FinanceEntry[]): Promise<string> {
  try {
    const [accounts, cats, budgets, goals, debts, recurring, fx] = await Promise.all([
      getAccounts(),
      getCategories(true),
      getBudgets(monthStart(anchor)),
      getGoals(),
      getDebts(),
      getRecurring(false),
      getUsdRate(),
    ]);
    const rate = fx.rate;
    const accCur = accCurrencyMap(accounts);
    const needOf = makeNeedOf(cats);
    const groupOf = makeGroupOf(cats);
    const out: string[] = [];
    out.push(`USD kursi: ${rate ? fmt(rate) + " so'm" : "noma'lum"}.`);
    if (accounts.length) {
      const total = accounts.reduce((s, a) => s + toUzs(a.balance, a.currency, rate), 0);
      out.push(`Hisoblar (joriy qoldiq): ${accounts.map((a) => `${a.name} ${money(a.balance, a.currency)}`).join("; ")}. Jami ≈ ${fmt(total)} so'm.`);
    }
    const biz = entries.filter((e) => e.type === "chiqim" && needOf(e.category) === "biznes").reduce((s, e) => s + entryUzs(e, accCur, rate), 0);
    const need = (n: Need) => entries.filter((e) => e.type === "chiqim" && needOf(e.category) === n).reduce((s, e) => s + entryUzs(e, accCur, rate), 0);
    out.push(`Xarajat turi bo'yicha: zarur ${fmt(need("zarur"))}, ixtiyoriy ${fmt(need("ixtiyoriy"))}, biznes ${fmt(biz)} so'm (biznes xarajatlari shaxsiy tahlilga kirmasin, alohida eslating).`);
    if (budgets.length) {
      const spent = (g: string) => entries.filter((e) => e.type === "chiqim" && e.entry_date.startsWith(anchor.slice(0, 7)) && groupOf("chiqim", e.category) === g).reduce((s, e) => s + entryUzs(e, accCur, rate), 0);
      out.push(`Shu oy byudjeti (reja / sarflangan): ${budgets.map((b) => `${b.category} ${fmt(b.amount)} / ${fmt(spent(b.category))}`).join("; ")}.`);
    }
    const act = goals.filter((g) => g.status === "faol");
    if (act.length) out.push(`Faol maqsadlar: ${act.map((g) => `${g.name}: ${money(g.saved, g.currency)} / ${money(g.target_amount, g.currency)}${g.target_date ? `, muddat ${g.target_date}` : ""}`).join("; ")}.`);
    const open = debts.filter((d) => !d.closed_at);
    if (open.length) out.push(`Ochiq qarzlar: ${open.map((d) => `${d.kind === "oldim" ? "men qarzdorman" : "menga qarzdor"} ${d.person} ${money(d.remaining, d.currency)}${d.due_date ? `, muddat ${d.due_date}` : ""}`).join("; ")}.`);
    if (recurring.length) {
      const per = (t: "kirim" | "chiqim") =>
        recurring.filter((r) => r.type === t).reduce((s, r) => s + toUzs(r.amount, r.account_id ? accCur.get(r.account_id) : "UZS", rate) * (FREQUENCIES.find((f) => f.key === r.frequency)?.perMonth ?? 1), 0);
      out.push(`Doimiy to'lovlar oyiga: majburiyatlar ≈ ${fmt(per("chiqim"))}, doimiy kirim ≈ ${fmt(per("kirim"))} so'm (${recurring.map((r) => r.name).join(", ")}).`);
    }
    return out.join("\n");
  } catch {
    return "";
  }
}
