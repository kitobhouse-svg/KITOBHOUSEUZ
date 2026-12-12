"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, sessionToken, safeEqual } from "@/lib/auth";
import { ensureDbKey, hasDb } from "@/lib/db";

export async function login(formData: FormData) {
  const pw = String(formData.get("password") ?? "");
  const expected = process.env.APP_PASSWORD ?? "";
  if (!expected || !safeEqual(pw, expected)) redirect("/login?e=1");
  if (hasDb()) {
    // Birinchi kirishda bazaga kalitni bog'laydi; parol o'zgargan bo'lsa false qaytadi.
    const ok = await ensureDbKey().catch(() => false);
    if (!ok) redirect("/login?e=db");
  }
  const token = await sessionToken();
  (await cookies()).set(SESSION_COOKIE, token!, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 60,
  });
  redirect("/");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
