"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cleanSections } from "@/lib/access";
import { createStaff, deleteStaff, getStaff, hashPassword, requireOwner, updateStaff } from "@/lib/staff";

const BASE = "/sozlamalar/xodimlar";
const LOGIN_RE = /^[a-z0-9._-]{3,32}$/;
const MIN_PW = 8;

function go(k: "ok" | "xato", v: string): never {
  redirect(`${BASE}?${k}=${encodeURIComponent(v)}`);
}

function pwProblem(pw: string) {
  if (pw.length < MIN_PW) return `Parol kamida ${MIN_PW} belgi bo'lsin.`;
  if (pw.length > 200) return "Parol juda uzun.";
  if (pw === process.env.APP_PASSWORD) return "Xodimga o'zingizning parolingizni bermang, boshqa parol tanlang.";
  return null;
}

export async function addStaff(fd: FormData) {
  await requireOwner();
  const name = String(fd.get("name") ?? "").trim().replace(/\s+/g, " ").slice(0, 60);
  const login = String(fd.get("login") ?? "").trim().toLowerCase();
  const pw = String(fd.get("password") ?? "");
  const sections = cleanSections(fd.getAll("sections"));
  if (!name) go("xato", "Xodimning ismini yozing.");
  if (!LOGIN_RE.test(login)) go("xato", "Login 3–32 belgi: lotin harflari, raqam, nuqta, chiziqcha.");
  const bad = pwProblem(pw);
  if (bad) go("xato", bad);
  if (!sections.length) go("xato", "Kamida bitta bo'limni belgilang.");
  try {
    await createStaff({ name, login, password: pw, sections });
  } catch (e) {
    go("xato", /duplicate|unique/i.test((e as Error).message) ? `"${login}" logini band, boshqasini tanlang.` : (e as Error).message);
  }
  revalidatePath(BASE);
  go("ok", `${name} qo'shildi. Login: ${login}. Parolni unga o'zingiz ayting.`);
}

export async function saveStaffSections(fd: FormData) {
  await requireOwner();
  const id = Number(fd.get("id"));
  const s = await getStaff(id);
  if (!s) go("xato", "Xodim topilmadi.");
  const sections = cleanSections(fd.getAll("sections"));
  const name = String(fd.get("name") ?? "").trim().replace(/\s+/g, " ").slice(0, 60) || s.name;
  await updateStaff(id, { name, sections });
  revalidatePath(BASE);
  go("ok", sections.length ? `${name}: ruxsatlar saqlandi.` : `${name}: birorta bo'lim belgilanmadi, endi hech narsani ko'ra olmaydi.`);
}

export async function toggleStaff(fd: FormData) {
  await requireOwner();
  const id = Number(fd.get("id"));
  const s = await getStaff(id);
  if (!s) go("xato", "Xodim topilmadi.");
  // O'chirib qo'yilganda versiya oshadi: xodim darhol tizimdan chiqib ketadi.
  await updateStaff(id, s.is_active ? { is_active: false, bump: true } : { is_active: true, failed_count: 0, locked_until: null });
  revalidatePath(BASE);
  go("ok", s.is_active ? `${s.name} o'chirib qo'yildi. U endi kira olmaydi.` : `${s.name} qayta yoqildi.`);
}

export async function resetStaffPassword(fd: FormData) {
  await requireOwner();
  const id = Number(fd.get("id"));
  const s = await getStaff(id);
  if (!s) go("xato", "Xodim topilmadi.");
  const pw = String(fd.get("password") ?? "");
  const bad = pwProblem(pw);
  if (bad) go("xato", bad);
  await updateStaff(id, { pass_hash: await hashPassword(pw), bump: true, failed_count: 0, locked_until: null });
  revalidatePath(BASE);
  go("ok", `${s.name}: yangi parol saqlandi. Eski kirishlari bekor qilindi.`);
}

export async function removeStaff(fd: FormData) {
  await requireOwner();
  const id = Number(fd.get("id"));
  const s = await getStaff(id);
  if (!s) go("xato", "Xodim topilmadi.");
  await deleteStaff(id);
  revalidatePath(BASE);
  go("ok", `${s.name} o'chirildi. U yozgan xarajatlar ismi bilan qoladi.`);
}
