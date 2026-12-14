import * as B from "@/lib/billz-cached";
import { hasBillz, sumGeneral } from "@/lib/billz";
import { hasDb } from "@/lib/db";
import { getShopExpenses, sumExpenses } from "@/lib/shop-expenses";
import { DEFAULT_SHOP_ID } from "@/lib/shop-suppliers";

// Kitob House do'koni (Billz'dagi Store Kitobhouse) puli: biznes moliyasi uchun.

export type KhFinance = {
  net: number | null; // sof tushum
  profit: number | null; // yalpi foyda (tannarxdan keyin)
  orders: number | null;
  expenses: number | null; // jami do'kon xarajati
  operating: number | null; // tovar xaridisiz xarajat
  goods: number | null; // tovar xaridi (yalpi foydada tannarx sifatida bor)
  netProfit: number | null; // yalpi foyda − xarajat (tovar xaridisiz)
  errors: string[];
};

export async function kitobHouseFinance(start: string, end: string, today: string): Promise<KhFinance> {
  const errors: string[] = [];
  const [gen, exps] = await Promise.all([
    hasBillz()
      ? B.generalFor(today)(DEFAULT_SHOP_ID, start, end, "year").then(sumGeneral).catch((e: Error) => { errors.push(`Billz: ${e.message}`); return null; })
      : Promise.resolve(null).then(() => { errors.push("Billz ulanmagan"); return null; }),
    hasDb()
      ? getShopExpenses(DEFAULT_SHOP_ID, start, end).then(sumExpenses).catch((e: Error) => { errors.push(`Xarajatlar: ${e.message}`); return null; })
      : Promise.resolve(null),
  ]);
  return {
    net: gen?.net ?? null,
    profit: gen?.profit ?? null,
    orders: gen?.orders ?? null,
    expenses: exps?.all ?? null,
    operating: exps?.operating ?? null,
    goods: exps?.goods ?? null,
    netProfit: gen && exps ? gen.profit - exps.operating : null,
    errors,
  };
}
