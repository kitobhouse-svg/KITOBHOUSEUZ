"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { SHOP_EXPENSE_CATEGORIES, addShopExpense, deleteShopExpense } from "@/lib/shop-expenses";
import { tashkentToday } from "@/lib/billz";

const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

function back(fd: FormData) {
  const b = String(fd.get("back") ?? "");
  return b.startsWith("/offline") ? b : "/offline";
}
function withParam(url: string, k: string, v: string) {
  const u = new URL(url, "http://x");
  u.searchParams.set(k, v);
  return u.pathname + u.search + "#xarajatlar";
}

/** "150 000", "150000", "1,5 mln", "150 ming" kabi yozuvlarni so'mga aylantiradi. */
function parseAmount(raw: string): number {
  const s = raw.toLowerCase().replace(/so'?m|сум/g, "").trim();
  const mult = /mln|million|млн/.test(s) ? 1_000_000 : /ming|k\b|тыс/.test(s) ? 1_000 : 1;
  const n = Number(s.replace(/[^\d.,]/g, "").replace(/\s/g, "").replace(",", "."));
  return n * mult;
}

export async function addExpense(fd: FormData) {
  const to = back(fd);
  const amount = parseAmount(String(fd.get("amount") ?? ""));
  const note = String(fd.get("note") ?? "").trim().slice(0, 500);
  const cat = String(fd.get("category") ?? "");
  const category = SHOP_EXPENSE_CATEGORIES.includes(cat) ? cat : "Boshqa";
  const d = String(fd.get("expense_date") ?? "");
  const today = tashkentToday();
  const date = isDate(d) && d <= today ? d : today;
  const shop_id = String(fd.get("shop_id") ?? "").slice(0, 80);
  const shop_name = String(fd.get("shop_name") ?? "").slice(0, 120);
  if (!amount || !isFinite(amount) || amount <= 0) redirect(withParam(to, "xx", "summa"));
  if (!note) redirect(withParam(to, "xx", "izoh"));
  await addShopExpense({ shop_id, shop_name, expense_date: date, amount: Math.round(amount * 100) / 100, category, note, source: "sayt" });
  revalidatePath("/offline");
  redirect(withParam(to, "xok", "1"));
}

export async function removeExpense(fd: FormData) {
  await deleteShopExpense(Number(fd.get("id")));
  revalidatePath("/offline");
  redirect(withParam(back(fd), "xok", "o"));
}
