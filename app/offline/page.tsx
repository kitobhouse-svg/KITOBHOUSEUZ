import Link from "next/link";
import { Suspense } from "react";
import Shell from "@/components/Shell";
import ShopSelect from "@/components/ShopSelect";
import {
  BillzError,
  addDays,
  daysBetween,
  getGeneral,
  getProductSales,
  getSellers,
  getShops,
  getStock,
  getTransactions,
  hasBillz,
  localParts,
  monthEnd,
  monthStart,
  sumGeneral,
  tashkentToday,
  type Detalization,
  type GeneralRow,
  type ProductSale,
  type SellerRow,
  type Shop,
  type StockRow,
  type Txn,
} from "@/lib/billz";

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

async function safe<T>(fn: () => Promise<T>, fallback: T, errors: string[]): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    errors.push(errMessage(e));
    return fallback;
  }
}

export default async function OfflinePage({
  searchParams,
}: {
  searchParams: Promise<{ dokon?: string; davr?: string; dan?: string; gacha?: string; qoldiq?: string }>;
}) {
  const sp = await searchParams;

  if (!hasBillz()) {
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

  const today = tashkentToday();
  const period = resolvePeriod(sp, today);
  const days = daysBetween(period.start, period.end);
  const prevEnd = addDays(period.start, -1);
  const prevStart = addDays(prevEnd, -(days - 1));
  const detal: Detalization = days <= 62 ? "day" : days <= 190 ? "week" : "month";
  const txnStart = days > MAX_TXN_DAYS ? addDays(period.end, -(MAX_TXN_DAYS - 1)) : period.start;

  const errors: string[] = [];
  const shops: Shop[] = await safe(getShops, [], errors);
  if (!errors.length && shops.length === 0) errors.push("Do'konlar: kalitga bog'langan do'kon topilmadi.");
  const shop = shops.find((s) => s.id === sp.dokon) ?? shops[0] ?? null;

  let series: GeneralRow[] = [];
  let prev: GeneralRow[] = [];
  let months: GeneralRow[] = [];
  let txns: Txn[] = [];
  let products: ProductSale[] = [];
  let sellers: SellerRow[] = [];
  let stock: StockRow[] = [];

  if (shop) {
    const id = shop.id;
    [series, prev, months, txns, products, sellers, stock] = await Promise.all([
      safe(() => getGeneral(id, period.start, period.end, detal), [] as GeneralRow[], errors),
      safe(() => getGeneral(id, prevStart, prevEnd, "year"), [] as GeneralRow[], errors),
      safe(() => getGeneral(id, monthStart(today, 11), today, "month"), [] as GeneralRow[], errors),
      safe(() => getTransactions(id, txnStart, period.end), [] as Txn[], errors),
      safe(async () => (await getProductSales(id, period.start, period.end)).products, [] as ProductSale[], errors),
      safe(() => getSellers(id, period.start, period.end), [] as SellerRow[], errors),
      safe(() => getStock(id, today), [] as StockRow[], errors),
    ]);
  }
  const uniqErrors = [...new Set(errors)];

  // Tekshirish uchun qisqa jurnal (kalit yoki shaxsiy ma'lumot yozilmaydi)
  console.log(
    `[billz] shops=${shops.length} shop=${shop?.id ?? "-"} period=${period.start}..${period.end} series=${series.length} prev=${prev.length} months=${months.length} txns=${txns.length} products=${products.length} sellers=${sellers.length} stock=${stock.length} dateSample=${JSON.stringify(txns[0]?.date ?? series[0]?.date ?? "")} errors=${JSON.stringify(uniqErrors)}`,
  );

  // ── Asosiy ko'rsatkichlar
  const T = sumGeneral(series);
  const P = sumGeneral(prev);

  // ── Kunlik / haftalik grafik
  const chart = series.map((r) => ({ label: detal === "month" ? sana(r.date).split(" ")[1] ?? r.date : sana(r.date), value: r.net, sub: `${r.orders} chek` }));

  // ── Oylik jadval
  const monthRows = [...months].reverse();

  // ── Hafta kunlari (kunlik qatorlardan)
  const byWeekday = Array.from({ length: 7 }, () => ({ sum: 0, n: 0, orders: 0 }));
  if (detal === "day") {
    for (const r of series) {
      const p = localParts(r.date);
      if (p.weekday === null) continue;
      byWeekday[p.weekday].sum += r.net;
      byWeekday[p.weekday].orders += r.orders;
      byWeekday[p.weekday].n += 1;
    }
  } else {
    for (const t of txns) {
      if (t.weekday === null || t.type === "RETURN") continue;
      byWeekday[t.weekday].sum += t.total;
      byWeekday[t.weekday].orders += 1;
    }
  }
  const weekdayData = byWeekday.map((w, i) => ({
    label: HAFTA[i],
    value: detal === "day" ? (w.n ? w.sum / w.n : 0) : w.sum,
    sub: detal === "day" ? `o'rtacha ${w.n ? Math.round(w.orders / w.n) : 0} chek` : `${w.orders} chek`,
  }));

  // ── Soatlar bo'yicha (cheklardan)
  const sales = txns.filter((t) => t.type !== "RETURN");
  const returns = txns.filter((t) => t.type === "RETURN");
  const hasHours = sales.some((t) => t.hour !== null);
  const byHour = Array.from({ length: 24 }, () => ({ sum: 0, n: 0 }));
  for (const t of sales) if (t.hour !== null) { byHour[t.hour].sum += t.total; byHour[t.hour].n += 1; }
  const firstH = byHour.findIndex((h) => h.n > 0);
  const lastH = 23 - [...byHour].reverse().findIndex((h) => h.n > 0);
  const hourData = firstH >= 0 ? byHour.slice(firstH, lastH + 1).map((h, i) => ({ label: String(firstH + i).padStart(2, "0"), value: h.sum, sub: `${h.n} chek` })) : [];
  const busiest = hourData.length ? hourData.reduce((a, b) => (b.value > a.value ? b : a)) : null;

  // ── To'lov turlari
  const pay = new Map<string, { sum: number; n: number }>();
  for (const t of sales) for (const p of t.payments) {
    const cur = pay.get(p.name) ?? { sum: 0, n: 0 };
    cur.sum += p.sum;
    cur.n += 1;
    pay.set(p.name, cur);
  }
  const payData = [...pay.entries()].map(([label, v]) => ({ label, value: v.sum, sub: `${v.n} ta` })).sort((a, b) => b.value - a.value);

  // ── Kassirlar (cheklardan)
  const cash = new Map<string, { sum: number; n: number; ret: number }>();
  for (const t of txns) {
    const k = t.cashier || "Noma'lum";
    const cur = cash.get(k) ?? { sum: 0, n: 0, ret: 0 };
    if (t.type === "RETURN") cur.ret += Math.abs(t.total);
    else { cur.sum += t.total; cur.n += 1; }
    cash.set(k, cur);
  }
  const cashiers = [...cash.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.sum - a.sum);

  // ── Chek hajmi taqsimoti
  const buckets: [string, number, number][] = [
    ["50 mingacha", 0, 50_000],
    ["50–100 ming", 50_000, 100_000],
    ["100–200 ming", 100_000, 200_000],
    ["200–500 ming", 200_000, 500_000],
    ["500 mingdan ko'p", 500_000, Infinity],
  ];
  const chequeData = buckets.map(([label, a, b]) => {
    const n = sales.filter((t) => t.total >= a && t.total < b).length;
    return { label, value: n };
  });

  // ── Kitoblar
  const sold = products.filter((p) => p.net > 0 || p.sold > 0);
  const topQty = [...sold].sort((a, b) => b.net - a.net || b.netSales - a.netSales).slice(0, 20);
  const topRev = [...sold].sort((a, b) => b.netSales - a.netSales).slice(0, 10);
  const topProfit = [...sold].sort((a, b) => b.profit - a.profit).slice(0, 10);
  const mostReturned = products.filter((p) => p.returned > 0).sort((a, b) => b.returned - a.returned).slice(0, 10);

  // ── Kategoriyalar
  const cat = new Map<string, { sales: number; qty: number; profit: number }>();
  for (const p of products) {
    const cur = cat.get(p.category) ?? { sales: 0, qty: 0, profit: 0 };
    cur.sales += p.netSales;
    cur.qty += p.net;
    cur.profit += p.profit;
    cat.set(p.category, cur);
  }
  const catData = [...cat.entries()].map(([label, v]) => ({ label, value: v.sales, sub: `${Math.round(v.qty)} dona` })).filter((c) => c.value > 0).sort((a, b) => b.value - a.value).slice(0, 15);

  // ── Qoldiq
  const soldById = new Map(products.map((p) => [p.id, p]));
  const inStock = stock.filter((s) => s.qty > 0);
  const units = inStock.reduce((a, s) => a + s.qty, 0);
  const retailValue = inStock.reduce((a, s) => a + s.qty * s.retail, 0);
  const supplyValue = inStock.reduce((a, s) => a + s.qty * s.supply, 0);
  const outOfStock = stock.filter((s) => s.qty <= 0).length;
  // Tez tugaydiganlar: shu davrda sotilgan va qoldig'i kam
  const runningOut = stock
    .map((s) => {
      const p = soldById.get(s.id);
      const perDay = p ? p.net / days : 0;
      return { ...s, soldQty: p?.net ?? 0, cover: perDay > 0 ? s.qty / perDay : Infinity };
    })
    .filter((s) => s.soldQty > 0 && (s.qty <= 2 || s.cover <= 14))
    .sort((a, b) => a.cover - b.cover)
    .slice(0, 25);
  // Tugab qolgan, lekin talab bor
  const soldOut = products
    .filter((p) => p.net > 0)
    .filter((p) => {
      const s = stock.find((x) => x.id === p.id);
      return s ? s.qty <= 0 : false;
    })
    .sort((a, b) => b.net - a.net)
    .slice(0, 20);
  // Sotilmayotganlar: qoldig'i bor, davrda bitta ham sotilmagan
  const slow = inStock
    .filter((s) => !(soldById.get(s.id)?.sold))
    .sort((a, b) => b.qty * b.retail - a.qty * a.retail);
  const slowValue = slow.reduce((a, s) => a + s.qty * s.retail, 0);
  const slowShown = sp.qoldiq === "hammasi" ? slow : slow.slice(0, 25);

  const baseQs = (extra: Record<string, string>) => {
    const p = new URLSearchParams();
    if (shop) p.set("dokon", shop.id);
    for (const [k, v] of Object.entries(extra)) p.set(k, v);
    return `/offline?${p.toString()}`;
  };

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
        {PERIODS.map(([k, l]) => (
          <Link key={k} href={baseQs({ davr: k })} className={`badge${period.key === k ? " ok" : ""}`}>{l}</Link>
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

      {uniqErrors.map((e) => (
        <div key={e} className="notice small" style={{ marginBottom: 12 }}>⚠️ {e}</div>
      ))}

      {/* ── Asosiy ko'rsatkichlar ── */}
      <div className="kpis">
        <div className="card"><div className="small muted">Sof tushum</div><div className="kv">{som(T.net)}</div><Change now={T.net} prev={P.net} /></div>
        <div className="card"><div className="small muted">Yalpi foyda</div><div className="kv">{som(T.profit)}</div><div className="small muted">marja {pct(T.margin)} <Change now={T.profit} prev={P.profit} /></div></div>
        <div className="card"><div className="small muted">Cheklar soni</div><div className="kv">{T.orders}</div><Change now={T.orders} prev={P.orders} /></div>
        <div className="card"><div className="small muted">O&apos;rtacha chek</div><div className="kv">{som(T.avgCheque)}</div><Change now={T.avgCheque} prev={P.avgCheque} /></div>
        <div className="card"><div className="small muted">Sotilgan kitob</div><div className="kv">{dona(T.sold)}</div><Change now={T.sold} prev={P.sold} /></div>
        <div className="card"><div className="small muted">Yalpi sotuv</div><div className="kv">{som(T.gross)}</div><div className="small muted">chegirma {som(T.discount)}</div></div>
        <div className="card"><div className="small muted">Qaytarishlar</div><div className="kv" style={{ color: T.returns ? "var(--err)" : undefined }}>{T.returns} ta</div><div className="small muted">{dona(T.returnedQty)} · {som(T.returnedSum)}</div></div>
        <div className="card"><div className="small muted">Kunlik o&apos;rtacha</div><div className="kv">{som(T.net / days)}</div><div className="small muted">{Math.round((T.orders / days) * 10) / 10} chek/kun</div></div>
      </div>
      {P.net ? <div className="small muted" style={{ marginTop: 6 }}>▲▼ — oldingi shuncha kunlik davr bilan solishtirish ({sana(prevStart)} – {sana(prevEnd)}: {som(P.net)}).</div> : null}

      {/* ── Dinamika ── */}
      <h2 style={{ marginTop: 26 }}>Sof tushum {detal === "day" ? "kunlar" : detal === "week" ? "haftalar" : "oylar"} bo&apos;yicha</h2>
      <div className="card">{chart.length ? <Bars data={chart} /> : <Empty />}</div>

      <div className="two">
        <div>
          <h2 style={{ marginTop: 26 }}>Hafta kunlari {detal === "day" ? "(o'rtacha kunlik tushum)" : "(tushum)"}</h2>
          <div className="card"><Bars data={weekdayData} height={140} /></div>
        </div>
        <div>
          <h2 style={{ marginTop: 26 }}>Soatlar bo&apos;yicha</h2>
          <div className="card">
            {hasHours && hourData.length ? (
              <>
                <Bars data={hourData} height={140} />
                {busiest ? <div className="small muted" style={{ marginTop: 6 }}>Eng gavjum soat: {busiest.label}:00 ({busiest.sub})</div> : null}
              </>
            ) : <Empty text="Cheklarda vaqt ma'lumoti topilmadi." />}
          </div>
        </div>
      </div>
      {days > MAX_TXN_DAYS ? <div className="small muted" style={{ marginTop: 6 }}>Soatlar, to&apos;lov turlari va kassirlar oxirgi {MAX_TXN_DAYS} kun cheklari bo&apos;yicha hisoblandi.</div> : null}

      {/* ── Oylik ── */}
      <h2 style={{ marginTop: 26 }}>Oylar bo&apos;yicha (12 oy)</h2>
      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        {monthRows.length === 0 ? <Empty /> : (
          <table className="tbl">
            <thead><tr><th>Oy</th><th>Sof tushum</th><th>Foyda</th><th>Cheklar</th><th>O&apos;rt. chek</th><th>Sotildi</th><th>Qaytarish</th></tr></thead>
            <tbody>
              {monthRows.map((m) => (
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

      {/* ── To'lov va cheklar ── */}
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

      {/* ── Kategoriyalar ── */}
      <h2 style={{ marginTop: 26 }}>Kategoriyalar</h2>
      <div className="card">{catData.length ? <HList data={catData} /> : <Empty />}</div>

      {/* ── Kitoblar ── */}
      <h2 style={{ marginTop: 26 }}>Eng ko&apos;p sotilgan kitoblar</h2>
      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        {topQty.length === 0 ? <Empty /> : (
          <table className="tbl">
            <thead><tr><th>#</th><th>Kitob</th><th>Kategoriya</th><th>Sotildi</th><th>Tushum</th><th>Foyda</th><th>Qoldiq</th></tr></thead>
            <tbody>
              {topQty.map((p, i) => {
                const s = stock.find((x) => x.id === p.id);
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

      {/* ── Qoldiq ── */}
      <h2 style={{ marginTop: 26 }}>Qoldiq (bugun)</h2>
      <div className="kpis">
        <div className="card"><div className="small muted">Bor kitob turlari</div><div className="kv">{inStock.length}</div></div>
        <div className="card"><div className="small muted">Jami dona</div><div className="kv">{Math.round(units)}</div></div>
        <div className="card"><div className="small muted">Sotuv narxida qiymati</div><div className="kv">{som(retailValue)}</div></div>
        <div className="card"><div className="small muted">Tannarxda qiymati</div><div className="kv">{som(supplyValue)}</div></div>
        <div className="card"><div className="small muted">Tugagan</div><div className="kv" style={{ color: "var(--err)" }}>{outOfStock}</div></div>
        <div className="card"><div className="small muted">Sotilmayotgan ({period.label.toLowerCase()})</div><div className="kv" style={{ color: "var(--warn)" }}>{slow.length}</div><div className="small muted">{som(slowValue)}</div></div>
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
                  <td><span className={`badge${s.qty <= 0 ? " err" : " warn"}`}>{s.qty}</span></td>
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

      <h2 style={{ marginTop: 26 }}>Sotilmayotgan kitoblar ({period.label.toLowerCase()} bitta ham sotilmagan)</h2>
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
          {sp.qoldiq === "hammasi" ? <Link href={baseQs({ davr: period.key })}>Faqat 25 tasini ko&apos;rsatish</Link> : <Link href={baseQs({ davr: period.key, qoldiq: "hammasi" })}>Hammasini ko&apos;rsatish ({slow.length})</Link>}
        </div>
      ) : null}

      {/* ── Xodimlar ── */}
      <div className="two">
        <div>
          <h2 style={{ marginTop: 26 }}>Sotuvchilar</h2>
          <div className="card" style={{ padding: 0, overflowX: "auto" }}>
            {sellers.length === 0 ? <Empty /> : (
              <table className="tbl">
                <thead><tr><th>Sotuvchi</th><th>Tushum</th><th>Cheklar</th><th>O&apos;rt. chek</th></tr></thead>
                <tbody>
                  {sellers.map((s) => (
                    <tr key={s.id}><td>{s.name}</td><td>{som(s.net)}</td><td>{s.orders}</td><td>{som(s.avgCheque)}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
        <div>
          <h2 style={{ marginTop: 26 }}>Kassirlar</h2>
          <div className="card" style={{ padding: 0, overflowX: "auto" }}>
            {cashiers.length === 0 ? <Empty /> : (
              <table className="tbl">
                <thead><tr><th>Kassir</th><th>Sotuv</th><th>Cheklar</th><th>Qaytarish</th></tr></thead>
                <tbody>
                  {cashiers.map((c) => (
                    <tr key={c.name}><td>{c.name}</td><td>{som(c.sum)}</td><td>{c.n}</td><td>{c.ret ? som(c.ret) : "—"}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* ── Qaytarishlar ── */}
      <h2 style={{ marginTop: 26 }}>Qaytarishlar</h2>
      <div className="two" style={{ marginTop: 0 }}>
        <div className="card" style={{ padding: 0, overflowX: "auto" }}>
          {returns.length === 0 ? <Empty text="Bu davrda qaytarish bo'lmagan." /> : (
            <table className="tbl">
              <thead><tr><th>Sana</th><th>Summa</th><th>Kassir</th></tr></thead>
              <tbody>
                {returns.slice(0, 20).map((t) => (
                  <tr key={t.id}><td className="small">{t.date.slice(0, 16)}</td><td>{som(Math.abs(t.total))}</td><td className="small">{t.cashier || "—"}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="card" style={{ padding: 0, overflowX: "auto" }}>
          {mostReturned.length === 0 ? <Empty text="Qaytarilgan kitob yo'q." /> : (
            <table className="tbl">
              <thead><tr><th>Ko&apos;p qaytarilgan kitob</th><th>Qaytdi</th></tr></thead>
              <tbody>
                {mostReturned.map((p) => (
                  <tr key={p.id}><td>{p.name}</td><td>{dona(p.returned)}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </Shell>
  );
}
