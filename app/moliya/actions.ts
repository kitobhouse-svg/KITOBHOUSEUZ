"use server";
import { requireOwner } from "@/lib/staff";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { setSetting } from "@/lib/db";
import { addFinance, deleteFinance, getFinance, todayTashkent } from "@/lib/personal";
import {
  ACCOUNT_KINDS,
  FREQUENCIES,
  addMonths,
  deleteBudget,
  deleteRow,
  getAccount,
  getBudgets,
  getCategories,
  getDebt,
  getLatestBudgetsBefore,
  getRecurringOne,
  insertRow,
  isDate,
  makeGroupOf,
  monthEnd,
  monthStart,
  nextDate,
  parseAmount,
  updateRow,
  upsertBudgets,
  type AccountKind,
  type Frequency,
} from "@/lib/finance";
import { db } from "@/lib/db";

/* ---------- yordamchilar ---------- */

function back(fd: FormData, fallback: string) {
  const b = String(fd.get("back") ?? "");
  return b.startsWith("/") && !b.startsWith("//") ? b : fallback;
}
function go(url: string, params: Record<string, string>) {
  const u = new URL(url, "http://x");
  u.searchParams.delete("ok");
  u.searchParams.delete("xato");
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  return u.pathname + u.search + u.hash;
}
const str = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);
const date = (fd: FormData, k: string, fallback: string | null = todayTashkent()) => {
  const v = str(fd, k, 10);
  return isDate(v) ? v : fallback;
};
const idOf = (fd: FormData, k = "id") => {
  const n = Number(fd.get(k));
  return Number.isInteger(n) && n > 0 ? n : null;
};
const cur = (fd: FormData, k = "currency") => (str(fd, k) === "USD" ? "USD" : "UZS");
function done(path: string, to: string, ok: string): never {
  revalidatePath("/moliya", "layout");
  redirect(go(to, { ok }));
}
function fail(to: string, xato: string): never {
  redirect(go(to, { xato }));
}

/* ---------- Kirim / chiqim ---------- */

function readEntry(fd: FormData, to: string) {
  // Toifa qiymati "chiqim|Tushlik" ko'rinishida keladi: turi toifadan aniqlanadi
  const rawCat = str(fd, "category", 80);
  const [t, ...rest] = rawCat.includes("|") ? rawCat.split("|") : [str(fd, "type"), rawCat];
  const type = t === "kirim" ? "kirim" : "chiqim";
  const amount = parseAmount(fd.get("amount"));
  if (!amount || !isFinite(amount) || amount <= 0) fail(to, "Summani to'g'ri kiriting");
  return {
    type: type as "kirim" | "chiqim",
    amount,
    category: rest.join("|").trim().slice(0, 60) || "Boshqa",
    note: str(fd, "note", 500),
    entry_date: date(fd, "entry_date")!,
    account_id: idOf(fd, "account_id"),
  };
}

export async function addEntry(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya");
  const row = readEntry(fd, to);
  await addFinance({ ...row, source: "sayt" });
  done("/moliya", to, `${row.type === "kirim" ? "Kirim" : "Chiqim"} yozildi`);
}

export async function updateEntry(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/yozuvlar");
  const id = idOf(fd);
  if (!id) fail(to, "Yozuv topilmadi");
  const row = readEntry(fd, to);
  await updateRow("finance_entries", id, row);
  done("/moliya", to.replace(/([?&])tahrir=\d+&?/, "$1"), "Yozuv yangilandi");
}

export async function removeEntry(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/yozuvlar");
  const id = idOf(fd);
  if (id) await deleteFinance(id);
  done("/moliya", to, "Yozuv o'chirildi");
}

/* ---------- Hisoblar ---------- */

function readAccount(fd: FormData, to: string) {
  const name = str(fd, "name", 60);
  if (!name) fail(to, "Hisob nomini yozing");
  const kind = (ACCOUNT_KINDS.some((k) => k.key === str(fd, "kind")) ? str(fd, "kind") : "karta") as AccountKind;
  const ob = parseAmount(fd.get("opening_balance") || "0");
  return {
    name,
    kind,
    currency: cur(fd),
    opening_balance: isFinite(ob) ? ob : 0,
    opening_date: date(fd, "opening_date")!,
    icon: str(fd, "icon", 8) || ACCOUNT_KINDS.find((k) => k.key === kind)!.icon,
    note: str(fd, "note", 300),
  };
}

export async function addAccount(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/hisoblar");
  try {
    await insertRow("fin_accounts", readAccount(fd, to));
  } catch (e) {
    if ((e as Error).message.includes("duplicate")) fail(to, "Bu nomdagi hisob bor");
    throw e;
  }
  done("/moliya", to, "Hisob qo'shildi");
}

export async function updateAccount(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/hisoblar");
  const id = idOf(fd);
  if (!id) fail(to, "Hisob topilmadi");
  await updateRow("fin_accounts", id, { ...readAccount(fd, to), is_archived: fd.get("is_archived") === "on" });
  done("/moliya", to, "Hisob saqlandi");
}

export async function addTransfer(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/hisoblar");
  const from_account_id = idOf(fd, "from_account_id");
  const to_account_id = idOf(fd, "to_account_id");
  const amount = parseAmount(fd.get("amount"));
  const toAmountRaw = str(fd, "to_amount");
  const to_amount = toAmountRaw ? parseAmount(toAmountRaw) : null;
  if (!from_account_id || !to_account_id || from_account_id === to_account_id) fail(to, "Ikki xil hisobni tanlang");
  if (!amount || amount <= 0) fail(to, "Summani to'g'ri kiriting");
  const [a, b] = await Promise.all([getAccount(from_account_id), getAccount(to_account_id)]);
  if (a && b && a.currency !== b.currency && !(to_amount && to_amount > 0))
    fail(to, `Valyutalar har xil: ${b.name} hisobiga tushgan summani ham yozing`);
  await insertRow("fin_transfers", {
    from_account_id,
    to_account_id,
    amount,
    to_amount: to_amount && to_amount > 0 ? to_amount : null,
    transfer_date: date(fd, "transfer_date"),
    note: str(fd, "note", 300),
  });
  done("/moliya", to, "O'tkazma yozildi");
}

export async function removeTransfer(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/hisoblar");
  const id = idOf(fd);
  if (id) await deleteRow("fin_transfers", id);
  done("/moliya", to, "O'tkazma o'chirildi");
}

/** Haftalik qoldiq tekshiruvi. Farq bo'lsa va "tuzatish" belgilangan bo'lsa, farqni yozuv qilib qo'shadi. */
export async function checkBalance(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/hisoblar");
  const id = idOf(fd, "account_id");
  const actual = parseAmount(fd.get("actual_balance"));
  if (!id || !isFinite(actual)) fail(to, "Haqiqiy qoldiqni kiriting");
  const acc = await getAccount(id);
  if (!acc) fail(to, "Hisob topilmadi");
  const diff = Math.round((actual - acc.balance) * 100) / 100;
  await insertRow("fin_balance_checks", {
    account_id: id,
    checked_on: todayTashkent(),
    actual_balance: actual,
    expected_balance: acc.balance,
    note: str(fd, "note", 300),
  });
  if (diff !== 0 && fd.get("adjust") === "on") {
    await addFinance({
      type: diff > 0 ? "kirim" : "chiqim",
      amount: Math.abs(diff),
      category: "Boshqa",
      note: "Qoldiq tuzatish (tekshiruvda topilgan farq)",
      entry_date: todayTashkent(),
      account_id: id,
      source: "tuzatish",
    });
    done("/moliya", to, `${acc.name}: farq ${Math.abs(diff).toLocaleString("ru-RU")} tuzatildi`);
  }
  done("/moliya", to, diff === 0 ? `${acc.name}: qoldiq to'g'ri ✅` : `${acc.name}: farq ${diff > 0 ? "+" : "−"}${Math.abs(diff).toLocaleString("ru-RU")} (tuzatilmadi)`);
}

/* ---------- Byudjet ---------- */

export async function saveBudgets(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/byudjet");
  const month = monthStart(date(fd, "month")!);
  const rows: { month: string; category: string; amount: number }[] = [];
  const removes: string[] = [];
  for (const [k, v] of fd.entries()) {
    if (!k.startsWith("b:")) continue;
    const category = k.slice(2);
    const raw = String(v).trim();
    if (!raw) {
      removes.push(category);
      continue;
    }
    const amount = parseAmount(raw);
    if (isFinite(amount) && amount >= 0) rows.push({ month, category, amount });
  }
  await upsertBudgets(rows);
  const existing = await getBudgets(month);
  for (const c of removes) if (existing.some((b) => b.category === c)) await deleteBudget(month, c);
  done("/moliya", to, "Byudjet saqlandi");
}

export async function copyBudgets(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/byudjet");
  const month = monthStart(date(fd, "month")!);
  const prev = await getLatestBudgetsBefore(month);
  if (!prev.length) fail(to, "Oldingi oylarda byudjet yo'q");
  await upsertBudgets(prev.map((b) => ({ month, category: b.category, amount: b.amount })));
  done("/moliya", to, "Oldingi oy byudjeti ko'chirildi");
}

/** Oxirgi 3 oy o'rtacha xarajati asosida (50 000 ga yaxlitlab) byudjet taklifi. */
export async function suggestBudgets(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/byudjet");
  const month = monthStart(date(fd, "month")!);
  const from = addMonths(month, -3);
  const toD = monthEnd(addMonths(month, -1));
  const [entries, cats] = await Promise.all([getFinance(from, toD), getCategories()]);
  const groupOf = makeGroupOf(cats);
  const months = new Set(entries.map((e) => e.entry_date.slice(0, 7))).size;
  if (!months) fail(to, "Taklif uchun oldingi oylarda yozuv yo'q");
  const sums = new Map<string, number>();
  for (const e of entries) if (e.type === "chiqim") sums.set(groupOf("chiqim", e.category), (sums.get(groupOf("chiqim", e.category)) ?? 0) + e.amount);
  const rows = [...sums.entries()].map(([category, s]) => ({ month, category, amount: Math.ceil(s / months / 50000) * 50000 }));
  await upsertBudgets(rows);
  done("/moliya", to, `O'rtacha xarajat asosida ${rows.length} ta toifaga byudjet qo'yildi`);
}

/* ---------- Maqsadlar ---------- */

export async function addGoal(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/jamgarmalar");
  const name = str(fd, "name", 80);
  const target = parseAmount(fd.get("target_amount"));
  if (!name || !target || target <= 0) fail(to, "Nima uchun va qancha kerakligini yozing");
  const pr = Number(fd.get("priority"));
  const saved = parseAmount(fd.get("saved"));
  const row = await insertRow("fin_goals", {
    name,
    icon: str(fd, "icon", 8) || "🎯",
    target_amount: target,
    currency: cur(fd),
    target_date: date(fd, "target_date", null),
    priority: pr >= 1 && pr <= 3 ? pr : 2,
    note: str(fd, "note", 300),
  });
  if (saved && saved > 0 && isFinite(saved)) {
    await insertRow("fin_goal_contributions", { goal_id: row.id, amount: saved, contrib_date: todayTashkent(), note: "Boshlang'ich" });
  }
  done("/moliya", to, "Jamg'arma qo'shildi");
}

export async function contributeGoal(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/jamgarmalar");
  const goal_id = idOf(fd, "goal_id");
  let amount = parseAmount(fd.get("amount"));
  if (!goal_id || !amount || !isFinite(amount)) fail(to, "Summani kiriting");
  if (str(fd, "dir") === "olish") amount = -Math.abs(amount);
  await insertRow("fin_goal_contributions", { goal_id, amount, contrib_date: date(fd, "contrib_date"), note: str(fd, "note", 300) });
  done("/moliya", to, amount > 0 ? "Jamg'armaga qo'shildi" : "Jamg'armadan olindi");
}

export async function setGoalStatus(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/jamgarmalar");
  const id = idOf(fd);
  const st = str(fd, "status");
  if (id && ["faol", "bajarildi", "toxtatildi"].includes(st)) await updateRow("fin_goals", id, { status: st });
  done("/moliya", to, "Maqsad holati o'zgardi");
}

export async function removeGoal(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/jamgarmalar");
  const id = idOf(fd);
  if (id) await deleteRow("fin_goals", id);
  done("/moliya", to, "Maqsad o'chirildi");
}

/* ---------- Qarzlar ---------- */

export async function addDebt(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/qarzlar");
  const person = str(fd, "person", 80);
  const amount = parseAmount(fd.get("amount"));
  if (!person || !amount || amount <= 0) fail(to, "Kim va qancha ekanini yozing");
  await insertRow("fin_debts", {
    kind: str(fd, "kind") === "berdim" ? "berdim" : "oldim",
    person,
    amount,
    currency: cur(fd),
    account_id: idOf(fd, "account_id"),
    start_date: date(fd, "start_date"),
    due_date: date(fd, "due_date", null),
    note: str(fd, "note", 300),
  });
  done("/moliya", to, "Qarz yozildi");
}

export async function payDebt(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/qarzlar");
  const debt_id = idOf(fd, "debt_id");
  const amount = parseAmount(fd.get("amount"));
  if (!debt_id || !amount || amount <= 0) fail(to, "Summani kiriting");
  const d = await getDebt(debt_id);
  if (!d) fail(to, "Qarz topilmadi");
  await insertRow("fin_debt_payments", {
    debt_id,
    amount,
    pay_date: date(fd, "pay_date"),
    account_id: idOf(fd, "account_id"),
    note: str(fd, "note", 300),
  });
  if (d.remaining - amount <= 0.004) await updateRow("fin_debts", debt_id, { closed_at: todayTashkent() });
  done("/moliya", to, d.remaining - amount <= 0.004 ? "Qarz to'liq yopildi 🎉" : "To'lov yozildi");
}

export async function setDebtClosed(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/qarzlar");
  const id = idOf(fd);
  if (id) await updateRow("fin_debts", id, { closed_at: fd.get("open") === "1" ? null : todayTashkent() });
  done("/moliya", to, fd.get("open") === "1" ? "Qarz qayta ochildi" : "Qarz to'liq qaytarildi deb belgilandi");
}

export async function removeDebt(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/qarzlar");
  const id = idOf(fd);
  if (id) await deleteRow("fin_debts", id);
  done("/moliya", to, "Qarz o'chirildi");
}

/* ---------- Doimiy to'lovlar ---------- */

export async function addRecurring(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/doimiy");
  const name = str(fd, "name", 80);
  const amount = parseAmount(fd.get("amount"));
  const next = date(fd, "next_date", null);
  if (!name || !amount || amount <= 0 || !next) fail(to, "Nomi, summasi va keyingi sanasini yozing");
  const f = str(fd, "frequency");
  await insertRow("fin_recurring", {
    name,
    type: str(fd, "type") === "kirim" ? "kirim" : "chiqim",
    amount,
    category: str(fd, "category", 60) || "Boshqa",
    account_id: idOf(fd, "account_id"),
    frequency: (FREQUENCIES.some((x) => x.key === f) ? f : "oylik") as Frequency,
    next_date: next,
    note: str(fd, "note", 300),
  });
  done("/moliya", to, "Doimiy to'lov qo'shildi");
}

/** "To'landi" / "Tushdi": yozuv yaratadi va keyingi sanani suradi. */
export async function markRecurring(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/doimiy");
  const id = idOf(fd);
  const r = id ? await getRecurringOne(id) : null;
  if (!r) fail(to, "Topilmadi");
  const amountRaw = str(fd, "amount");
  const amount = amountRaw ? parseAmount(amountRaw) : r.amount;
  if (str(fd, "skip") !== "1") {
    await addFinance({
      type: r.type,
      amount: amount > 0 ? amount : r.amount,
      category: r.category,
      note: r.name,
      entry_date: todayTashkent(),
      account_id: r.account_id,
      source: "doimiy",
      recurring_id: r.id,
    });
  }
  await updateRow("fin_recurring", r.id, { next_date: nextDate(r.next_date, r.frequency) });
  done("/moliya", to, str(fd, "skip") === "1" ? `${r.name}: keyingi sanaga o'tkazildi` : `${r.name}: yozildi ✅`);
}

export async function toggleRecurring(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/doimiy");
  const id = idOf(fd);
  if (id) await updateRow("fin_recurring", id, { is_active: fd.get("active") === "1" });
  done("/moliya", to, "Saqlandi");
}

export async function updateRecurring(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/doimiy");
  const id = idOf(fd);
  const amount = parseAmount(fd.get("amount"));
  const next = date(fd, "next_date", null);
  if (!id || !amount || amount <= 0 || !next) fail(to, "Summa va sanani tekshiring");
  await updateRow("fin_recurring", id, { amount, next_date: next, account_id: idOf(fd, "account_id"), category: str(fd, "category", 60) || "Boshqa" });
  done("/moliya", to, "Saqlandi");
}

export async function removeRecurring(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/doimiy");
  const id = idOf(fd);
  if (id) await deleteRow("fin_recurring", id);
  done("/moliya", to, "O'chirildi");
}

/* ---------- Sozlash ---------- */

export async function setUsdRate(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/sozlash");
  const raw = str(fd, "rate");
  const n = raw ? parseAmount(raw) : 0;
  await setSetting("fin_usd_rate", n > 0 ? String(n) : "");
  done("/moliya", to, n > 0 ? "Kurs saqlandi" : "Markaziy bank kursi ishlatiladi");
}

export async function addCategory(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/sozlash");
  const name = str(fd, "name", 60);
  const type = str(fd, "type") === "kirim" ? "kirim" : "chiqim";
  if (!name) fail(to, "Toifa nomini yozing");
  const need = str(fd, "need");
  try {
    await insertRow("fin_categories", {
      type,
      name,
      parent_id: idOf(fd, "parent_id"),
      need: type === "chiqim" && ["zarur", "ixtiyoriy", "biznes"].includes(need) ? need : null,
      icon: str(fd, "icon", 8),
    });
  } catch (e) {
    if ((e as Error).message.includes("duplicate")) fail(to, "Bu nomdagi toifa bor");
    throw e;
  }
  done("/moliya", to, "Toifa qo'shildi");
}

export async function updateCategory(fd: FormData) {
  await requireOwner();
  const to = back(fd, "/moliya/sozlash");
  const id = idOf(fd);
  if (!id) fail(to, "Topilmadi");
  const need = str(fd, "need");
  const patch: Record<string, unknown> = { is_archived: fd.get("is_archived") === "on" };
  if (["zarur", "ixtiyoriy", "biznes"].includes(need)) patch.need = need;
  const newName = str(fd, "name", 60);
  const oldName = str(fd, "old_name", 60);
  const renamed = !!newName && newName !== oldName;
  if (renamed) patch.name = newName;
  try {
    await updateRow("fin_categories", id, patch);
  } catch (e) {
    if ((e as Error).message.includes("duplicate")) fail(to, "Bu nomdagi toifa bor");
    throw e;
  }
  if (renamed) {
    // Eski yozuvlar, byudjet va doimiy to'lovlardagi nomni ham yangilaymiz
    const c = await db();
    const type = str(fd, "type") === "kirim" ? "kirim" : "chiqim";
    await c.from("finance_entries").update({ category: newName }).eq("type", type).eq("category", oldName);
    await c.from("fin_recurring").update({ category: newName }).eq("type", type).eq("category", oldName);
    if (type === "chiqim") await c.from("fin_budgets").update({ category: newName }).eq("category", oldName);
  }
  done("/moliya", to, "Toifa saqlandi");
}
