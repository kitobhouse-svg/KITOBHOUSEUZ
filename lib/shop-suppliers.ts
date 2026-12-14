import { db } from "@/lib/db";

// Offline do'kon: yetkazib beruvchilar (postavshiklar). Qarz = boshlang'ich + xaridlar − to'lovlar − qaytarishlar.
// To'lovlar eng eski xariddan boshlab yopiladi (FIFO): shundan qaysi xarid muddati o'tgani ko'rinadi.

export const DEFAULT_SHOP_ID = "5eda3e5f-1674-4fb0-8ff3-de95edb080ba"; // Store Kitobhouse

export type TxnKind = "boshlangich" | "xarid" | "tolov" | "qaytarish";
export const KIND_LABEL: Record<TxnKind, string> = {
  boshlangich: "Boshlang'ich qarz",
  xarid: "Xarid (nasiyaga)",
  tolov: "To'lov",
  qaytarish: "Tovar qaytarildi",
};
export const PAY_METHODS = ["naqd", "karta", "bank", "boshqa"];
export const isDebit = (k: TxnKind) => k === "boshlangich" || k === "xarid";

export type Supplier = {
  id: number;
  shop_id: string;
  name: string;
  phone: string;
  note: string;
  pay_terms_days: number | null;
  is_active: boolean;
  created_at: string;
};

export type SupplierTxn = {
  id: number;
  supplier_id: number;
  kind: TxnKind;
  txn_date: string;
  amount: number;
  due_date: string | null;
  method: string;
  note: string;
  source: string;
  created_by?: string | null;
  staff_id?: number | null;
  created_at: string;
};

export type OpenPurchase = { txn: SupplierTxn; left: number; due: string | null };
export type SupplierSummary = Supplier & {
  debt: number;
  purchased: number;
  paid: number;
  returned: number;
  lastPurchase: string | null;
  lastPayment: string | null;
  open: OpenPurchase[];
  overdue: number;
  nextDue: string | null;
  txns: SupplierTxn[];
};

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

function addDays(day: string, n: number) {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export async function getSuppliers(shopId: string): Promise<Supplier[]> {
  const c = await db();
  return check(await c.from("shop_suppliers").select("*").eq("shop_id", shopId).order("name")) as Supplier[];
}

export async function getSupplier(id: number): Promise<Supplier | null> {
  if (!Number.isInteger(id)) return null;
  const c = await db();
  return check(await c.from("shop_suppliers").select("*").eq("id", id).maybeSingle()) as Supplier | null;
}

export async function getSupplierTxns(supplierIds: number[]): Promise<SupplierTxn[]> {
  if (!supplierIds.length) return [];
  const c = await db();
  const rows = check(
    await c
      .from("shop_supplier_txns")
      .select("*")
      .in("supplier_id", supplierIds)
      .order("txn_date", { ascending: true })
      .order("id", { ascending: true })
      .limit(10000),
  ) as SupplierTxn[];
  return rows.map((r) => ({ ...r, amount: Number(r.amount) }));
}

/** Bitta yetkazib beruvchining hisob-kitobi. */
export function summarize(s: Supplier, txns: SupplierTxn[], today: string): SupplierSummary {
  let purchased = 0, opening = 0, paid = 0, returned = 0;
  let lastPurchase: string | null = null, lastPayment: string | null = null;
  for (const t of txns) {
    if (t.kind === "xarid") { purchased += t.amount; lastPurchase = t.txn_date; }
    else if (t.kind === "boshlangich") opening += t.amount;
    else if (t.kind === "tolov") { paid += t.amount; lastPayment = t.txn_date; }
    else returned += t.amount;
  }
  // FIFO: to'lov va qaytarishlar eng eski qarzdan boshlab yopadi.
  let credit = paid + returned;
  const open: OpenPurchase[] = [];
  for (const t of txns.filter((x) => isDebit(x.kind))) {
    const used = Math.min(credit, t.amount);
    credit -= used;
    const left = t.amount - used;
    if (left > 0.005) {
      const due = t.due_date ?? (s.pay_terms_days != null && t.kind === "xarid" ? addDays(t.txn_date, s.pay_terms_days) : null);
      open.push({ txn: t, left, due });
    }
  }
  const overdue = open.filter((o) => o.due && o.due < today).reduce((a, o) => a + o.left, 0);
  const nextDue = open.map((o) => o.due).filter((d): d is string => Boolean(d) && d! >= today).sort()[0] ?? null;
  return {
    ...s,
    debt: opening + purchased - paid - returned,
    purchased,
    paid,
    returned,
    lastPurchase,
    lastPayment,
    open,
    overdue,
    nextDue,
    txns,
  };
}

export async function getSupplierSummaries(shopId: string, today: string): Promise<SupplierSummary[]> {
  const sups = await getSuppliers(shopId);
  const txns = await getSupplierTxns(sups.map((s) => s.id));
  const by = new Map<number, SupplierTxn[]>();
  for (const t of txns) (by.get(t.supplier_id) ?? by.set(t.supplier_id, []).get(t.supplier_id)!).push(t);
  return sups.map((s) => summarize(s, by.get(s.id) ?? [], today));
}

export function totals(list: SupplierSummary[], today: string, soonDays = 14) {
  const soon = addDays(today, soonDays);
  let debt = 0, overdue = 0, dueSoon = 0, advance = 0;
  const upcoming: { s: SupplierSummary; o: OpenPurchase }[] = [];
  for (const s of list) {
    if (s.debt > 0) debt += s.debt; else advance += -s.debt;
    overdue += s.overdue;
    for (const o of s.open) {
      if (!o.due) continue;
      if (o.due <= soon) upcoming.push({ s, o });
      if (o.due >= today && o.due <= soon) dueSoon += o.left;
    }
  }
  upcoming.sort((a, b) => (a.o.due ?? "").localeCompare(b.o.due ?? ""));
  return { debt, overdue, dueSoon, advance, upcoming };
}

/** Davr ichidagi to'lovlar va xaridlar (xarajatlar sahifasi uchun). */
export async function getSupplierFlows(shopId: string, from: string, to: string) {
  const sups = await getSuppliers(shopId);
  if (!sups.length) return { paid: 0, purchased: 0, n: 0 };
  const c = await db();
  const rows = check(
    await c
      .from("shop_supplier_txns")
      .select("kind, amount")
      .in("supplier_id", sups.map((s) => s.id))
      .gte("txn_date", from)
      .lte("txn_date", to)
      .limit(10000),
  ) as { kind: TxnKind; amount: number }[];
  let paid = 0, purchased = 0, n = 0;
  for (const r of rows) {
    if (r.kind === "tolov") { paid += Number(r.amount); n += 1; }
    if (r.kind === "xarid") purchased += Number(r.amount);
  }
  return { paid, purchased, n };
}

export async function addSupplier(row: Pick<Supplier, "shop_id" | "name" | "phone" | "note" | "pay_terms_days">) {
  const c = await db();
  return check(await c.from("shop_suppliers").insert(row).select("id").single()) as { id: number };
}

export async function updateSupplier(id: number, patch: Partial<Pick<Supplier, "name" | "phone" | "note" | "pay_terms_days" | "is_active">>) {
  const c = await db();
  check(await c.from("shop_suppliers").update(patch).eq("id", id));
}

export async function deleteSupplier(id: number) {
  const c = await db();
  check(await c.from("shop_suppliers").delete().eq("id", id));
}

export async function addSupplierTxn(row: Omit<SupplierTxn, "id" | "created_at">) {
  const c = await db();
  return check(await c.from("shop_supplier_txns").insert(row).select("id").single()) as { id: number };
}

export async function getSupplierTxn(id: number): Promise<SupplierTxn | null> {
  if (!Number.isInteger(id)) return null;
  const c = await db();
  return check(await c.from("shop_supplier_txns").select("*").eq("id", id).maybeSingle()) as SupplierTxn | null;
}

export async function deleteSupplierTxn(id: number) {
  if (!Number.isInteger(id)) return;
  const c = await db();
  check(await c.from("shop_supplier_txns").delete().eq("id", id));
}
