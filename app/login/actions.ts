"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, sessionToken, safeEqual, staffToken } from "@/lib/auth";
import { ensureDbKey, hasDb } from "@/lib/db";
import { STAFF_COOKIE, firstPath } from "@/lib/access";
import { checkPassword, getStaffForLogin, updateStaff } from "@/lib/staff";

const COOKIE = { httpOnly: true, secure: true, sameSite: "lax" as const, path: "/", maxAge: 60 * 60 * 24 * 60 };
const MAX_FAILS = 5;
const LOCK_MIN = 15;

export async function login(formData: FormData) {
  const name = String(formData.get("login") ?? "").trim().toLowerCase();
  const pw = String(formData.get("password") ?? "");
  if (name) return staffLogin(name, pw);

  // Ega: umumiy parol (avvalgidek)
  const expected = process.env.APP_PASSWORD ?? "";
  if (!expected || !safeEqual(pw, expected)) redirect("/login?e=1");
  if (hasDb()) {
    // Birinchi kirishda bazaga kalitni bog'laydi; parol o'zgargan bo'lsa false qaytadi.
    const ok = await ensureDbKey().catch(() => false);
    if (!ok) redirect("/login?e=db");
  }
  const token = await sessionToken();
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token!, COOKIE);
  jar.delete(STAFF_COOKIE);
  redirect("/");
}

async function staffLogin(login: string, pw: string): Promise<never> {
  if (!hasDb() || !/^[a-z0-9._-]{3,32}$/.test(login) || !pw) redirect("/login?e=1");
  const s = await getStaffForLogin(login).catch(() => null);
  if (!s) {
    // Login bor-yo'qligini bildirmaslik uchun parolni baribir tekshirganday vaqt sarflaymiz
    await checkPassword(pw, "pbkdf2_sha256$210000$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=");
    redirect("/login?e=1");
  }
  if (s.locked_until && new Date(s.locked_until).getTime() > Date.now()) redirect("/login?e=lock");
  const ok = await checkPassword(pw, s.pass_hash);
  if (!ok) {
    const fails = s.failed_count + 1;
    await updateStaff(s.id, {
      failed_count: fails >= MAX_FAILS ? 0 : fails,
      locked_until: fails >= MAX_FAILS ? new Date(Date.now() + LOCK_MIN * 60_000).toISOString() : s.locked_until,
    }).catch(() => {});
    redirect(fails >= MAX_FAILS ? "/login?e=lock" : "/login?e=1");
  }
  if (!s.is_active) redirect("/login?e=off");
  const home = firstPath(s.sections);
  if (!home) redirect("/login?e=none");
  await updateStaff(s.id, { failed_count: 0, locked_until: null, last_login_at: new Date().toISOString() }).catch(() => {});
  const token = await staffToken(s.id, s.session_version);
  const jar = await cookies();
  jar.set(STAFF_COOKIE, token!, COOKIE);
  jar.delete(SESSION_COOKIE);
  redirect(home);
}

export async function logout() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  jar.delete(STAFF_COOKIE);
  redirect("/login");
}
