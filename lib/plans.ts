import { db } from "@/lib/db";
import { DIRS, type DirKey } from "@/lib/directions";

// Rejalar: yillik maqsad → oylik reja → haftalik ish, uch yo'nalish bo'yicha bitta jadvalda (plans).

export type Level = "yil" | "oy" | "hafta";
export const LEVELS: { key: Level; label: string; plural: string }[] = [
  { key: "hafta", label: "Hafta", plural: "Haftalik" },
  { key: "oy", label: "Oy", plural: "Oylik" },
  { key: "yil", label: "Yil", plural: "Yillik" },
];
export const isLevel = (k: unknown): k is Level => LEVELS.some((l) => l.key === k);

export type Status = "rejada" | "jarayonda" | "bajarildi" | "toxtatildi";
export const STATUSES: { key: Status; label: string; cls: string }[] = [
  { key: "rejada", label: "Rejada", cls: "" },
  { key: "jarayonda", label: "Jarayonda", cls: "warn" },
  { key: "bajarildi", label: "Bajarildi", cls: "ok" },
  { key: "toxtatildi", label: "To'xtatildi", cls: "err" },
];
export const isStatus = (k: unknown): k is Status => STATUSES.some((s) => s.key === k);
export const statusOf = (k: string) => STATUSES.find((s) => s.key === k) ?? STATUSES[0];

export const PRIORITIES = [
  { key: 1, label: "Muhim" },
  { key: 2, label: "O'rtacha" },
  { key: 3, label: "Past" },
];

export type Plan = {
  id: number;
  direction: DirKey;
  area: string;
  level: Level;
  period_start: string;
  title: string;
  note: string;
  target: number | null;
  current: number | null;
  unit: string;
  status: Status;
  priority: number;
  due_date: string | null;
  parent_id: number | null;
  source: string;
  done_at: string | null;
  created_at: string;
  updated_at: string;
};

const OY = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const OY_KATTA = OY.map((m) => m[0].toUpperCase() + m.slice(1));

// ───────── Sanalar (YYYY-MM-DD, UTC hisobida) ─────────

const parse = (d: string) => new Date(`${d}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);
export function addDays(d: string, n: number) {
  const x = parse(d);
  x.setUTCDate(x.getUTCDate() + n);
  return iso(x);
}
export const isDay = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(parse(s).getTime());

export function periodStart(level: Level, day: string) {
  if (level === "yil") return `${day.slice(0, 4)}-01-01`;
  if (level === "oy") return `${day.slice(0, 7)}-01`;
  const wd = (parse(day).getUTCDay() + 6) % 7; // dushanba = 0
  return addDays(day, -wd);
}
export function periodEnd(level: Level, start: string) {
  if (level === "yil") return `${start.slice(0, 4)}-12-31`;
  if (level === "oy") {
    const x = parse(start);
    x.setUTCMonth(x.getUTCMonth() + 1, 0);
    return iso(x);
  }
  return addDays(start, 6);
}
export function shiftPeriod(level: Level, start: string, n: number) {
  if (level === "hafta") return addDays(start, 7 * n);
  const x = parse(start);
  if (level === "oy") x.setUTCMonth(x.getUTCMonth() + n, 1);
  else x.setUTCFullYear(x.getUTCFullYear() + n, 0, 1);
  return iso(x);
}
export function periodLabel(level: Level, start: string) {
  const y = start.slice(0, 4);
  if (level === "yil") return `${y}-yil`;
  if (level === "oy") return `${OY_KATTA[Number(start.slice(5, 7)) - 1]} ${y}`;
  const end = addDays(start, 6);
  const d1 = Number(start.slice(8, 10));
  const d2 = Number(end.slice(8, 10));
  const m1 = OY[Number(start.slice(5, 7)) - 1];
  const m2 = OY[Number(end.slice(5, 7)) - 1];
  return m1 === m2 ? `${d1}–${d2} ${m2}` : `${d1} ${m1} – ${d2} ${m2}`;
}
export function dayLabel(d: string) {
  return `${Number(d.slice(8, 10))} ${OY[Number(d.slice(5, 7)) - 1]}`;
}

/** Davrning qancha qismi o'tdi (0..1). Bugun shu kunning oxirigacha hisoblanadi. */
export function elapsedShare(level: Level, start: string, today: string) {
  const end = periodEnd(level, start);
  if (today < start) return 0;
  if (today >= end) return 1;
  const total = (parse(end).getTime() - parse(start).getTime()) / 86400000 + 1;
  const done = (parse(today).getTime() - parse(start).getTime()) / 86400000 + 1;
  return done / total;
}

// ───────── Bajarilish ─────────

/** Reja qanchalik bajarilgan (0..1). To'xtatilgani hisobga kirmaydi (null). */
export function progressOf(p: Pick<Plan, "status" | "target" | "current">): number | null {
  if (p.status === "toxtatildi") return null;
  if (p.status === "bajarildi") return 1;
  if (p.target && p.target > 0) return Math.max(0, Math.min(1, (p.current ?? 0) / p.target));
  return p.status === "jarayonda" ? 0.5 : 0;
}

export function isOpen(p: Plan) {
  return p.status === "rejada" || p.status === "jarayonda";
}
/** Muddati o'tgan: ochiq va (muddat sanasi yoki davr oxiri) bugundan oldin. */
export function isOverdue(p: Plan, today: string) {
  if (!isOpen(p)) return false;
  const deadline = p.due_date ?? periodEnd(p.level, p.period_start);
  return deadline < today;
}

export type LevelSummary = { level: Level; start: string; count: number; done: number; avg: number | null; expected: number; overdue: number; state: "yoq" | "orqada" | "meyorda" | "oldinda" };

export function summarize(plans: Plan[], level: Level, start: string, today: string): LevelSummary {
  const list = plans.filter((p) => p.level === level && p.period_start === start);
  const prog = list.map(progressOf).filter((v): v is number => v !== null);
  const avg = prog.length ? prog.reduce((a, b) => a + b, 0) / prog.length : null;
  const expected = elapsedShare(level, start, today);
  const overdue = list.filter((p) => isOverdue(p, today)).length;
  let state: LevelSummary["state"] = "yoq";
  if (avg !== null) {
    if (overdue > 0 || avg + 0.15 < expected) state = "orqada";
    else if (avg >= expected + 0.15) state = "oldinda";
    else state = "meyorda";
  }
  return { level, start, count: list.length, done: list.filter((p) => p.status === "bajarildi").length, avg, expected, overdue, state };
}

export type DirSummary = { dir: DirKey; levels: LevelSummary[]; overdueAll: number; state: LevelSummary["state"] };

/** Har bir yo'nalish uchun joriy hafta, oy va yil holati. */
export function dirSummaries(plans: Plan[], today: string): DirSummary[] {
  return DIRS.map((d) => {
    const mine = plans.filter((p) => p.direction === d.key);
    const levels = (["hafta", "oy", "yil"] as Level[]).map((l) => summarize(mine, l, periodStart(l, today), today));
    const overdueAll = mine.filter((p) => isOverdue(p, today)).length;
    const states = levels.map((l) => l.state);
    const state: LevelSummary["state"] = states.includes("orqada") || overdueAll > 0 ? "orqada" : states.every((s) => s === "yoq") ? "yoq" : states.includes("meyorda") ? "meyorda" : "oldinda";
    return { dir: d.key, levels, overdueAll, state };
  });
}

export const STATE_LABEL: Record<LevelSummary["state"], { label: string; cls: string }> = {
  yoq: { label: "Reja yo'q", cls: "" },
  orqada: { label: "Orqada", cls: "err" },
  meyorda: { label: "Me'yorda", cls: "warn" },
  oldinda: { label: "Oldinda", cls: "ok" },
};

// ───────── Baza ─────────

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}
const toNum = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const norm = (r: Plan): Plan => ({ ...r, target: toNum(r.target), current: toNum(r.current), priority: Number(r.priority) });

/** Hamma rejalar (shaxsiy foydalanish uchun jadval kichik). */
export async function getAllPlans(): Promise<Plan[]> {
  const c = await db();
  const rows = check(
    await c.from("plans").select("*").order("period_start", { ascending: false }).order("priority").order("id").limit(5000),
  ) as Plan[];
  return rows.map(norm);
}

export async function getPlan(id: number): Promise<Plan | null> {
  const c = await db();
  const r = check(await c.from("plans").select("*").eq("id", id).maybeSingle()) as Plan | null;
  return r ? norm(r) : null;
}

export async function insertPlan(row: Omit<Plan, "id" | "created_at" | "updated_at" | "done_at" | "source"> & { source?: string }) {
  const c = await db();
  check(await c.from("plans").insert({ ...row, done_at: row.status === "bajarildi" ? new Date().toISOString() : null }));
}

export async function updatePlan(id: number, patch: Partial<Plan>) {
  const c = await db();
  const extra: Partial<Plan> = {};
  if (patch.status) extra.done_at = patch.status === "bajarildi" ? new Date().toISOString() : null;
  check(await c.from("plans").update({ ...patch, ...extra, updated_at: new Date().toISOString() }).eq("id", id));
}

export async function deletePlan(id: number) {
  const c = await db();
  check(await c.from("plans").delete().eq("id", id));
}
