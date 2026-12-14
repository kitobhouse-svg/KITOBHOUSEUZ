"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { tashkentToday } from "@/lib/billz";
import { parseAmount } from "@/lib/amount";
import {
  DEFAULT_SHOP_ID,
  PAY_METHODS,
  addSupplier,
  addSupplierTxn,
  deleteSupplier,
  deleteSupplierTxn,
  getSupplier,
  getSupplierTxn,
  getSupplierTxns,
  updateSupplier,
  type TxnKind,
} from "@/lib/shop-suppliers";
import { authorFields, canDelete, requireArea, requireOwner } from "@/lib/staff";

const AREA = "offline.yetkazib";

const BASE = "/offline/yetkazib-beruvchilar";
const KINDS: TxnKind[] = ["boshlangich", "xarid", "tolov", "qaytarish"];
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

function back(fd: FormData) {
  const b = String(fd.get("back") ?? "");
  return b.startsWith(BASE) ? b : BASE;
}
function go(url: string, k: "ok" | "xato", v: string): never {
  const u = new URL(url, "http://x");
  u.searchParams.delete("ok");
  u.searchParams.delete("xato");
  u.searchParams.set(k, v);
  redirect(u.pathname + u.search);
}
function done() {
  revalidatePath("/offline", "layout");
}
function terms(fd: FormData) {
  const t = String(fd.get("pay_terms_days") ?? "").trim();
  if (!t) return null;
  const n = Math.round(Number(t));
  return Number.isFinite(n) && n >= 0 && n <= 365 ? n : null;
}

export async function createSupplier(fd: FormData) {
  const user = await requireArea(AREA);
  const to = back(fd);
  const name = String(fd.get("name") ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
  if (!name) go(to, "xato", "Yetkazib beruvchi nomini yozing.");
  const shop_id = String(fd.get("shop_id") ?? "").slice(0, 80) || DEFAULT_SHOP_ID;
  let id: number;
  try {
    ({ id } = await addSupplier({
      shop_id,
      name,
      phone: String(fd.get("phone") ?? "").trim().slice(0, 60),
      note: String(fd.get("note") ?? "").trim().slice(0, 500),
      pay_terms_days: terms(fd),
    }));
  } catch (e) {
    go(to, "xato", /duplicate|unique/i.test((e as Error).message) ? `"${name}" ro'yxatda bor.` : (e as Error).message);
  }
  const opening = parseAmount(String(fd.get("opening") ?? ""));
  if (opening > 0 && Number.isFinite(opening)) {
    const d = String(fd.get("opening_date") ?? "");
    const due = String(fd.get("opening_due") ?? "");
    await addSupplierTxn({
      supplier_id: id,
      kind: "boshlangich",
      txn_date: isDate(d) ? d : tashkentToday(),
      amount: Math.round(opening * 100) / 100,
      due_date: isDate(due) ? due : null,
      method: "",
      note: "Boshlang'ich qarz",
      source: "sayt",
      ...authorFields(user),
    });
  }
  done();
  go(`${BASE}/${id}`, "ok", `${name} qo'shildi.`);
}

export async function editSupplier(fd: FormData) {
  await requireOwner();
  const id = Number(fd.get("id"));
  const to = back(fd);
  const name = String(fd.get("name") ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
  if (!Number.isInteger(id) || !name) go(to, "xato", "Nomini yozing.");
  try {
    await updateSupplier(id, {
      name,
      phone: String(fd.get("phone") ?? "").trim().slice(0, 60),
      note: String(fd.get("note") ?? "").trim().slice(0, 500),
      pay_terms_days: terms(fd),
      is_active: fd.get("is_active") === "on",
    });
  } catch (e) {
    go(to, "xato", /duplicate|unique/i.test((e as Error).message) ? `"${name}" nomli boshqa yetkazib beruvchi bor.` : (e as Error).message);
  }
  done();
  go(to, "ok", "Saqlandi.");
}

export async function removeSupplier(fd: FormData) {
  await requireOwner();
  const id = Number(fd.get("id"));
  const s = await getSupplier(id);
  if (!s) go(BASE, "xato", "Topilmadi.");
  const txns = await getSupplierTxns([id]);
  if (txns.length) go(back(fd), "xato", "Yozuvlari bor yetkazib beruvchini o'chirib bo'lmaydi. Kerak bo'lmasa, \"Faol\" belgisini olib qo'ying.");
  await deleteSupplier(id);
  done();
  go(BASE, "ok", `${s.name} o'chirildi.`);
}

export async function addTxn(fd: FormData) {
  const user = await requireArea(AREA);
  const to = back(fd);
  const supplier_id = Number(fd.get("supplier_id"));
  if (!Number.isInteger(supplier_id) || supplier_id <= 0) go(to, "xato", "Yetkazib beruvchini tanlang.");
  const k = String(fd.get("kind") ?? "") as TxnKind;
  const kind: TxnKind = KINDS.includes(k) ? k : "xarid";
  const amount = parseAmount(String(fd.get("amount") ?? ""));
  if (!amount || !Number.isFinite(amount) || amount <= 0) go(to, "xato", "Summani to'g'ri kiriting, masalan 2000000 yoki 2 mln.");
  const today = tashkentToday();
  const d = String(fd.get("txn_date") ?? "");
  const txn_date = isDate(d) ? d : today;
  const due = String(fd.get("due_date") ?? "");
  const m = String(fd.get("method") ?? "");
  await addSupplierTxn({
    supplier_id,
    kind,
    txn_date,
    amount: Math.round(amount * 100) / 100,
    due_date: (kind === "xarid" || kind === "boshlangich") && isDate(due) ? due : null,
    method: kind === "tolov" && PAY_METHODS.includes(m) ? m : "",
    note: String(fd.get("note") ?? "").trim().slice(0, 500),
    source: "sayt",
    ...authorFields(user),
  });
  done();
  go(to, "ok", kind === "tolov" ? "To'lov yozildi." : kind === "xarid" ? "Xarid yozildi." : "Yozildi.");
}

export async function removeTxn(fd: FormData) {
  const user = await requireArea(AREA);
  const t = await getSupplierTxn(Number(fd.get("id")));
  if (!t) go(back(fd), "xato", "Topilmadi.");
  if (!canDelete(user, t)) go(back(fd), "xato", "Faqat o'zingiz yozgan yozuvni o'chira olasiz.");
  await deleteSupplierTxn(t.id);
  done();
  go(back(fd), "ok", "Yozuv o'chirildi.");
}
