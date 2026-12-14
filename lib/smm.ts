import { db } from "@/lib/db";
import { addDays, daysBetween } from "@/lib/billz";

// SMM rejasi: loyiha, ko'rsatkichlar, start checklist, vazifalar, haftalik izohlar, kontent, e'tirozlar.
// Jadvallar: smm_project, smm_metrics, smm_checklist, smm_tasks, smm_week_notes, smm_content, smm_objections.

export const AREAS = [
  "Tahlil",
  "Strategiya",
  "Instagram · Profil",
  "Instagram · Reels",
  "Instagram · Stories",
  "Instagram · Karusel/Post",
  "Telegram",
  "Sotuv / admin",
  "Boshqa",
];
export const STATUS = { todo: "Qilinadi", doing: "Jarayonda", done: "Bajarildi" } as const;
export type TaskStatus = keyof typeof STATUS;
export const CTYPES = ["Reels", "Karusel", "Post", "Stories", "Telegram post"] as const;
export type CType = (typeof CTYPES)[number];
export const RES = ["Uchdi", "O'rtacha", "Uchmadi"] as const;
export const SALE = ["Ha, sotuv keldi", "Yozishdi, sotuv yo'q", "Yo'q"] as const;
export const CH = ["Instagram Direct", "Admin (Telegram)", "Izoh (comment)", "Telefon", "Do'konda", "Boshqa"];
export const REASONS = [
  "Narx qimmat",
  "Boshqa joyda arzon",
  "Yetkazib berish (narx/muddat)",
  "Kitob mavjud emas",
  "O'ylab ko'raman / keyinroq",
  "Ishonch yo'q",
  "Javob kech berildi",
  "Javob bermay qoldi",
  "Boshqa",
];
export const OUT = ["Sotib olmadi", "O'ylab ko'radi", "Sotib oldi"] as const;

/** Har bir format uchun raqamli maydonlar (kalit, nomi). */
export const CMETRICS: Record<CType, [string, string][]> = {
  Reels: [
    ["views", "Ko'rishlar"],
    ["reach", "Qamrov"],
    ["likes", "Layk"],
    ["comments", "Izoh"],
    ["shares", "Ulashish"],
    ["saves", "Saqlash"],
    ["follows", "Obuna bo'lganlar"],
    ["hold3", "3 soniyada ushlab qolish, %"],
    ["avgw", "O'rtacha ko'rish, sek"],
    ["dur", "Davomiyligi, sek"],
  ],
  Karusel: [
    ["reach", "Qamrov"],
    ["likes", "Layk"],
    ["comments", "Izoh"],
    ["shares", "Ulashish"],
    ["saves", "Saqlash"],
    ["follows", "Obuna bo'lganlar"],
  ],
  Post: [
    ["reach", "Qamrov"],
    ["likes", "Layk"],
    ["comments", "Izoh"],
    ["shares", "Ulashish"],
    ["saves", "Saqlash"],
    ["follows", "Obuna bo'lganlar"],
  ],
  Stories: [
    ["views", "Ko'rishlar (1-slayd)"],
    ["lastv", "Oxirgi slayd ko'rishlari"],
    ["replies", "Javoblar"],
    ["clicks", "Bosishlar"],
    ["slides", "Slaydlar soni"],
  ],
  "Telegram post": [
    ["views", "Ko'rishlar"],
    ["reacts", "Reaksiyalar"],
    ["forwards", "Ulashish (forward)"],
    ["clicks", "Bosishlar"],
    ["comments", "Izohlar"],
  ],
};
/** Matnli maydonlar nomi formatga qarab: [yaxshi joyi, tashlab ketgan joyi | null]. */
export const CTEXT: Record<CType, [string, string | null]> = {
  Reels: ["Eng yaxshi soniya (nima ushlab qoldi)", "Tashlab ketgan soniya"],
  Karusel: ["Eng yaxshi slayd", "Tashlab ketgan slayd"],
  Post: ["Eng yaxshi joyi", null],
  Stories: ["Eng yaxshi slayd", "Tashlab ketgan slayd"],
  "Telegram post": ["Eng yaxshi joyi", null],
};

export type Project = { id: number; name: string; start_date: string; end_date: string; goal: string };
export type Metric = { id: number; name: string; a_value: number | null; now_value: number | null; b_value: number | null; sort: number };
export type Check = { id: number; group_name: string; text: string; done: boolean; sort: number };
export type Task = { id: number; title: string; area: string; task_date: string | null; status: TaskStatus; note: string; sort: number; source: string };
export type WeekNote = { week_start: string; focus: string; worked: string; not_worked: string; next_week: string };
export type Content = {
  id: number;
  published_on: string;
  format: CType;
  title: string;
  url: string;
  metrics: Record<string, number>;
  good_part: string;
  drop_part: string;
  result: string | null;
  sale: string | null;
  leads: number | null;
  sales_count: number | null;
  conclusion: string;
  source: string;
};
export type Objection = {
  id: number;
  obj_date: string;
  channel: string;
  product: string;
  reason: string;
  quote: string;
  answer: string;
  outcome: string | null;
  fix: string;
  source: string;
};

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}
const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));

export async function getProject(): Promise<Project> {
  const c = await db();
  const p = check(await c.from("smm_project").select("*").eq("id", 1).maybeSingle()) as Project | null;
  return p ?? { id: 1, name: "KitobHouse SMM", start_date: "2026-12-15", end_date: "2026-12-30", goal: "" };
}
export async function saveProject(p: Omit<Project, "id">) {
  const c = await db();
  check(await c.from("smm_project").upsert({ id: 1, ...p, updated_at: new Date().toISOString() }));
}

export async function getMetrics(): Promise<Metric[]> {
  const c = await db();
  const rows = check(await c.from("smm_metrics").select("*").order("sort").order("id")) as Metric[];
  return rows.map((m) => ({ ...m, a_value: n(m.a_value), now_value: n(m.now_value), b_value: n(m.b_value) }));
}
export async function getChecklist(): Promise<Check[]> {
  const c = await db();
  return check(await c.from("smm_checklist").select("*").order("sort").order("id")) as Check[];
}
export async function getTasks(): Promise<Task[]> {
  const c = await db();
  return check(
    await c.from("smm_tasks").select("*").order("task_date", { ascending: true, nullsFirst: false }).order("sort").order("id"),
  ) as Task[];
}
export async function getWeekNotes(): Promise<Record<string, WeekNote>> {
  const c = await db();
  const rows = check(await c.from("smm_week_notes").select("*")) as WeekNote[];
  return Object.fromEntries(rows.map((r) => [r.week_start, r]));
}
export async function getContent(): Promise<Content[]> {
  const c = await db();
  const rows = check(await c.from("smm_content").select("*").order("published_on", { ascending: false }).order("id", { ascending: false })) as Content[];
  return rows.map((r) => ({ ...r, metrics: r.metrics ?? {} }));
}
export async function getObjections(): Promise<Objection[]> {
  const c = await db();
  return check(await c.from("smm_objections").select("*").order("obj_date", { ascending: false }).order("id", { ascending: false })) as Objection[];
}

/** Umumiy yozish/o'chirish (faqat smm_ jadvallari). */
export type SmmTable = "smm_metrics" | "smm_checklist" | "smm_tasks" | "smm_content" | "smm_objections";
export async function smmInsert(t: SmmTable, row: Record<string, unknown>) {
  const c = await db();
  check(await c.from(t).insert(row));
}
export async function smmUpdate(t: SmmTable, id: number, row: Record<string, unknown>) {
  const c = await db();
  check(await c.from(t).update({ ...row, updated_at: new Date().toISOString() }).eq("id", id));
}
export async function smmDelete(t: SmmTable, id: number) {
  const c = await db();
  check(await c.from(t).delete().eq("id", id));
}
export async function saveWeekNote(w: WeekNote) {
  const c = await db();
  check(await c.from("smm_week_notes").upsert({ ...w, updated_at: new Date().toISOString() }));
}

// ---------- Hisob-kitoblar ----------

/** A → B yo'lida qancha yurildi (0..1), hisoblab bo'lmasa null. */
export function metricProgress(m: Metric): number | null {
  if (m.a_value === null || m.b_value === null || m.now_value === null) return null;
  if (m.b_value === m.a_value) return m.now_value >= m.b_value ? 1 : 0;
  return Math.max(0, Math.min(1, (m.now_value - m.a_value) / (m.b_value - m.a_value)));
}

/** Loyiha sanalaridan 7 kunlik haftalar. */
export function weeksOf(p: Project): { n: number; start: string; end: string }[] {
  const out: { n: number; start: string; end: string }[] = [];
  if (!p.start_date || !p.end_date || p.end_date < p.start_date) return out;
  let s = p.start_date;
  let i = 1;
  while (s <= p.end_date && i <= 60) {
    const e = addDays(s, 6) > p.end_date ? p.end_date : addDays(s, 6);
    out.push({ n: i, start: s, end: e });
    s = addDays(s, 7);
    i++;
  }
  return out;
}

export function daysLeft(p: Project, today: string): number {
  if (today > p.end_date) return 0;
  if (today < p.start_date) return daysBetween(p.start_date, p.end_date);
  return daysBetween(today, p.end_date);
}

const num = (m: Record<string, number>, k: string) => (Number.isFinite(Number(m[k])) ? Number(m[k]) : 0);
const has = (m: Record<string, number>, k: string) => m[k] !== undefined && m[k] !== null && Number.isFinite(Number(m[k]));

/** Formatga qarab hosila ko'rsatkichlar: ER %, ushlab qolish %, Stories oxirigacha ko'rish %. */
export function derived(c: Content): { er: number | null; hold: number | null; completion: number | null } {
  const m = c.metrics ?? {};
  let er: number | null = null;
  let hold: number | null = null;
  let completion: number | null = null;
  if (c.format === "Reels" || c.format === "Karusel" || c.format === "Post") {
    const base = num(m, "reach") || (c.format === "Reels" ? num(m, "views") : 0);
    if (base > 0) er = ((num(m, "likes") + num(m, "comments") + num(m, "shares") + num(m, "saves")) / base) * 100;
    if (c.format === "Reels") {
      if (num(m, "avgw") > 0 && num(m, "dur") > 0) hold = Math.min(100, (num(m, "avgw") / num(m, "dur")) * 100);
      else if (has(m, "hold3")) hold = num(m, "hold3");
    }
  } else if (c.format === "Stories") {
    if (num(m, "views") > 0 && has(m, "lastv")) completion = Math.min(100, (num(m, "lastv") / num(m, "views")) * 100);
    if (num(m, "views") > 0) er = ((num(m, "replies") + num(m, "clicks")) / num(m, "views")) * 100;
  } else if (c.format === "Telegram post") {
    if (num(m, "views") > 0) er = ((num(m, "reacts") + num(m, "forwards") + num(m, "comments") + num(m, "clicks")) / num(m, "views")) * 100;
  }
  return { er, hold, completion };
}

export const fmtNum = (v: number | null | undefined) =>
  v === null || v === undefined || !Number.isFinite(v) ? "—" : new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 }).format(v);
export const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 10) / 10}%`);
export const sana = (d: string | null) => (d ? `${d.slice(8, 10)}.${d.slice(5, 7)}` : "—");
const WD = ["Ya", "Du", "Se", "Ch", "Pa", "Ju", "Sh"];
export const hafta = (d: string) => WD[new Date(d + "T00:00:00Z").getUTCDay()];
