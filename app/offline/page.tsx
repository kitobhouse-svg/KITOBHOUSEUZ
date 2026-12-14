import Link from "next/link";
import { Suspense } from "react";
import Shell from "@/components/Shell";
import ShopSelect from "@/components/ShopSelect";
import * as B from "@/lib/billz-cached";
import {
  BillzError,
  addDays,
  daysBetween,
  hasBillz,
  localParts,
  monthEnd,
  monthStart,
  sumGeneral,
  tashkentToday,
  type Detalization,
} from "@/lib/billz";
import { SHOP_EXPENSE_CATEGORIES, GOODS_CATEGORY, getShopExpenses, isGoods, sumExpenses } from "@/lib/shop-expenses";
import { hasDb } from "@/lib/db";
import SubmitButton from "@/components/SubmitButton";
import { addExpense, removeExpense } from "./actions";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const OY = ["yan", "fev", "mar", "apr", "may", "iyun", "iyul", "avg", "sen", "okt", "noy", "dek"];
const HAFTA = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"];
const MAX_TXN_DAYS = 92;

function som(v: number) {
  return Math.round(v).toLocaleString("ru-RU").replace(/[\s,]/g, " ") + " so'm";
}
function dona(v: number) {
  return `${Math.round(v * 100) / 100} dona`;
}
function pct(v: number) {
  return `${Math.round(v * 10) / 10}%`;
}
function sana(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}/.test(day)) return day;
  return `${Number(day.slice(8, 10))} ${OY[Number(day.slice(5, 7)) - 1]}`;
}

function errMessage(e: unknown) {
  if (e instanceof BillzError) {
    const hint =
      e.status === 401
        ? " Kalit noto'g'ri yoki o'chirilgan. Billz'da yangi kalit yarating va Vercel'dagi BILLZ_SECRET_TOKEN'ni almashtiring."
        : e.status === 403
          ? " Kalit rolida bu hisobot uchun ruxsat yo'q. Billz → Sozlamalar → Kompaniya → Integratsiya kalitlari → kalitning roli: hisobotlarni ko'rish huquqlarini yoqing."
          : e.status === 429
            ? " Billz so'rovlar limitiga yetdik, birozdan keyin sahifani yangilang."
            : "";
    return `${e.where}: ${e.message}${e.status ? ` (kod ${e.status})` : ""}.${hint}`;
  }
  return (e as Error).message;
}

function Change({ now, prev }: { now: number; prev: number }) {
  if (!prev) return null;
  const d = ((now - prev) / Math.abs(prev)) * 100;
  const up = d >= 0;
  return (
    <span className="small" style={{ color: up ? "var(--ok)" : "var(--err)", fontWeight: 600 }}>
      {up ? "▲" : "▼"} {pct(Math.abs(d))}
    </span>
  );
}

function Bars({ data, fmt = som, height = 170 }: { data: { label: string; value: number; sub?: string }[]; fmt?: (v: number) => string; height?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="bars" style={{ height }}>
      {data.map((d, i) => (
        <div key={d.label + i} className="bar" title={`${d.label}: ${fmt(d.value)}${d.sub ? ` · ${d.sub}` : ""}`}>
          <div className="fill" style={{ height: `${Math.max(2, (d.value / max) * 100)}%`, opacity: d.value ? 1 : 0.25 }} />
          <div className="lbl">{d.label}</div>
        </div>
      ))}
    </div>
  );
}

function HList({ data, fmt = som }: { data: { label: string; value: number; sub?: string }[]; fmt?: (v: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const total = data.reduce((a, d) => a + d.value, 0) || 1;
  return (
    <div className="hlist">
      {data.map((d) => (
        <div key={d.label} className="hrow">
          <div className="spread small">
            <span>{d.label}</span>
            <span>
              <b>{fmt(d.value)}</b> <span className="muted">· {pct((d.value / total) * 100)}{d.sub ? ` · ${d.sub}` : ""}</span>
            </span>
          </div>
          <div className="htrack"><div className="hfill" style={{ width: `${Math.max(1, (d.value / max) * 100)}%` }} /></div>
        </div>
      ))}
    </div>
  );
}

function Empty({ text = "Bu davrda ma'lumot topilmadi." }: { text?: string }) {
  return <div style={{ padding: 16 }} className="muted">{text}</div>;
}

type Period = { key: string; label: string; start: string; end: string };

function resolvePeriod(sp: { davr?: string; dan?: string; gacha?: string }, today: string): Period {
  const valid = (d?: string) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : "");
  const dan = valid(sp.dan);
  const gacha = valid(sp.gacha);
  if (dan && gacha && dan <= gacha) return { key: "oraliq", label: `${sana(dan)} – ${sana(gacha)}`, start: dan, end: gacha > today ? today : gacha };
  switch (sp.davr) {
    case "bugun":
      return { key: "bugun", label: "Bugun", start: today, end: today };
    case "kecha":
      return { key: "kecha", label: "Kecha", start: addDays(today, -1), end: addDays(today, -1) };
    case "7":
      return { key: "7", label: "Oxirgi 7 kun", start: addDays(today, -6), end: today };
    case "oy":
      return { key: "oy", label: "Shu oy", start: monthStart(today), end: today };
    case "otgan": {
      const s = monthStart(today, 1);
      return { key: "otgan", label: "O'tgan oy", start: s, end: monthEnd(s) };
    }
    case "90":
      return { key: "90", label: "Oxirgi 90 kun", start: addDays(today, -89), end: today };
    case "365":
      return { key: "365", label: "Oxirgi 12 oy", start: addDays(today, -364), end: today };
    default:
      return { key: "30", label: "Oxirgi 30 kun", start: addDays(today, -29), end: today };
  }
}

const PERIODS: [string, string][] = [
  ["bugun", "Bugun"],
  ["kecha", "Kecha"],
  ["7", "7 kun"],
  ["30", "30 kun"],
  ["oy", "Shu oy"],
  ["otgan", "O'tgan oy"],
  ["90", "90 kun"],
  ["365", "12 oy"],
];


type Ctx = {
  shopId: string;
  today: string;
  period: Period;
  days: number;
  prevStart: string;
  prevEnd: string;
  detal: Detalization;
  txnStart: string;
  qs: (extra: Record<string, string>) => string;
  showAllSlow: boolean;
};

function Loading({ title, h = 120 }: { title?: string; h?: number }) {
  return (
    <>
      {title ? <h2 style={{ marginTop: 26 }}>{title}</h2> : null}
      <div className="card skeleton" style={{ height: h }}><span className="small muted">Billz&apos;dan yuklanmoqda…</span></div>
    </>
  );
}

function ErrorBox({ e }: { e: unknown }) {
  return <div className="notice small" style={{ marginTop: 12 }}>⚠️ {errMessage(e)}</div>;
}

async function attempt<T>(fn: () => Promise<T>): Promise<{ ok: true; v: T } | { ok: false; e: unknown }> {
  try {
    return { ok: true, v: await fn() };
  } catch (e) {
    return { ok: false, e };
  }
}

// ───────── Bugungi savdo (eng tepada) ─────────
const PAY_LABEL: [RegExp, string][] = [
  [/paynet|qr/i, "Paynet QR"],
  [/карт|kart|card|uzcard|humo/i, "Karta"],
  [/налич|naqd|cash/i, "Naqd"],
  [/долг|nasiya|qarz/i, "Nasiya (qarzga)"],
];
function payLabel(name: string) {
  for (const [re, l] of PAY_LABEL) if (re.test(name)) return l;
  return name || "Boshqa";
}
function hhmm(raw: string) {
  const m = raw.match(/[ T](\d{2}):(\d{2})/);
  return m ? `${m[1]}:${m[2]}` : "";
}
function tashkentNowHHMM() {
  return new Date(Date.now() + 5 * 3600_000).toISOString().slice(11, 16);
}

async function TodayBlock({ shopId, shopName, today }: { shopId: string; shopName: string; today: string }) {
  const yesterday = addDays(today, -1);
  const r = await attempt(() => Promise.all([B.transactionsLive(shopId, today, today), B.transactions(shopId, yesterday, yesterday)]));
  if (!r.ok) return <ErrorBox e={r.e} />;
  const [tx, ty] = r.v;
  const extra = await attempt(() => Promise.all([hasDb() ? getShopExpenses(shopId, today, today) : Promise.resolve([]), B.generalLive(shopId, today, today, "day")]));
  const todayExp = extra.ok ? sumExpenses(extra.v[0]) : null;
  const todayGp = extra.ok ? sumGeneral(extra.v[1]).profit : null;
  const now = tashkentNowHHMM();
  const signed = (t: { type: string; total: number }) => (t.type === "RETURN" ? -Math.abs(t.total) : t.total);
  const total = tx.reduce((a, t) => a + signed(t), 0);
  const sales = tx.filter((t) => t.type !== "RETURN");
  const yUntil = ty.filter((t) => { const h = hhmm(t.date); return !h || h <= now; });
  const yTotal = yUntil.reduce((a, t) => a + signed(t), 0);
  const yFull = ty.reduce((a, t) => a + signed(t), 0);
  const last = sales.map((t) => hhmm(t.date)).filter(Boolean).sort().pop();

  const pay = new Map<string, { sum: number; n: number }>();
  for (const l of ["Paynet QR", "Karta", "Naqd"]) pay.set(l, { sum: 0, n: 0 });
  for (const t of tx) {
    const k = t.type === "RETURN" ? -1 : 1;
    for (const p of t.payments) {
      const l = payLabel(p.name);
      const cur = pay.get(l) ?? { sum: 0, n: 0 };
      cur.sum += k * Math.abs(p.sum);
      if (k > 0) cur.n += 1;
      pay.set(l, cur);
    }
  }
  const paySum = [...pay.values()].reduce((a, v) => a + v.sum, 0);
  const payRows = [...pay.entries()].filter(([l, v]) => v.sum !== 0 || ["Paynet QR", "Karta", "Naqd"].includes(l));
  console.log(`[billz] today shop=${shopId} n=${tx.length} total=${Math.round(total)} pay=${Math.round(paySum)} yUntil=${Math.round(yTotal)} yFull=${Math.round(yFull)} now=${now}`);

  return (
    <div className="card" style={{ marginBottom: 18, padding: 22 }}>
      <div className="small muted">Bugungi umumiy savdo · {shopName} · {sana(today)}, soat {now} holatiga</div>
      <div style={{ fontSize: 40, fontWeight: 800, lineHeight: 1.15, margin: "6px 0 4px" }}>{som(total)}</div>
      <div className="small muted">
        {sales.length} ta chek{last ? ` · oxirgi chek ${last}` : ""}
        {yTotal ? <> · kecha shu vaqtgacha {som(yTotal)} <Change now={total} prev={yTotal} /></> : null}
        {yFull ? <> · kecha kun bo&apos;yi {som(yFull)}</> : null}
      </div>
      {todayExp ? (
        <div className="small" style={{ marginTop: 8 }}>
          Bugungi xarajat: <b>{som(todayExp.all)}</b> · savdo minus xarajat: <b>{som(total - todayExp.all)}</b>
          {todayGp !== null && todayGp !== 0 ? <> · sof foyda: <b style={{ color: todayGp - todayExp.operating >= 0 ? "var(--ok)" : "var(--err)" }}>{som(todayGp - todayExp.operating)}</b></> : null}
          {" "}<a href="#xarajatlar" className="muted">xarajat yozish ›</a>
        </div>
      ) : null}
      <div className="kpis" style={{ marginTop: 14 }}>
        {payRows.map(([l, v]) => (
          <div key={l} className="card">
            <div className="small muted">{l}</div>
            <div className="kv">{som(v.sum)}</div>
            <div className="small muted">{paySum ? pct((v.sum / paySum) * 100) : "0%"} · {v.n} ta to&apos;lov</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ───────── Asosiy ko'rsatkichlar ─────────
async function KpiBlock({ c }: { c: Ctx }) {
  const r = await attempt(() => Promise.all([B.generalFor(c.today)(c.shopId, c.period.start, c.period.end, c.detal), B.general(c.shopId, c.prevStart, c.prevEnd, "year")]));
  if (!r.ok) return <ErrorBox e={r.e} />;
  const T = sumGeneral(r.v[0]);
  // Bugun hali tugamagan: to'liq kecha bilan solishtirish noto'g'ri, shuning uchun bu yerda ko'rsatmaymiz.
  const P = c.period.key === "bugun" ? sumGeneral([]) : sumGeneral(r.v[1]);
  return (
    <>
      <div className="kpis">
        <div className="card"><div className="small muted">Sof tushum</div><div className="kv">{som(T.net)}</div><Change now={T.net} prev={P.net} /></div>
        <div className="card"><div className="small muted">Yalpi foyda</div><div className="kv">{som(T.profit)}</div><div className="small muted">marja {pct(T.margin)} <Change now={T.profit} prev={P.profit} /></div></div>
        <div className="card"><div className="small muted">Cheklar soni</div><div className="kv">{T.orders}</div><Change now={T.orders} prev={P.orders} /></div>
        <div className="card"><div className="small muted">O&apos;rtacha chek</div><div className="kv">{som(T.avgCheque)}</div><Change now={T.avgCheque} prev={P.avgCheque} /></div>
        <div className="card"><div className="small muted">Sotilgan kitob</div><div className="kv">{dona(T.sold)}</div><Change now={T.sold} prev={P.sold} /></div>
        <div className="card"><div className="small muted">Yalpi sotuv</div><div className="kv">{som(T.gross)}</div><div className="small muted">chegirma {som(T.discount)}</div></div>
        <div className="card"><div className="small muted">Qaytarishlar</div><div className="kv" style={{ color: T.returns ? "var(--err)" : undefined }}>{T.returns} ta</div><div className="small muted">{dona(T.returnedQty)} · {som(T.returnedSum)}</div></div>
        <div className="card"><div className="small muted">Kunlik o&apos;rtacha</div><div className="kv">{som(T.net / c.days)}</div><div className="small muted">{Math.round((T.orders / c.days) * 10) / 10} chek/kun</div></div>
      </div>
      {c.period.key === "bugun" ? <div className="small muted" style={{ marginTop: 6 }}>Bugun hali tugamagan. Kecha shu vaqtgacha bo&apos;lgan savdo bilan solishtirish yuqorida.</div> : null}
      {P.net ? <div className="small muted" style={{ marginTop: 6 }}>▲▼ oldingi shuncha kunlik davr bilan solishtirish ({sana(c.prevStart)} – {sana(c.prevEnd)}: {som(P.net)}).</div> : null}
    </>
  );
}

// ───────── Xarajatlar va sof foyda ─────────
type ExpCtx = { c: Ctx; shopName: string; ok?: string; err?: string; back: string; showAll: boolean };

async function ExpenseBlock({ c, shopName, ok, err, back, showAll }: ExpCtx) {
  const gran: Detalization = c.days <= 62 ? "day" : "month";
  const r = await attempt(() =>
    Promise.all([
      getShopExpenses(c.shopId, c.period.start, c.period.end),
      B.generalFor(c.today)(c.shopId, c.period.start, c.period.end, gran),
      B.productSales(c.shopId, c.period.start, c.period.end).catch(() => []),
    ]),
  );
  const title = <h2 id="xarajatlar" style={{ marginTop: 26 }}>Xarajatlar va sof foyda · {c.period.label.toLowerCase()}</h2>;
  if (!r.ok) return <>{title}<ErrorBox e={r.e} /></>;
  const [exps, general, products] = r.v;
  const T = sumGeneral(general);
  const E = sumExpenses(exps);
  const cashLeft = T.net - E.all;
  const netProfit = T.profit - E.operating;
  const noCost = products.filter((p) => p.netSales > 0 && p.profit >= p.netSales * 0.999);
  const noCostSum = noCost.reduce((a, p) => a + p.netSales, 0);

  // Kunlar (yoki oylar) bo'yicha jadval
  const keyOf = (d: string) => { const day = localParts(d).day || d.slice(0, 10); return gran === "day" ? day : day.slice(0, 7); };
  const rows = new Map<string, { net: number; gp: number; exp: number; op: number; n: number }>();
  const get = (k: string) => rows.get(k) ?? rows.set(k, { net: 0, gp: 0, exp: 0, op: 0, n: 0 }).get(k)!;
  for (const g of general) { const x = get(keyOf(g.date)); x.net += g.net; x.gp += g.profit; }
  for (const e of exps) { const x = get(keyOf(e.expense_date)); x.exp += e.amount; x.n += 1; if (!isGoods(e.category)) x.op += e.amount; }
  const table = [...rows.entries()].filter(([, v]) => v.net || v.exp).sort((a, b) => b[0].localeCompare(a[0]));
  const label = (k: string) => (gran === "day" ? `${sana(k)}, ${HAFTA[localParts(k).weekday ?? 0] ?? ""}` : `${OY[Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}`);

  const cat = new Map<string, { sum: number; n: number }>();
  for (const e of exps) { const x = cat.get(e.category) ?? { sum: 0, n: 0 }; x.sum += e.amount; x.n += 1; cat.set(e.category, x); }
  const catData = [...cat.entries()].map(([label, v]) => ({ label, value: v.sum, sub: `${v.n} ta` })).sort((a, b) => b.value - a.value);
  const listShown = showAll ? exps : exps.slice(0, 30);
  const color = (v: number) => (v >= 0 ? "var(--ok)" : "var(--err)");

  return (
    <>
      {title}
      {ok ? <div className="notice small" style={{ marginBottom: 10 }}>✅ {ok === "o" ? "Xarajat o'chirildi." : "Xarajat yozildi."}</div> : null}
      {err ? <div className="notice small" style={{ marginBottom: 10 }}>⚠️ {err === "izoh" ? "Xarajat nima uchun ekanini yozing." : "Summani to'g'ri kiriting, masalan 150000."}</div> : null}

      <details className="card" open={exps.length === 0 || Boolean(err)}>
        <summary>＋ Xarajat yozish</summary>
        <form action={addExpense} className="stack" style={{ marginTop: 12 }}>
          <input type="hidden" name="back" value={back} />
          <input type="hidden" name="shop_id" value={c.shopId} />
          <input type="hidden" name="shop_name" value={shopName} />
          <div className="fields">
            <div><label>Summa (so&apos;m)</label><input name="amount" inputMode="decimal" required placeholder="150000" autoComplete="off" /></div>
            <div>
              <label>Toifa</label>
              <select name="category" defaultValue="Boshqa">
                {SHOP_EXPENSE_CATEGORIES.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            </div>
            <div><label>Sana</label><input name="expense_date" type="date" defaultValue={c.today} max={c.today} /></div>
          </div>
          <div><label>Nima uchun</label><input name="note" required maxLength={500} placeholder="masalan: dekabr oyi ijarasi, 2 qop qog'oz paket" /></div>
          <SubmitButton pending="Saqlanmoqda…">Xarajatni yozish</SubmitButton>
          <div className="small muted">{shopName} do&apos;koniga yoziladi. Chatda ham yozsa bo&apos;ladi: &quot;do&apos;kon xarajati: 150 ming ijara&quot;.</div>
        </form>
      </details>

      <div className="kpis" style={{ marginTop: 14 }}>
        <div className="card"><div className="small muted">Savdo (sof tushum)</div><div className="kv">{som(T.net)}</div><div className="small muted">{T.orders} ta chek</div></div>
        <div className="card"><div className="small muted">Xarajatlar</div><div className="kv" style={{ color: E.all ? "var(--err)" : undefined }}>{som(E.all)}</div><div className="small muted">{exps.length} ta yozuv</div></div>
        <div className="card"><div className="small muted">Savdo minus xarajat</div><div className="kv" style={{ color: color(cashLeft) }}>{som(cashLeft)}</div><div className="small muted">kitoblar tannarxi ayrilmagan</div></div>
        <div className="card"><div className="small muted">Yalpi foyda (savdo − tannarx)</div><div className="kv">{som(T.profit)}</div><div className="small muted">marja {pct(T.margin)}</div></div>
        <div className="card"><div className="small muted">Sof foyda</div><div className="kv" style={{ color: color(netProfit) }}>{som(netProfit)}</div><div className="small muted">yalpi foyda − xarajat{T.net ? ` · ${pct((netProfit / T.net) * 100)}` : ""}</div></div>
      </div>
      <div className="small muted" style={{ marginTop: 6 }}>
        Sof foyda = Billz&apos;dagi yalpi foyda (sotilgan kitoblarning tannarxi ayrilgan) minus do&apos;kon xarajatlari.
        {E.goods ? <> &quot;{GOODS_CATEGORY}&quot; toifasidagi {som(E.goods)} sof foydadan ayrilmadi: kitob tannarxi yalpi foydada allaqachon hisoblangan.</> : null}
      </div>
      {noCost.length ? (
        <div className="notice small" style={{ marginTop: 10 }}>
          ⚠️ Bu davrda sotilgan {noCost.length} ta mahsulotning tannarxi Billz&apos;da kiritilmagan ({som(noCostSum)} savdo). Ularning butun narxi foyda bo&apos;lib ko&apos;rinadi, shuning uchun yalpi va sof foyda haqiqatdan biroz ko&apos;p chiqishi mumkin.
          {" "}{noCost.slice(0, 5).map((p) => p.name).join(", ")}{noCost.length > 5 ? "…" : ""}
        </div>
      ) : null}

      <h2 style={{ marginTop: 22 }}>{gran === "day" ? "Har kuni" : "Har oy"}: savdo, xarajat va foyda</h2>
      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        {table.length === 0 ? <Empty /> : (
          <table className="tbl">
            <thead><tr><th>{gran === "day" ? "Kun" : "Oy"}</th><th>Savdo</th><th>Xarajat</th><th>Savdo − xarajat</th><th>Yalpi foyda</th><th>Sof foyda</th></tr></thead>
            <tbody>
              {table.map(([k, v]) => (
                <tr key={k}>
                  <td>{label(k)}</td>
                  <td>{som(v.net)}</td>
                  <td>{v.exp ? <span style={{ color: "var(--err)" }}>{som(v.exp)}</span> : <span className="muted">—</span>}</td>
                  <td>{som(v.net - v.exp)}</td>
                  <td>{som(v.gp)}</td>
                  <td><b style={{ color: color(v.gp - v.op) }}>{som(v.gp - v.op)}</b></td>
                </tr>
              ))}
              <tr>
                <td><b>Jami</b></td>
                <td><b>{som(T.net)}</b></td>
                <td><b>{som(E.all)}</b></td>
                <td><b>{som(cashLeft)}</b></td>
                <td><b>{som(T.profit)}</b></td>
                <td><b style={{ color: color(netProfit) }}>{som(netProfit)}</b></td>
              </tr>
            </tbody>
          </table>
        )}
      </div>

      {exps.length ? (
        <div className="two">
          <div>
            <h2 style={{ marginTop: 22 }}>Xarajat toifalari</h2>
            <div className="card"><HList data={catData} /></div>
          </div>
          <div>
            <h2 style={{ marginTop: 22 }}>Xarajatlar ro&apos;yxati</h2>
            <div className="card" style={{ padding: 0, overflowX: "auto" }}>
              <table className="tbl">
                <thead><tr><th>Sana</th><th>Nima uchun</th><th>Summa</th><th></th></tr></thead>
                <tbody>
                  {listShown.map((e) => (
                    <tr key={e.id}>
                      <td className="small">{sana(e.expense_date)}</td>
                      <td>{e.note || "—"}<div className="small muted">{e.category}{e.source === "chat" ? " · chatdan" : ""}</div></td>
                      <td style={{ whiteSpace: "nowrap" }}>{som(e.amount)}</td>
                      <td>
                        <form action={removeExpense}>
                          <input type="hidden" name="id" value={e.id} />
                          <input type="hidden" name="back" value={back} />
                          <button className="ghost" type="submit" title="O'chirish" style={{ padding: "4px 8px" }}>✕</button>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {exps.length > 30 ? (
              <div className="small" style={{ marginTop: 8 }}>
                {showAll ? <Link href={c.qs({}) + "#xarajatlar"}>Faqat 30 tasini ko&apos;rsatish</Link> : <Link href={c.qs({ xarajat: "hammasi" }) + "#xarajatlar"}>Hammasini ko&apos;rsatish ({exps.length})</Link>}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}

// ───────── Dinamika va hafta kunlari ─────────
async function TrendBlock({ c }: { c: Ctx }) {
  const title = `Sof tushum ${c.detal === "day" ? "kunlar" : c.detal === "week" ? "haftalar" : "oylar"} bo'yicha`;
  const r = await attempt(() => B.generalFor(c.today)(c.shopId, c.period.start, c.period.end, c.detal));
  if (!r.ok) return <><h2 style={{ marginTop: 26 }}>{title}</h2><ErrorBox e={r.e} /></>;
  const series = r.v;
  const chart = series.map((x) => ({ label: c.detal === "month" ? (sana(x.date).split(" ")[1] ?? x.date) : sana(x.date), value: x.net, sub: `${x.orders} chek` }));
  const wd = Array.from({ length: 7 }, () => ({ sum: 0, n: 0, orders: 0 }));
  if (c.detal === "day") {
    for (const x of series) {
      const p = localParts(x.date);
      if (p.weekday === null) continue;
      wd[p.weekday].sum += x.net;
      wd[p.weekday].orders += x.orders;
      wd[p.weekday].n += 1;
    }
  }
  const weekdayData = wd.map((w, i) => ({ label: HAFTA[i], value: w.n ? w.sum / w.n : 0, sub: `o'rtacha ${w.n ? Math.round(w.orders / w.n) : 0} chek` }));
  return (
    <>
      <h2 style={{ marginTop: 26 }}>{title}</h2>
      <div className="card">{chart.length ? <Bars data={chart} /> : <Empty />}</div>
      {c.detal === "day" && c.days >= 7 ? (
        <>
          <h2 style={{ marginTop: 26 }}>Hafta kunlari (o&apos;rtacha kunlik tushum)</h2>
          <div className="card"><Bars data={weekdayData} height={140} /></div>
        </>
      ) : null}
    </>
  );
}

// ───────── Oylar ─────────
async function MonthsBlock({ c }: { c: Ctx }) {
  const r = await attempt(() => B.general(c.shopId, monthStart(c.today, 11), c.today, "month"));
  return (
    <>
      <h2 style={{ marginTop: 26 }}>Oylar bo&apos;yicha (12 oy)</h2>
      {!r.ok ? <ErrorBox e={r.e} /> : (
        <div className="card" style={{ padding: 0, overflowX: "auto" }}>
          {r.v.length === 0 ? <Empty /> : (
            <table className="tbl">
              <thead><tr><th>Oy</th><th>Sof tushum</th><th>Foyda</th><th>Cheklar</th><th>O&apos;rt. chek</th><th>Sotildi</th><th>Qaytarish</th></tr></thead>
              <tbody>
                {[...r.v].reverse().map((m) => (
                  <tr key={m.date}>
                    <td>{OY[Number(m.date.slice(5, 7)) - 1] ?? m.date} {m.date.slice(2, 4)}</td>
                    <td><b>{som(m.net)}</b></td>
                    <td>{som(m.profit)}</td>
                    <td>{m.orders}</td>
                    <td>{som(m.avgCheque)}</td>
                    <td>{dona(m.sold)}</td>
                    <td>{m.returns}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </>
  );
}

// ───────── Cheklar: soatlar, to'lov, chek hajmi, kassirlar, qaytarishlar ─────────
async function TxnBlock({ c }: { c: Ctx }) {
  const r = await attempt(() => B.transactionsFor(c.today)(c.shopId, c.txnStart, c.period.end));
  if (!r.ok) return <><h2 style={{ marginTop: 26 }}>Cheklar</h2><ErrorBox e={r.e} /></>;
  const txns = r.v;
  const sales = txns.filter((t) => t.type !== "RETURN");
  const returns = txns.filter((t) => t.type === "RETURN");

  const byHour = Array.from({ length: 24 }, () => ({ sum: 0, n: 0 }));
  for (const t of sales) if (t.hour !== null) { byHour[t.hour].sum += t.total; byHour[t.hour].n += 1; }
  const firstH = byHour.findIndex((h) => h.n > 0);
  const lastH = 23 - [...byHour].reverse().findIndex((h) => h.n > 0);
  const hourData = firstH >= 0 ? byHour.slice(firstH, lastH + 1).map((h, i) => ({ label: String(firstH + i).padStart(2, "0"), value: h.sum, sub: `${h.n} chek` })) : [];
  const busiest = hourData.length ? hourData.reduce((a, b) => (b.value > a.value ? b : a)) : null;

  const pay = new Map<string, { sum: number; n: number }>();
  for (const t of sales) for (const p of t.payments) {
    const cur = pay.get(p.name) ?? { sum: 0, n: 0 };
    cur.sum += p.sum;
    cur.n += 1;
    pay.set(p.name, cur);
  }
  const payData = [...pay.entries()].map(([label, v]) => ({ label, value: v.sum, sub: `${v.n} ta` })).sort((a, b) => b.value - a.value);

  const buckets: [string, number, number][] = [
    ["50 mingacha", 0, 50_000],
    ["50–100 ming", 50_000, 100_000],
    ["100–200 ming", 100_000, 200_000],
    ["200–500 ming", 200_000, 500_000],
    ["500 mingdan ko'p", 500_000, Infinity],
  ];
  const chequeData = buckets.map(([label, a, b]) => ({ label, value: sales.filter((t) => t.total >= a && t.total < b).length }));

  const cash = new Map<string, { sum: number; n: number; ret: number }>();
  for (const t of txns) {
    const k = t.cashier || "Noma'lum";
    const cur = cash.get(k) ?? { sum: 0, n: 0, ret: 0 };
    if (t.type === "RETURN") cur.ret += Math.abs(t.total);
    else { cur.sum += t.total; cur.n += 1; }
    cash.set(k, cur);
  }
  const cashiers = [...cash.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.sum - a.sum);

  return (
    <>
      {c.days > MAX_TXN_DAYS ? <div className="small muted" style={{ marginTop: 18 }}>Quyidagi soatlar, to&apos;lov turlari va kassirlar oxirgi {MAX_TXN_DAYS} kun cheklari bo&apos;yicha.</div> : null}
      <h2 style={{ marginTop: 26 }}>Soatlar bo&apos;yicha</h2>
      <div className="card">
        {hourData.length ? (
          <>
            <Bars data={hourData} height={140} />
            {busiest ? <div className="small muted" style={{ marginTop: 6 }}>Eng gavjum soat: {busiest.label}:00 ({busiest.sub})</div> : null}
          </>
        ) : <Empty />}
      </div>
      <div className="two">
        <div>
          <h2 style={{ marginTop: 26 }}>To&apos;lov turlari</h2>
          <div className="card">{payData.length ? <HList data={payData} /> : <Empty />}</div>
        </div>
        <div>
          <h2 style={{ marginTop: 26 }}>Chek hajmi</h2>
          <div className="card">{sales.length ? <HList data={chequeData} fmt={(v) => `${v} chek`} /> : <Empty />}</div>
        </div>
      </div>
      <div className="two">
        <div>
          <h2 style={{ marginTop: 26 }}>Kassirlar</h2>
          <div className="card" style={{ padding: 0, overflowX: "auto" }}>
            {cashiers.length === 0 ? <Empty /> : (
              <table className="tbl">
                <thead><tr><th>Kassir</th><th>Sotuv</th><th>Cheklar</th><th>Qaytarish</th></tr></thead>
                <tbody>
                  {cashiers.map((x) => (
                    <tr key={x.name}><td>{x.name}</td><td>{som(x.sum)}</td><td>{x.n}</td><td>{x.ret ? som(x.ret) : "—"}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
        <div>
          <h2 style={{ marginTop: 26 }}>Oxirgi qaytarishlar</h2>
          <div className="card" style={{ padding: 0, overflowX: "auto" }}>
            {returns.length === 0 ? <Empty text="Bu davrda qaytarish bo'lmagan." /> : (
              <table className="tbl">
                <thead><tr><th>Sana</th><th>Summa</th><th>Kassir</th></tr></thead>
                <tbody>
                  {[...returns].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 15).map((t) => (
                    <tr key={t.id}><td className="small">{t.date.slice(0, 16)}</td><td>{som(Math.abs(t.total))}</td><td className="small">{t.cashier || "—"}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

// ───────── Sotuvchilar ─────────
async function SellersBlock({ c }: { c: Ctx }) {
  const r = await attempt(() => B.sellers(c.shopId, c.period.start, c.period.end));
  return (
    <>
      <h2 style={{ marginTop: 26 }}>Sotuvchilar</h2>
      {!r.ok ? <ErrorBox e={r.e} /> : (
        <div className="card" style={{ padding: 0, overflowX: "auto" }}>
          {r.v.length === 0 ? <Empty /> : (
            <table className="tbl">
              <thead><tr><th>Sotuvchi</th><th>Tushum</th><th>Foyda</th><th>Cheklar</th><th>O&apos;rt. chek</th><th>Sotildi</th></tr></thead>
              <tbody>
                {r.v.map((s) => (
                  <tr key={s.id}><td>{s.name}</td><td>{som(s.net)}</td><td>{som(s.profit)}</td><td>{s.orders}</td><td>{som(s.avgCheque)}</td><td>{dona(s.sold)}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </>
  );
}

// ───────── Kitoblar va kategoriyalar ─────────
async function ProductsBlock({ c }: { c: Ctx }) {
  const r = await attempt(() => Promise.all([B.productSales(c.shopId, c.period.start, c.period.end), B.stock(c.shopId, c.today).catch(() => [])]));
  if (!r.ok) return <><h2 style={{ marginTop: 26 }}>Kitoblar</h2><ErrorBox e={r.e} /></>;
  const [products, stock] = r.v;
  const stockById = new Map(stock.map((s) => [s.id, s]));
  const sold = products.filter((p) => p.net > 0 || p.sold > 0);
  const topQty = [...sold].sort((a, b) => b.net - a.net || b.netSales - a.netSales).slice(0, 20);
  const topRev = [...sold].sort((a, b) => b.netSales - a.netSales).slice(0, 10);
  const topProfit = [...sold].filter((p) => p.profit > 0).sort((a, b) => b.profit - a.profit).slice(0, 10);
  const mostReturned = products.filter((p) => p.returned > 0).sort((a, b) => b.returned - a.returned).slice(0, 10);

  const cat = new Map<string, { sales: number; qty: number }>();
  for (const p of products) {
    const cur = cat.get(p.category) ?? { sales: 0, qty: 0 };
    cur.sales += p.netSales;
    cur.qty += p.net;
    cat.set(p.category, cur);
  }
  const catData = [...cat.entries()].map(([label, v]) => ({ label, value: v.sales, sub: `${Math.round(v.qty)} dona` })).filter((x) => x.value > 0).sort((a, b) => b.value - a.value).slice(0, 15);

  return (
    <>
      <h2 style={{ marginTop: 26 }}>Kategoriyalar</h2>
      <div className="card">{catData.length ? <HList data={catData} /> : <Empty />}</div>

      <h2 style={{ marginTop: 26 }}>Eng ko&apos;p sotilgan kitoblar</h2>
      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        {topQty.length === 0 ? <Empty /> : (
          <table className="tbl">
            <thead><tr><th>#</th><th>Kitob</th><th>Kategoriya</th><th>Sotildi</th><th>Tushum</th><th>Foyda</th><th>Qoldiq</th></tr></thead>
            <tbody>
              {topQty.map((p, i) => {
                const s = stockById.get(p.id);
                const q = s ? s.qty : p.stockEnd;
                return (
                  <tr key={p.id}>
                    <td>{i + 1}</td>
                    <td>{p.name}{p.brand ? <span className="muted small"> · {p.brand}</span> : null}</td>
                    <td className="small">{p.category}</td>
                    <td>{dona(p.net)}</td>
                    <td>{som(p.netSales)}</td>
                    <td>{som(p.profit)}</td>
                    <td><span className={`badge${q <= 0 ? " err" : q <= 2 ? " warn" : " ok"}`}>{q}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="two">
        <div>
          <h2 style={{ marginTop: 26 }}>Eng ko&apos;p tushum bergan</h2>
          <div className="card">{topRev.length ? <HList data={topRev.map((p) => ({ label: p.name, value: p.netSales, sub: dona(p.net) }))} /> : <Empty />}</div>
        </div>
        <div>
          <h2 style={{ marginTop: 26 }}>Eng ko&apos;p foyda bergan</h2>
          <div className="card">{topProfit.length ? <HList data={topProfit.map((p) => ({ label: p.name, value: p.profit, sub: dona(p.net) }))} /> : <Empty text="Foyda ko'rinmayapti: kalit rolida tannarxni ko'rish huquqi yoqilmagan bo'lishi mumkin." />}</div>
        </div>
      </div>

      {mostReturned.length ? (
        <>
          <h2 style={{ marginTop: 26 }}>Ko&apos;p qaytarilgan kitoblar</h2>
          <div className="card" style={{ padding: 0, overflowX: "auto" }}>
            <table className="tbl">
              <thead><tr><th>Kitob</th><th>Qaytdi</th><th>Sotildi</th></tr></thead>
              <tbody>
                {mostReturned.map((p) => (
                  <tr key={p.id}><td>{p.name}</td><td>{dona(p.returned)}</td><td>{dona(p.sold)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </>
  );
}

// ───────── Qoldiq ─────────
async function StockBlock({ c }: { c: Ctx }) {
  const r = await attempt(() => Promise.all([B.stock(c.shopId, c.today), B.productSales(c.shopId, c.period.start, c.period.end).catch(() => [])]));
  if (!r.ok) return <><h2 style={{ marginTop: 26 }}>Qoldiq (bugun)</h2><ErrorBox e={r.e} /></>;
  const [stock, products] = r.v;
  const soldById = new Map(products.map((p) => [p.id, p]));
  const stockById = new Map(stock.map((s) => [s.id, s]));
  const inStock = stock.filter((s) => s.qty > 0);
  const units = inStock.reduce((a, s) => a + s.qty, 0);
  const retailValue = inStock.reduce((a, s) => a + s.qty * s.retail, 0);
  const supplyValue = inStock.reduce((a, s) => a + s.qty * s.supply, 0);
  const runningOut = stock
    .map((s) => {
      const p = soldById.get(s.id);
      const perDay = p ? p.net / c.days : 0;
      return { ...s, soldQty: p?.net ?? 0, cover: perDay > 0 ? s.qty / perDay : Infinity };
    })
    .filter((s) => s.soldQty > 0 && s.qty > 0 && (s.qty <= 2 || s.cover <= 14))
    .sort((a, b) => a.cover - b.cover)
    .slice(0, 25);
  const soldOut = products
    .filter((p) => p.net > 0)
    .filter((p) => { const s = stockById.get(p.id); return s ? s.qty <= 0 : p.stockEnd <= 0; })
    .sort((a, b) => b.net - a.net)
    .slice(0, 20);
  const slow = inStock.filter((s) => !soldById.get(s.id)?.sold).sort((a, b) => b.qty * b.retail - a.qty * a.retail);
  const slowValue = slow.reduce((a, s) => a + s.qty * s.retail, 0);
  const slowShown = c.showAllSlow ? slow : slow.slice(0, 25);
  const plabel = c.period.label.toLowerCase();

  return (
    <>
      <h2 style={{ marginTop: 26 }}>Qoldiq (bugun)</h2>
      <div className="kpis">
        <div className="card"><div className="small muted">Bor kitob turlari</div><div className="kv">{inStock.length}</div></div>
        <div className="card"><div className="small muted">Jami dona</div><div className="kv">{Math.round(units)}</div></div>
        <div className="card"><div className="small muted">Sotuv narxida qiymati</div><div className="kv">{som(retailValue)}</div></div>
        <div className="card"><div className="small muted">Tannarxda qiymati</div><div className="kv">{som(supplyValue)}</div></div>
        <div className="card"><div className="small muted">Tugab qolgan, lekin so&apos;raladi</div><div className="kv" style={{ color: "var(--err)" }}>{soldOut.length}</div></div>
        <div className="card"><div className="small muted">Sotilmayotgan ({plabel})</div><div className="kv" style={{ color: "var(--warn)" }}>{slow.length}</div><div className="small muted">{som(slowValue)}</div></div>
      </div>

      <h2 style={{ marginTop: 26 }}>Tez tugaydiganlar (buyurtma berish kerak)</h2>
      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        {runningOut.length === 0 ? <Empty text="Hozircha tez tugaydigan kitob yo'q." /> : (
          <table className="tbl">
            <thead><tr><th>Kitob</th><th>Qoldiq</th><th>Davrda sotildi</th><th>Yetadi</th></tr></thead>
            <tbody>
              {runningOut.map((s) => (
                <tr key={s.id}>
                  <td>{s.name}</td>
                  <td><span className="badge warn">{s.qty}</span></td>
                  <td>{dona(s.soldQty)}</td>
                  <td>{Number.isFinite(s.cover) ? `~${Math.max(0, Math.round(s.cover))} kun` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {soldOut.length ? (
        <>
          <h2 style={{ marginTop: 26 }}>Tugab qolgan, lekin so&apos;raladigan kitoblar</h2>
          <div className="card" style={{ padding: 0, overflowX: "auto" }}>
            <table className="tbl">
              <thead><tr><th>Kitob</th><th>Davrda sotildi</th><th>Tushum</th></tr></thead>
              <tbody>
                {soldOut.map((p) => (
                  <tr key={p.id}><td>{p.name}</td><td>{dona(p.net)}</td><td>{som(p.netSales)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      <h2 style={{ marginTop: 26 }}>Sotilmayotgan kitoblar ({plabel} bitta ham sotilmagan)</h2>
      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        {slow.length === 0 ? <Empty text="Hammasi sotilyapti yoki qoldiq ma'lumoti yo'q." /> : (
          <table className="tbl">
            <thead><tr><th>Kitob</th><th>Kategoriya</th><th>Qoldiq</th><th>Qiymati</th><th>Oxirgi kirim</th></tr></thead>
            <tbody>
              {slowShown.map((s) => (
                <tr key={s.id}>
                  <td>{s.name}</td>
                  <td className="small">{s.category}</td>
                  <td>{s.qty}</td>
                  <td>{som(s.qty * s.retail)}</td>
                  <td className="small">{s.lastImport ? sana(s.lastImport.slice(0, 10)) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {slow.length > 25 ? (
        <div className="small" style={{ marginTop: 8 }}>
          {c.showAllSlow ? <Link href={c.qs({})}>Faqat 25 tasini ko&apos;rsatish</Link> : <Link href={c.qs({ qoldiq: "hammasi" })}>Hammasini ko&apos;rsatish ({slow.length})</Link>}
        </div>
      ) : null}
    </>
  );
}

function NotConnected() {
  return (
    <Shell active="offline">
      <h1>🏪 Offline do&apos;kon</h1>
      <p className="sub">Billz kassasidagi sotuvlar, cheklar, kitoblar, qoldiq va sotuvchilar bo&apos;yicha batafsil analitika.</p>
      <div className="card stack">
        <b>Billz hali ulanmagan</b>
        <ol className="small" style={{ margin: 0, paddingLeft: 18 }}>
          <li>Billz → <b>Настройки → Компания</b> → <b>Ключи интеграций</b> → <b>Новый ключ</b>.</li>
          <li>Kalitning <b>Роль</b> havolasini oching: hisobotlarni ko&apos;rish huquqlarini, &quot;Возможность просмотра остатка всех магазинов&quot; va &quot;Возможность просмотра цен поставки продуктов&quot;ni yoqing.</li>
          <li>Kalitni nusxalang.</li>
          <li>Vercel → kitobhouse → Settings → Environment Variables: nomi <code>BILLZ_SECRET_TOKEN</code>, qiymati kalit, Sensitive.</li>
          <li>Deployments → oxirgi deploy → Redeploy.</li>
        </ol>
        <div className="small muted">Kalitni hech kimga, jumladan chatga ham yubormang.</div>
      </div>
    </Shell>
  );
}

export default async function OfflinePage({
  searchParams,
}: {
  searchParams: Promise<{ dokon?: string; davr?: string; dan?: string; gacha?: string; qoldiq?: string; xarajat?: string; xok?: string; xx?: string }>;
}) {
  const sp = await searchParams;
  if (!hasBillz()) return <NotConnected />;

  const today = tashkentToday();
  const period = resolvePeriod(sp, today);
  const days = daysBetween(period.start, period.end);
  const prevEnd = addDays(period.start, -1);
  const prevStart = addDays(prevEnd, -(days - 1));
  const detal: Detalization = days <= 62 ? "day" : days <= 190 ? "week" : "month";
  const txnStart = days > MAX_TXN_DAYS ? addDays(period.end, -(MAX_TXN_DAYS - 1)) : period.start;

  const shopsRes = await attempt(() => B.shops());
  const shops = shopsRes.ok ? shopsRes.v : [];
  const shop = shops.find((s) => s.id === sp.dokon) ?? shops.find((s) => /kitob\s*house/i.test(s.name)) ?? shops[0] ?? null;

  const linkQs = (extra: Record<string, string>) => {
    const p = new URLSearchParams();
    if (shop) p.set("dokon", shop.id);
    for (const [k, v] of Object.entries(extra)) p.set(k, v);
    return `/offline?${p.toString()}`;
  };
  const periodQs = (extra: Record<string, string>) =>
    linkQs(period.key === "oraliq" ? { dan: period.start, gacha: period.end, ...extra } : { davr: period.key, ...extra });

  console.log(`[billz] page shops=${shops.length} shop=${shop?.id ?? "-"} period=${period.start}..${period.end}`);

  const c: Ctx | null = shop
    ? { shopId: shop.id, today, period, days, prevStart, prevEnd, detal, txnStart, qs: periodQs, showAllSlow: sp.qoldiq === "hammasi" }
    : null;
  const k = `${shop?.id}-${period.start}-${period.end}`;

  return (
    <Shell active="offline">
      <div className="spread">
        <div>
          <h1>🏪 Offline do&apos;kon</h1>
          <p className="sub">
            Billz kassasi{shop ? `: ${shop.name}` : ""} · {period.label} ({sana(period.start)} – {sana(period.end)}). Ma&apos;lumot har 10 daqiqada yangilanadi.
          </p>
        </div>
        {shops.length > 0 && shop ? (
          <Suspense fallback={null}>
            <ShopSelect shops={shops} current={shop.id} />
          </Suspense>
        ) : null}
      </div>

      <div className="row small" style={{ marginBottom: 10 }}>
        Davr:
        {PERIODS.map(([key, l]) => (
          <Link key={key} href={linkQs({ davr: key })} className={`badge${period.key === key ? " ok" : ""}`}>{l}</Link>
        ))}
      </div>
      <form method="get" action="/offline" className="row small" style={{ marginBottom: 18 }}>
        {shop ? <input type="hidden" name="dokon" value={shop.id} /> : null}
        <span>Oraliq:</span>
        <input type="date" name="dan" defaultValue={period.key === "oraliq" ? period.start : ""} style={{ width: "auto" }} />
        <span>–</span>
        <input type="date" name="gacha" defaultValue={period.key === "oraliq" ? period.end : ""} style={{ width: "auto" }} />
        <button className="ghost" style={{ padding: "6px 12px" }}>Ko&apos;rsatish</button>
      </form>

      {!shopsRes.ok ? <ErrorBox e={shopsRes.e} /> : null}
      {shopsRes.ok && !shop ? <div className="notice small">⚠️ Kalitga bog&apos;langan do&apos;kon topilmadi.</div> : null}

      {c ? (
        <div key={k}>
          <Suspense fallback={<Loading title="Bugungi savdo" h={220} />}><TodayBlock shopId={c.shopId} shopName={shop?.name ?? ""} today={today} /></Suspense>
          <h2 style={{ marginTop: 8 }}>{period.label}</h2>
          <Suspense fallback={<Loading h={190} />}><KpiBlock c={c} /></Suspense>
          {hasDb() ? (
            <Suspense fallback={<Loading title="Xarajatlar va sof foyda" h={260} />}>
              <ExpenseBlock c={c} shopName={shop?.name ?? ""} ok={sp.xok} err={sp.xx} back={periodQs(sp.xarajat === "hammasi" ? { xarajat: "hammasi" } : {})} showAll={sp.xarajat === "hammasi"} />
            </Suspense>
          ) : null}
          <Suspense fallback={<Loading title="Sof tushum dinamikasi" h={200} />}><TrendBlock c={c} /></Suspense>
          <Suspense fallback={<Loading title="Soatlar, to'lov turlari va kassirlar" h={260} />}><TxnBlock c={c} /></Suspense>
          <Suspense fallback={<Loading title="Oylar bo'yicha (12 oy)" h={200} />}><MonthsBlock c={c} /></Suspense>
          <Suspense fallback={<Loading title="Kitoblar va kategoriyalar" h={300} />}><ProductsBlock c={c} /></Suspense>
          <Suspense fallback={<Loading title="Qoldiq" h={260} />}><StockBlock c={c} /></Suspense>
          <Suspense fallback={<Loading title="Sotuvchilar" h={120} />}><SellersBlock c={c} /></Suspense>
        </div>
      ) : null}
    </Shell>
  );
}
