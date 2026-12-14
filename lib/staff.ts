import { cache } from "react";
import { cookies } from "next/headers";
import { pbkdf2, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { db } from "@/lib/db";
import { SESSION_COOKIE, safeEqual, sessionToken, verifyStaffToken } from "@/lib/auth";
import { STAFF_COOKIE, cleanSections } from "@/lib/access";

// Xodim loginlari: bazada faqat parol xeshi turadi. Parolni ega sozlamalarda o'zi beradi.

const pbkdf2Async = promisify(pbkdf2);
const ITER = 210_000;

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const h = await pbkdf2Async(pw, salt, ITER, 32, "sha256");
  return `pbkdf2_sha256$${ITER}$${salt.toString("base64")}$${h.toString("base64")}`;
}

export async function checkPassword(pw: string, stored: string) {
  const [alg, it, s, h] = stored.split("$");
  if (alg !== "pbkdf2_sha256" || !it || !s || !h) return false;
  const want = Buffer.from(h, "base64");
  const got = await pbkdf2Async(pw, Buffer.from(s, "base64"), Number(it), want.length, "sha256");
  return got.length === want.length && timingSafeEqual(got, want);
}

export type Staff = {
  id: number;
  name: string;
  login: string;
  sections: string[];
  is_active: boolean;
  session_version: number;
  failed_count: number;
  locked_until: string | null;
  last_login_at: string | null;
  created_at: string;
};

const COLS = "id, name, login, sections, is_active, session_version, failed_count, locked_until, last_login_at, created_at";

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export async function listStaff(): Promise<Staff[]> {
  const c = await db();
  return check(await c.from("staff_users").select(COLS).order("created_at")) as Staff[];
}

export async function getStaff(id: number): Promise<Staff | null> {
  if (!Number.isInteger(id)) return null;
  const c = await db();
  return check(await c.from("staff_users").select(COLS).eq("id", id).maybeSingle()) as Staff | null;
}

export async function getStaffForLogin(login: string) {
  const c = await db();
  return check(
    await c.from("staff_users").select(`${COLS}, pass_hash`).eq("login", login.toLowerCase()).maybeSingle(),
  ) as (Staff & { pass_hash: string }) | null;
}

export async function createStaff(row: { name: string; login: string; password: string; sections: string[] }) {
  const c = await db();
  check(
    await c.from("staff_users").insert({
      name: row.name,
      login: row.login.toLowerCase(),
      pass_hash: await hashPassword(row.password),
      sections: cleanSections(row.sections),
    }),
  );
}

export async function updateStaff(id: number, patch: Partial<Pick<Staff, "name" | "sections" | "is_active" | "failed_count" | "locked_until" | "last_login_at">> & { pass_hash?: string; bump?: boolean }) {
  const c = await db();
  const { bump, ...rest } = patch;
  const row: Record<string, unknown> = { ...rest };
  if (rest.sections) row.sections = cleanSections(rest.sections);
  if (bump) {
    const cur = await getStaff(id);
    if (!cur) return;
    row.session_version = cur.session_version + 1;
  }
  check(await c.from("staff_users").update(row).eq("id", id));
}

export async function deleteStaff(id: number) {
  const c = await db();
  check(await c.from("staff_users").delete().eq("id", id));
}

// ───────── Joriy foydalanuvchi ─────────
export type User =
  | { role: "owner"; name: string }
  | { role: "staff"; id: number; name: string; sections: string[] };

/** Cookie'ni o'zi tekshiradi (middleware'ga suyanmaydi). Bir so'rov ichida bir marta. */
export const currentUser = cache(async (): Promise<User | null> => {
  const jar = await cookies();
  const own = jar.get(SESSION_COOKIE)?.value ?? "";
  const expected = await sessionToken();
  if (expected && own && safeEqual(own, expected)) return { role: "owner", name: "Ilhom" };
  const st = jar.get(STAFF_COOKIE)?.value;
  if (!st) return null;
  const p = await verifyStaffToken(st);
  if (!p) return null;
  const s = await getStaff(p.id).catch(() => null);
  if (!s || !s.is_active || s.session_version !== p.ver) return null;
  return { role: "staff", id: s.id, name: s.name, sections: s.sections };
});

export async function requireOwner() {
  const u = await currentUser();
  if (u?.role !== "owner") throw new Error("Bu amal uchun ruxsat yo'q");
  return u;
}

/** Ega hamma joyga kiradi; xodim faqat ruxsat berilgan joyga. */
export async function requireArea(key: string) {
  const u = await currentUser();
  if (!u || (u.role === "staff" && !u.sections.includes(key))) throw new Error("Bu amal uchun ruxsat yo'q");
  return u;
}

export const hasArea = (u: User | null, key: string) => Boolean(u && (u.role === "owner" || u.sections.includes(key)));

/** Yozuvga qo'shiladigan muallif. Ega uchun bo'sh qoladi. */
export function authorFields(u: User) {
  return u.role === "staff" ? { created_by: u.name, staff_id: u.id } : { created_by: null, staff_id: null };
}

/** Yozuvni kim qilganini ko'rsatish. */
export function authorLabel(row: { created_by?: string | null; source?: string }) {
  if (row.created_by) return row.created_by;
  return row.source === "chat" ? "Ilhom (chat)" : "Ilhom";
}

/** Xodim faqat o'zi yozgan yozuvni o'chira oladi. */
export const canDelete = (u: User | null, row: { staff_id?: number | null }) =>
  Boolean(u && (u.role === "owner" || (row.staff_id != null && row.staff_id === u.id)));
