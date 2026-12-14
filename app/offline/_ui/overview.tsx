import Link from "next/link";
import * as B from "@/lib/billz-cached";
import { sumGeneral } from "@/lib/billz";
import { hasDb } from "@/lib/db";
import { getShopExpenses, sumExpenses } from "@/lib/shop-expenses";
import { getSupplierSummaries, totals } from "@/lib/shop-suppliers";
import { ErrorBox, attempt, sana, som, type Ctx } from "./blocks";
import type { Offline } from "./header";

const color = (v: number) => (v >= 0 ? "var(--ok)" : "var(--err)");

/** Umumiy ekran: asosiy raqamlar bitta joyda, har biri o'z bo'limiga olib boradi. */
export async function OverviewBlock({ c, o }: { c: Ctx; o: Offline }) {
  const [gen, exps, sups, stock] = await Promise.all([
    attempt(() => B.generalFor(c.today)(c.shopId, c.period.start, c.period.end, "year")),
    attempt(() => (hasDb() ? getShopExpenses(c.shopId, c.period.start, c.period.end) : Promise.resolve([]))),
    attempt(() => (hasDb() ? getSupplierSummaries(c.shopId, c.today) : Promise.resolve([]))),
    attempt(() => B.stock(c.shopId, c.today)),
  ]);

  const T = gen.ok ? sumGeneral(gen.v) : null;
  const E = exps.ok ? sumExpenses(exps.v) : null;
  const netProfit = T && E ? T.profit - E.operating : null;
  const S = sups.ok ? totals(sups.v, c.today) : null;
  const inStock = stock.ok ? stock.v.filter((s) => s.qty > 0) : [];
  const stockCost = inStock.reduce((a, s) => a + s.qty * s.supply, 0);
  const stockRetail = inStock.reduce((a, s) => a + s.qty * s.retail, 0);
  const units = inStock.reduce((a, s) => a + s.qty, 0);
  const noCost = inStock.filter((s) => !s.supply).length;
  console.log(`[offline] overview shop=${c.shopId} stockRows=${stock.ok ? stock.v.length : "x"} units=${Math.round(units)} cost=${Math.round(stockCost)} retail=${Math.round(stockRetail)} noCost=${noCost} supDebt=${S ? Math.round(S.debt) : "x"} overdue=${S ? Math.round(S.overdue) : "x"}`);
  const ownInGoods = stock.ok && S ? stockCost - S.debt : null;

  const L = {
    exp: o.plink("/offline/xarajatlar"),
    sup: o.link("/offline/yetkazib-beruvchilar"),
    stock: o.plink("/offline/qoldiq"),
  };
  const soon = S ? S.upcoming.slice(0, 6) : [];
  const nSup = sups.ok ? sups.v.filter((s) => s.is_active || s.debt).length : 0;

  return (
    <>
      <h2 style={{ marginTop: 26 }}>Moliyaviy holat</h2>
      <div className="kpis">
        <Link href={L.exp} className="card" style={{ display: "block" }}>
          <div className="small muted">Sof foyda · {c.period.label.toLowerCase()}</div>
          <div className="kv" style={{ color: netProfit === null ? undefined : color(netProfit) }}>{netProfit === null ? "—" : som(netProfit)}</div>
          <div className="small muted">{E ? `xarajat ${som(E.all)}` : "xarajatlarni olib bo'lmadi"} ›</div>
        </Link>
        <Link href={L.sup} className="card" style={{ display: "block" }}>
          <div className="small muted">Yetkazib beruvchilarga qarz</div>
          <div className="kv">{S ? som(S.debt) : "—"}</div>
          <div className="small" style={{ color: S?.overdue ? "var(--err)" : undefined }}>
            {S ? (S.overdue ? `muddati o'tgan ${som(S.overdue)}` : nSup ? `${nSup} ta yetkazib beruvchi` : "hali kiritilmagan") : ""} ›
          </div>
        </Link>
        <Link href={L.stock} className="card" style={{ display: "block" }}>
          <div className="small muted">Tovar qoldig&apos;i (tannarxda)</div>
          <div className="kv">{stock.ok ? som(stockCost) : "—"}</div>
          <div className="small muted">{stock.ok ? `${Math.round(units)} dona · sotuv narxida ${som(stockRetail)}` : "Billz'dan olib bo'lmadi"} ›</div>
        </Link>
        {ownInGoods !== null && S && S.debt > 0 ? (
          <div className="card">
            <div className="small muted">Tovardagi o&apos;z pulingiz</div>
            <div className="kv" style={{ color: color(ownInGoods) }}>{som(ownInGoods)}</div>
            <div className="small muted">qoldiq tannarxi − yetkazib beruvchilarga qarz</div>
          </div>
        ) : null}
      </div>
      {!gen.ok ? <ErrorBox e={gen.e} /> : null}
      {!stock.ok ? <ErrorBox e={stock.e} /> : null}
      {!sups.ok ? <div className="notice small" style={{ marginTop: 10 }}>⚠️ Yetkazib beruvchilarni o&apos;qib bo&apos;lmadi: {(sups.e as Error).message}</div> : null}
      {noCost ? (
        <div className="small muted" style={{ marginTop: 6 }}>
          {noCost} ta kitob turida Billz&apos;da tannarx kiritilmagan, ular qoldiq tannarxiga 0 bo&apos;lib qo&apos;shildi.
        </div>
      ) : null}

      {soon.length ? (
        <>
          <h2 style={{ marginTop: 22 }}>To&apos;lov muddatlari</h2>
          <div className="card" style={{ padding: 0, overflowX: "auto" }}>
            <table className="tbl">
              <thead><tr><th>Kimga</th><th>Qoldiq</th><th>Muddat</th></tr></thead>
              <tbody>
                {soon.map(({ s, o: p }) => (
                  <tr key={p.txn.id}>
                    <td><Link href={o.link(`/offline/yetkazib-beruvchilar/${s.id}`)}>{s.name}</Link></td>
                    <td>{som(p.left)}</td>
                    <td><span className={`badge${p.due! < c.today ? " err" : " warn"}`}>{p.due! < c.today ? "o'tgan: " : ""}{sana(p.due!)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </>
  );
}
