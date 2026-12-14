"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { SHOP_EXPENSE_CATEGORIES, addShopExpense, deleteShopExpense, getShopExpense } from "@/lib/shop-expenses";
import { authorFields, canDelete, requireArea } from "@/lib/staff";
import { tashkentToday } from "@/lib/billz";
import { parseAmount } from "@/lib/amount";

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

const AREA = "offline.xarajatlar";

export async function addExpense(fd: FormData) {
  const user = await requireArea(AREA);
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
  await addShopExpense({ shop_id, shop_name, expense_date: date, amount: Math.round(amount * 100) / 100, category, note, source: "sayt", ...authorFields(user) });
  revalidatePath("/offline", "layout");
  redirect(withParam(to, "xok", "1"));
}

export async function removeExpense(fd: FormData) {
  const user = await requireArea(AREA);
  const row = await getShopExpense(Number(fd.get("id")));
  if (!row) redirect(withParam(back(fd), "xok", "o"));
  if (!canDelete(user, row)) redirect(withParam(back(fd), "xx", "ruxsat"));
  await deleteShopExpense(row.id);
  revalidatePath("/offline", "layout");
  redirect(withParam(back(fd), "xok", "o"));
}
