import { db } from "@/lib/db";

// Offline do'kon (biznes) xarajatlari. Shaxsiy moliyadagi finance_entries bilan aralashmaydi.

export const SHOP_EXPENSE_CATEGORIES = [
  "Ijara",
  "Ish haqi",
  "Kommunal (svet, gaz, suv)",
  "Internet va aloqa",
  "Yetkazib berish va transport",
  "Xo'jalik va tozalik",
  "Qadoq va kanselyariya",
  "Reklama",
  "Soliq va bank to'lovlari",
  "Ta'mirlash va jihozlar",
  "Ovqat va choy",
  "Tovar xaridi (kitob olish)",
  "Boshqa",
];

/** Tovar xaridi tannarx orqali yalpi foydada allaqachon hisoblangan: sof foydadan ikkinchi marta ayirmaymiz. */
export const GOODS_CATEGORY = "Tovar xaridi (kitob olish)";
export const isGoods = (category: string) => category === GOODS_CATEGORY;

export type ShopExpense = {
  id: number;
  shop_id: string;
  shop_name: string;
  expense_date: string;
  amount: number;
  category: string;
  note: string;
  source: string;
  created_by?: string | null;
  staff_id?: number | null;
  created_at: string;
};

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export async function getShopExpenses(shopId: string, from: string, to: string): Promise<ShopExpense[]> {
  const c = await db();
  const rows = check(
    await c
      .from("shop_expenses")
      .select("*")
      .eq("shop_id", shopId)
      .gte("expense_date", from)
      .lte("expense_date", to)
      .order("expense_date", { ascending: false })
      .order("id", { ascending: false })
      .limit(2000),
  ) as ShopExpense[];
  return rows.map((r) => ({ ...r, amount: Number(r.amount) }));
}

export async function addShopExpense(row: Omit<ShopExpense, "id" | "created_at">) {
  const c = await db();
  return check(await c.from("shop_expenses").insert(row).select("id").single()) as { id: number };
}

export async function getShopExpense(id: number): Promise<ShopExpense | null> {
  if (!Number.isInteger(id)) return null;
  const c = await db();
  return check(await c.from("shop_expenses").select("*").eq("id", id).maybeSingle()) as ShopExpense | null;
}

export async function deleteShopExpense(id: number) {
  if (!Number.isInteger(id)) return;
  const c = await db();
  check(await c.from("shop_expenses").delete().eq("id", id));
}

export function sumExpenses(list: ShopExpense[]) {
  let all = 0;
  let goods = 0;
  for (const e of list) {
    all += e.amount;
    if (isGoods(e.category)) goods += e.amount;
  }
  return { all, goods, operating: all - goods };
}
