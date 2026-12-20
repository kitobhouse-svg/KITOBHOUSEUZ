import Link from "next/link";
import Shell from "@/components/Shell";
import MoliyaTabs from "@/components/fin/MoliyaTabs";
import QuickEntry from "@/components/fin/QuickEntry";
import { addDays, getFinance, monthLabel, todayTashkent, type FinanceEntry } from "@/lib/personal";
import { accCurrencyMap, entryUzs, fmt, getAccounts, getCategories, getUsdRate, money, monthStart, toUzs, type Account, type Category } from "@/lib/finance";
import Ico from "@/components/Ico";
import { BarChart, C, Donut, Spark } from "@/components/charts";

export const dynamic = "force-dynamic";

type SP = { ok?: string; xato?: string; grafik?: string };
const WD = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"];

/** Haftaning dushanbasi (YYYY-MM-DD). */
function weekStart(d: string) {
  const wd = (new Date(d + "T00:00:00Z").getUTCDay() + 6) % 7;
  return addDays(d, -wd);
}

export default async function MoliyaPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const weekly = sp.grafik === "hafta";
  const today = todayTashkent();
  const mStart = monthStart(today);
  const thisWeek = weekStart(today);
  const wStart = addDays(thisWeek, -7 * 11);
  const dStart = addDays(today, -29);
  const from = [mStart, wStart, dStart].sort()[0];

  let accounts: Account[] = [];
  let cats: Category[] = [];
  let entries: FinanceEntry[] = [];
  let rate: number | null = null;
  let err: string | null = null;
  try {
    const r = await Promise.all([getAccounts(), getCategories(), getFinance(from, today), getUsdRate()]);
    [accounts, cats, entries] = [r[0], r[1], r[2]];
    rate = r[3].rate;
  } catch (e) {
    err = (e as Error).message;
  }
  const accCur = accCurrencyMap(accounts);
  const accById = new Map(accounts.map((a) => [a.id, a]));
  const uzs = (e: FinanceEntry) => entryUzs(e, accCur, rate);
  const sum = (list: FinanceEntry[], type: "kirim" | "chiqim") => list.filter((e) => e.type === type).reduce((s, e) => s + uzs(e), 0);

  // Shu oy, bugungacha (Toshkent vaqti bilan har kuni 00:00 da yangilanadi)
  const month = entries.filter((e) => e.entry_date >= mStart && e.entry_date <= today);
  const mIn = sum(month, "kirim");
  const mOut = sum(month, "chiqim");

  // Umumiy pul va bugungi xarajat
  const total = accounts.reduce((s, a) => s + toUzs(a.balance, a.currency, rate), 0);
  const todayList = entries.filter((e) => e.entry_date === today && e.type === "chiqim");
  const todayOut = sum(todayList, "chiqim");

  // Grafik: kunlik (30 kun) yoki haftalik (12 hafta) chiqim
  const out = entries.filter((e) => e.type === "chiqim");
  const dm = (d: string) => `${d.slice(8)}.${d.slice(5, 7)}`;
  const bars = weekly
    ? Array.from({ length: 12 }, (_, i) => {
        const s = addDays(wStart, i * 7);
        const e = addDays(s, 6);
        const v = out.filter((x) => x.entry_date >= s && x.entry_date <= e).reduce((t, x) => t + uzs(x), 0);
        return { key: s, v, lbl: dm(s), tip: `${dm(s)} – ${dm(e)}`, now: s === thisWeek };
      })
    : Array.from({ length: 30 }, (_, i) => {
        const d = addDays(dStart, i);
        const v = out.filter((x) => x.entry_date === d).reduce((t, x) => t + uzs(x), 0);
        const wd = WD[(new Date(d + "T00:00:00Z").getUTCDay() + 6) % 7];
        return { key: d, v, lbl: String(Number(d.slice(8))), tip: `${dm(d)}, ${wd}`, now: d === today };
      });
  const top = Math.max(0, ...bars.map((b) => b.v));
  const avg = bars.reduce((s, b) => s + b.v, 0) / bars.length;
  // Shu oy xarajatlari toifalar bo'yicha (donut) va oy ichidagi kunlik yig'indi (sparkline)
  const byCat = new Map<string, number>();
  for (const e of month) if (e.type === "chiqim") byCat.set(e.category || "Boshqa", (byCat.get(e.category || "Boshqa") ?? 0) + uzs(e));
  const catParts = [...byCat.entries()].map(([label, value]) => ({ label, value }));
  const mDays = Array.from({ length: Number(today.slice(8)) }, (_, i) => addDays(mStart, i));
  const cumIn: number[] = [];
  const cumOut: number[] = [];
  mDays.reduce((acc, d) => {
    const i = acc[0] + sum(month.filter((e) => e.entry_date === d), "kirim");
    const o = acc[1] + sum(month.filter((e) => e.entry_date === d), "chiqim");
    cumIn.push(i);
    cumOut.push(o);
    return [i, o];
  }, [0, 0]);
  const hasUsdNoRate = accounts.some((a) => a.currency === "USD") && !rate;
  const mName = monthLabel(today.slice(0, 7));

  return (
    <Shell active="moliya">
      <h1 className="ptitle"><Ico e="💰" size={44} /> Moliya</h1>
      <p className="sub">Kirim va chiqimni yozing. Oy holati va xarajatlar pastda.</p>
      <MoliyaTabs active="umumiy" ok={sp.ok} xato={sp.xato} />
      {err ? <div className="notice small" style={{ marginBottom: 14 }}>⚠️ {err}</div> : null}

      {/* 1. Kirim va chiqim shakllari */}
      <div className="two qforms">
        <QuickEntry type="kirim" accounts={accounts} cats={cats} back="/moliya" />
        <QuickEntry type="chiqim" accounts={accounts} cats={cats} back="/moliya" />
      </div>

      {/* 2. Shu oy, bugungacha */}
      <div className="kpis" style={{ marginTop: 14 }}>
        <div className="card kin">
          <div className="small">{mName} kirimi</div>
          <div className="kv">{fmt(mIn)} so&apos;m</div>
          <div className="small muted">1–{Number(today.slice(8))}-sana</div>
          <Spark values={cumIn} color={C.green} />
        </div>
        <div className="card kout">
          <div className="small">{mName} chiqimi</div>
          <div className="kv">{fmt(mOut)} so&apos;m</div>
          <div className="small muted">
            farq: {mIn - mOut >= 0 ? "+" : "−"}
            {fmt(Math.abs(mIn - mOut))} so&apos;m
          </div>
          <Spark values={cumOut} color={C.red} />
        </div>
      </div>

      {/* 3. Umumiy pul va bugungi xarajat */}
      <div className="two" style={{ marginTop: 14 }}>
        <div className="card">
          <div className="muted small">Hozir hisoblarda jami</div>
          <div className="kv">{fmt(total)} so&apos;m</div>
          {accounts.map((a) => (
            <div key={a.id} className="spread lrow small">
              <span>{a.icon} {a.name}</span>
              <span>{money(a.balance, a.currency)}</span>
            </div>
          ))}
          {hasUsdNoRate ? <p className="small muted" style={{ marginBottom: 0 }}>Dollar kursi olinmadi, $ hisob jamiga qo&apos;shilmadi.</p> : null}
          <p className="small muted" style={{ marginBottom: 0 }}>
            Boshlang&apos;ich qoldiq <Link href="/moliya/hisoblar"><u>Hisoblar</u></Link>da kiritiladi.
          </p>
        </div>
        <div className="card mt0">
          <div className="muted small">Bugungi xarajat</div>
          <div className="kv" style={{ color: "var(--err)" }}>{fmt(todayOut)} so&apos;m</div>
          {todayList.length === 0 ? <p className="small muted" style={{ marginBottom: 0 }}>Bugun hali xarajat yozilmagan.</p> : null}
          {todayList.map((e) => {
            const a = e.account_id ? accById.get(e.account_id) : undefined;
            return (
              <div key={e.id} className="spread lrow small">
                <span>
                  {e.category}
                  {e.note ? <span className="muted"> · {e.note}</span> : null}
                </span>
                <span>{money(e.amount, a?.currency)}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Grafiklar */}
      <div className="chart-grid">
        <div className="card chart-card">
          <div className="spread" style={{ alignItems: "center", marginBottom: 10 }}>
            <h2 style={{ margin: 0 }}>Xarajatlar grafigi</h2>
            <nav className="seg links">
              <Link href="/moliya" className={weekly ? "" : "on"} scroll={false}>Kunlik</Link>
              <Link href="/moliya?grafik=hafta" className={weekly ? "on" : ""} scroll={false}>Haftalik</Link>
            </nav>
          </div>
          <BarChart labels={bars.map((b) => b.lbl)} series={[{ name: "Chiqim", color: C.red, values: bars.map((b) => b.v) }]} highlight={bars.findIndex((b) => b.now)} />
          <p className="small muted" style={{ marginBottom: 0 }}>
            {weekly ? "Oxirgi 12 hafta" : "Oxirgi 30 kun"} · o&apos;rtacha {weekly ? "haftasiga" : "kuniga"} {fmt(avg)} so&apos;m · eng ko&apos;pi {fmt(top)} so&apos;m
          </p>
        </div>
        <div className="card chart-card mt0">
          <h2>{mName}: nimaga ketdi</h2>
          <Donut parts={catParts} sub="jami chiqim" />
        </div>
      </div>
    </Shell>
  );
}
