"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/staff";
import { dirOf, isDir } from "@/lib/directions";
import { deletePlan, getPlan, insertPlan, isDay, isLevel, isStatus, periodStart, updatePlan, type Level } from "@/lib/plans";
import { tashkentToday } from "@/lib/billz";

const str = (fd: FormData, k: string, max = 2000) => String(fd.get(k) ?? "").trim().slice(0, max);
const ALLOWED = ["/rejalar", "/shaxsiy", "/biznes", "/blog"];

/** "3 567", "1,5 mln", "200 ming" → son; bo'sh → null. */
function numOrNull(raw: string): number | null {
  let s = raw.toLowerCase().replace(/\s/g, "").replace(/%$/, "");
  if (!s) return null;
  let mult = 1;
  if (/(mlrd)$/.test(s)) { mult = 1_000_000_000; s = s.replace(/mlrd$/, ""); }
  else if (/(mln|m)$/.test(s)) { mult = 1_000_000; s = s.replace(/(mln|m)$/, ""); }
  else if (/(ming|k)$/.test(s)) { mult = 1_000; s = s.replace(/(ming|k)$/, ""); }
  const seps = (s.match(/[.,]/g) ?? []).length;
  if (seps > 1 || (seps === 1 && mult === 1 && /[.,]\d{3}$/.test(s))) s = s.replace(/[.,]/g, "");
  const v = Number(s.replace(",", ".")) * mult;
  return Number.isFinite(v) ? Math.round(v * 100) / 100 : null;
}

function back(fd: FormData) {
  const b = String(fd.get("back") ?? "");
  return ALLOWED.some((p) => b === p || b.startsWith(p + "/") || b.startsWith(p + "?")) ? b : "/rejalar";
}
function go(url: string, k: string, v: string): never {
  const u = new URL(url, "http://x");
  u.searchParams.delete("tahrir");
  u.searchParams.delete("ok");
  u.searchParams.delete("xato");
  u.searchParams.set(k, v);
  revalidatePath("/", "layout");
  redirect(u.pathname + u.search + "#rejalar");
}
const idOf = (fd: FormData) => {
  const id = Number(fd.get("id"));
  return Number.isInteger(id) && id > 0 ? id : null;
};

export async function savePlanAction(fd: FormData) {
  await requireOwner();
  const b = back(fd);
  const direction = str(fd, "direction");
  const level = str(fd, "level");
  const title = str(fd, "title", 300);
  if (!isDir(direction)) go(b, "xato", "yonalish");
  if (!isLevel(level)) go(b, "xato", "daraja");
  if (!title) go(b, "xato", "nomi");
  const areaRaw = str(fd, "area", 40) || "umumiy";
  const area = dirOf(direction)!.areas.some((a) => a.key === areaRaw) ? areaRaw : "umumiy";
  const day = str(fd, "period");
  const start = periodStart(level as Level, isDay(day) ? day : tashkentToday());
  const due = str(fd, "due_date");
  const status = str(fd, "status");
  const prio = Number(fd.get("priority"));
  const parent = Number(fd.get("parent_id"));
  const row = {
    direction,
    area,
    level: level as Level,
    period_start: start,
    title,
    note: str(fd, "note", 4000),
    target: numOrNull(str(fd, "target", 40)),
    current: numOrNull(str(fd, "current", 40)),
    unit: str(fd, "unit", 30),
    status: isStatus(status) ? status : "rejada",
    priority: [1, 2, 3].includes(prio) ? prio : 2,
    due_date: isDay(due) ? due : null,
    parent_id: Number.isInteger(parent) && parent > 0 ? parent : null,
  } as const;
  const id = idOf(fd);
  if (id) {
    if (row.parent_id === id) go(b, "xato", "ota");
    await updatePlan(id, row);
    go(b, "ok", "saqlandi");
  }
  await insertPlan({ ...row, source: "sayt" });
  go(b, "ok", "qoshildi");
}

export async function setPlanStatusAction(fd: FormData) {
  await requireOwner();
  const b = back(fd);
  const id = idOf(fd);
  const status = str(fd, "status");
  if (!id || !isStatus(status)) go(b, "xato", "holat");
  const p = await getPlan(id);
  if (!p) go(b, "xato", "topilmadi");
  // Raqamli maqsad bajarildi deb belgilansa, hozirgi qiymat maqsadga tenglashadi.
  const patch = status === "bajarildi" && p.target && (p.current ?? 0) < p.target ? { status, current: p.target } : { status };
  await updatePlan(id, patch);
  go(b, "ok", "holat");
}

export async function setPlanCurrentAction(fd: FormData) {
  await requireOwner();
  const b = back(fd);
  const id = idOf(fd);
  const v = numOrNull(str(fd, "current", 40));
  if (!id || v === null) go(b, "xato", "qiymat");
  const p = await getPlan(id);
  if (!p) go(b, "xato", "topilmadi");
  const reached = p.target && v >= p.target;
  await updatePlan(id, {
    current: v,
    ...(reached && p.status !== "bajarildi" ? { status: "bajarildi" as const } : {}),
    ...(!reached && p.status === "rejada" && v > 0 ? { status: "jarayonda" as const } : {}),
  });
  go(b, "ok", "saqlandi");
}

export async function deletePlanAction(fd: FormData) {
  await requireOwner();
  const b = back(fd);
  const id = idOf(fd);
  if (id) await deletePlan(id);
  go(b, "ok", "ochirildi");
}
