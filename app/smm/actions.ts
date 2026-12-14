"use server";
import { requireOwner } from "@/lib/staff";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { tashkentToday } from "@/lib/billz";
import {
  AREAS,
  CH,
  CMETRICS,
  CTYPES,
  OUT,
  REASONS,
  RES,
  SALE,
  STATUS,
  saveProject,
  saveWeekNote,
  smmDelete,
  smmInsert,
  smmUpdate,
  type CType,
  type SmmTable,
} from "@/lib/smm";

const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const str = (fd: FormData, k: string, max = 2000) => String(fd.get(k) ?? "").trim().slice(0, max);
const oneOf = <T extends string>(v: string, list: readonly T[], def: T | null): T | null => ((list as readonly string[]).includes(v) ? (v as T) : def);
/** "3 567", "3567", "37,9k", "1.2 mln" → son; bo'sh → null. */
function numOrNull(raw: string): number | null {
  let s = raw.toLowerCase().replace(/\s/g, "").replace(/%$/, "");
  if (!s) return null;
  let mult = 1;
  if (/(mln|m)$/.test(s)) { mult = 1_000_000; s = s.replace(/(mln|m)$/, ""); }
  else if (/(ming|k)$/.test(s)) { mult = 1_000; s = s.replace(/(ming|k)$/, ""); }
  const seps = (s.match(/[.,]/g) ?? []).length;
  if (seps > 1 || (seps === 1 && mult === 1 && /[.,]\d{3}$/.test(s))) s = s.replace(/[.,]/g, "");
  const v = Number(s.replace(",", ".")) * mult;
  return Number.isFinite(v) ? Math.round(v * 100) / 100 : null;
}

function back(fd: FormData, def: string) {
  const b = String(fd.get("back") ?? "");
  return b.startsWith("/smm") ? b : def;
}
function go(url: string, k: string, v: string, hash = ""): never {
  const u = new URL(url, "http://x");
  u.searchParams.delete("tahrir");
  u.searchParams.set(k, v);
  revalidatePath("/smm", "layout");
  redirect(u.pathname + u.search + hash);
}
const idOf = (fd: FormData) => {
  const id = Number(fd.get("id"));
  return Number.isInteger(id) && id > 0 ? id : null;
};

// ---------- Umumiy: loyiha va ko'rsatkichlar ----------

export async function saveProjectAction(fd: FormData) {
  await requireOwner();
  const start = str(fd, "start_date");
  const end = str(fd, "end_date");
  if (!isDate(start) || !isDate(end) || end < start) go("/smm", "xato", "sana");
  await saveProject({ name: str(fd, "name", 120) || "KitobHouse SMM", start_date: start, end_date: end, goal: str(fd, "goal", 3000) });
  go("/smm", "ok", "loyiha");
}

export async function saveMetricsAction(fd: FormData) {
  await requireOwner();
  const ids = fd.getAll("id").map(Number).filter((x) => Number.isInteger(x) && x > 0);
  for (const id of ids) {
    await smmUpdate("smm_metrics", id, {
      name: str(fd, `name_${id}`, 160) || "Ko'rsatkich",
      a_value: numOrNull(str(fd, `a_${id}`)),
      now_value: numOrNull(str(fd, `now_${id}`)),
      b_value: numOrNull(str(fd, `b_${id}`)),
    });
  }
  const newName = str(fd, "new_name", 160);
  if (newName) {
    await smmInsert("smm_metrics", {
      name: newName,
      a_value: numOrNull(str(fd, "new_a")),
      now_value: numOrNull(str(fd, "new_now")),
      b_value: numOrNull(str(fd, "new_b")),
      sort: 1000,
    });
  }
  go("/smm", "ok", "korsatkich", "#korsatkichlar");
}

export async function deleteMetricAction(fd: FormData) {
  await requireOwner();
  const raw = Number(fd.get("del_id"));
  const id = Number.isInteger(raw) && raw > 0 ? raw : null;
  if (id) await smmDelete("smm_metrics", id);
  go("/smm", "ok", "ochirildi", "#korsatkichlar");
}

// ---------- Start checklist ----------

export async function toggleCheckAction(fd: FormData) {
  await requireOwner();
  const id = idOf(fd);
  if (id) await smmUpdate("smm_checklist", id, { done: String(fd.get("done")) === "1" });
  go(back(fd, "/smm/start"), "ok", "1", id ? `#c${id}` : "");
}

export async function addCheckAction(fd: FormData) {
  await requireOwner();
  const text = str(fd, "text", 500);
  const group = str(fd, "group_name", 120) || "Boshqa";
  if (!text) go("/smm/start", "xato", "matn");
  await smmInsert("smm_checklist", { group_name: group, text, done: false, sort: 10000 });
  go("/smm/start", "ok", "qoshildi");
}

export async function deleteCheckAction(fd: FormData) {
  await requireOwner();
  const id = idOf(fd);
  if (id) await smmDelete("smm_checklist", id);
  go("/smm/start", "ok", "ochirildi");
}

// ---------- Vazifalar ----------

function taskRow(fd: FormData) {
  const d = str(fd, "task_date");
  return {
    title: str(fd, "title", 300),
    area: oneOf(str(fd, "area"), AREAS, "Boshqa")!,
    task_date: isDate(d) ? d : null,
    status: oneOf(str(fd, "status"), Object.keys(STATUS), "todo")!,
    note: str(fd, "note", 2000),
  };
}

export async function saveTaskAction(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/smm/vazifalar");
  const row = taskRow(fd);
  if (!row.title) go(to, "xato", "nomi");
  const id = idOf(fd);
  if (id) await smmUpdate("smm_tasks", id, row);
  else await smmInsert("smm_tasks", { ...row, source: "sayt", sort: 10000 });
  go(to, "ok", id ? "saqlandi" : "qoshildi", id ? `#t${id}` : "");
}

export async function setTaskStatusAction(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/smm/vazifalar");
  const id = idOf(fd);
  const st = oneOf(str(fd, "status"), Object.keys(STATUS), null);
  if (id && st) await smmUpdate("smm_tasks", id, { status: st });
  go(to, "ok", "1", id ? `#t${id}` : "");
}

export async function deleteTaskAction(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/smm/vazifalar");
  const id = idOf(fd);
  if (id) await smmDelete("smm_tasks", id);
  go(to, "ok", "ochirildi");
}

// ---------- Haftalik ----------

export async function saveWeekAction(fd: FormData) {
  await requireOwner();
  const w = str(fd, "week_start");
  if (!isDate(w)) go("/smm/haftalik", "xato", "hafta");
  await saveWeekNote({
    week_start: w,
    focus: str(fd, "focus", 2000),
    worked: str(fd, "worked", 3000),
    not_worked: str(fd, "not_worked", 3000),
    next_week: str(fd, "next_week", 3000),
  });
  go("/smm/haftalik", "ok", "saqlandi", `#w${w}`);
}

// ---------- Kontent ----------

export async function saveContentAction(fd: FormData) {
  await requireOwner();
  const format = oneOf(str(fd, "format"), CTYPES, null) as CType | null;
  if (!format) go("/smm/kontent", "xato", "format");
  const metrics: Record<string, number> = {};
  for (const [k] of CMETRICS[format]) {
    const v = numOrNull(str(fd, `m_${k}`));
    if (v !== null) metrics[k] = v;
  }
  const d = str(fd, "published_on");
  const today = tashkentToday();
  const leads = numOrNull(str(fd, "leads"));
  const sales = numOrNull(str(fd, "sales_count"));
  const url = str(fd, "url", 500);
  const row = {
    format,
    published_on: isDate(d) ? d : today,
    title: str(fd, "title", 300),
    url: /^https?:\/\//i.test(url) ? url : "",
    metrics,
    good_part: str(fd, "good_part", 500),
    drop_part: str(fd, "drop_part", 500),
    result: oneOf(str(fd, "result"), RES, null),
    sale: oneOf(str(fd, "sale"), SALE, null),
    leads: leads === null ? null : Math.round(leads),
    sales_count: sales === null ? null : Math.round(sales),
    conclusion: str(fd, "conclusion", 3000),
  };
  const id = idOf(fd);
  if (id) await smmUpdate("smm_content", id, row);
  else await smmInsert("smm_content", { ...row, source: "sayt" });
  go("/smm/kontent", "ok", id ? "saqlandi" : "qoshildi", "#royxat");
}

// ---------- E'tirozlar ----------

export async function saveObjectionAction(fd: FormData) {
  await requireOwner();
  const d = str(fd, "obj_date");
  const row = {
    obj_date: isDate(d) ? d : tashkentToday(),
    channel: oneOf(str(fd, "channel"), CH, "Boshqa")!,
    product: str(fd, "product", 300),
    reason: oneOf(str(fd, "reason"), REASONS, "Boshqa")!,
    quote: str(fd, "quote", 2000),
    answer: str(fd, "answer", 2000),
    outcome: oneOf(str(fd, "outcome"), OUT, null),
    fix: str(fd, "fix", 2000),
  };
  const id = idOf(fd);
  if (id) await smmUpdate("smm_objections", id, row);
  else await smmInsert("smm_objections", { ...row, source: "sayt" });
  go("/smm/etirozlar", "ok", id ? "saqlandi" : "qoshildi", "#royxat");
}

// ---------- O'chirish (kontent, e'tiroz) ----------

const DEL: Record<string, [SmmTable, string]> = {
  kontent: ["smm_content", "/smm/kontent"],
  etiroz: ["smm_objections", "/smm/etirozlar"],
};
export async function deleteRowAction(fd: FormData) {
  await requireOwner();
  const k = DEL[str(fd, "kind")];
  if (!k) go("/smm", "xato", "1");
  const id = idOf(fd);
  if (id) await smmDelete(k[0], id);
  go(k[1], "ok", "ochirildi", "#royxat");
}
