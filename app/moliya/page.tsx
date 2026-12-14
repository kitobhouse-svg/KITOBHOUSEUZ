import Link from "next/link";
import Shell from "@/components/Shell";
import MoliyaTabs from "@/components/fin/MoliyaTabs";
import EntryForm from "@/components/fin/EntryForm";
import Progress from "@/components/fin/Progress";
import { getFinance, humanDate, monthLabel, todayTashkent, addDays, type FinanceEntry } from "@/lib/personal";
import {
  accCurrencyMap,
  addMonths,
  daysBetween,
  entryUzs,
  fmt,
  getAccounts,
  getBudgets,
  getCategories,
  getDebts,
  getGoals,
  getRecurring,
  getUsdRate,
  makeGroupOf,
  makeNeedOf,
  money,
  monthEnd,
  monthStart,
  toUzs,
  totals,
  type Account,
  type Budget,
  type Category,
  type Debt,
  type Goal,
  type Recurring,
} from "@/lib/finance";
import { markRecurring } from "@/app/moliya/actions";

export const dynamic = "force-dynamic";

type SP = { ok?: string; xato?: string };

export default async function MoliyaDashboard({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const today = todayTashkent();
  const mStart = monthStart(today);
  const histFrom = addMonths(mStart, -3);
  const from = histFrom < addDays(today, -30) ? histFrom : addDays(today, -30);

  let accounts: Account[] = [];
  let cats: Category[] = [];
  let entries: FinanceEntry[] = [];
  let budgets: Budget[] = [];
  let recurring: Recurring[] = [];
  let debts: Debt[] = [];
  let goals: Goal[] = [];
  let rate: number | null = null;
  let err: string | null = null;
  try {
    const r = await Promise.all([
      getAccounts(),
      getCategories(true),
      getFinance(from, today),
      getBudgets(mStart),
      getRecurring(false),
      getDebts(),
      getGoals(),
      getUsdRate(),
    ]);
    [accounts, cats, entries, budgets, recurring, debts, goals] = [r[0], r[1], r[2], r[3], r[4], r[5], r[6]];
    rate = r[7].rate;
  } catch (e) {
    err = (e as Error).message;
  }

  const accCur = accCurrencyMap(accounts);
  const needOf = makeNeedOf(cats);
  const groupOf = makeGroupOf(cats);
  const personal = (e: FinanceEntry) => !(e.type === "chiqim" && needOf(e.category) === "biznes");
  const accById = new Map(accounts.map((a) => [a.id, a]));

  // Hisoblar va sof boylik
  const hasUsd = accounts.some((a) => a.currency === "USD");
  const liquid = accounts.reduce((s, a) => s + toUzs(a.balance, a.currency, rate), 0);
  const openDebts = debts.filter((d) => !d.closed_at && d.remaining > 0);
  const receivable = openDebts.filter((d) => d.kind === "berdim").reduce((s, d) => s + toUzs(d.remaining, d.currency, rate), 0);
  const payable = openDebts.filter((d) => d.kind === "oldim").reduce((s, d) => s + toUzs(d.remaining, d.currency, rate), 0);
  const netWorth = liquid + receivable - payable;

  // Shu oy
  const monthEntries = entries.filter((e) => e.entry_date >= mStart);
  const m = totals(monthEntries, accCur, rate, personal);
  const biz = totals(monthEntries, accCur, rate, (e) => !personal(e));
  const savingRate = m.income > 0 ? Math.round((m.balance / m.income) * 100) : null;
  const dom = Number(today.slice(8));
  const dim = Number(monthEnd(today).slice(8));
  const projected = dom > 0 ? (m.expense / dom) * dim : m.expense;

  // Oxirgi 3 to'liq oy o'rtacha shaxsiy xarajati → xavfsizlik yostig'i
  const hist = entries.filter((e) => e.entry_date >= histFrom && e.entry_date < mStart);
  const histMonths = new Set(hist.map((e) => e.entry_date.slice(0, 7))).size;
  const avgExpense = histMonths ? totals(hist, accCur, rate, personal).expense / histMonths : projected || 0;
  const cushion = avgExpense > 0 ? liquid / avgExpense : null;

  // Byudjet
  const spentFor = (name: string) =>
    monthEntries
      .filter((e) => e.type === "chiqim" && (e.category === name || groupOf("chiqim", e.category) === name))
      .reduce((s, e) => s + entryUzs(e, accCur, rate), 0);
  const budgetRows = budgets
    .map((b) => ({ ...b, spent: spentFor(b.category) }))
    .map((b) => ({ ...b, pct: b.amount > 0 ? b.spent / b.amount : b.spent > 0 ? 2 : 0 }));
  const budgetTotal = budgetRows.reduce((s, b) => s + b.amount, 0);
  const alerts = budgetRows.filter((b) => b.pct >= 0.8).sort((a, b) => b.pct - a.pct);

  // Yaqin to'lovlar va qarz muddatlari
  const dueSoon = recurring.filter((r) => r.next_date <= addDays(today, 7));
  const debtsSoon = openDebts.filter((d) => d.due_date && d.due_date <= addDays(today, 14));
  const activeGoals = goals.filter((g) => g.status === "faol").slice(0, 3);
  const recent = entries.slice(0, 8);
  const staleCheck = accounts.filter((a) => !a.last_checked_on || daysBetween(a.last_checked_on, today) > 7);

  return (
    <Shell active="moliya">
      <h1>💰 Shaxsiy moliya</h1>
      <p className="sub">Pulingiz qayerda, qayerga ketyapti va maqsadlaringizga qancha qoldi.</p>
      <MoliyaTabs active="umumiy" ok={sp.ok} xato={sp.xato} />
      {err ? <div className="notice small" style={{ marginBottom: 14 }}>⚠️ {err}</div> : null}

      <EntryForm accounts={accounts} cats={cats.filter((c) => !c.is_archived)} back="/moliya" />

      <div className="kpis">
        <div className="card">
          <div className="muted small">Sof boylik</div>
          <div className="kv">{fmt(netWorth)}</div>
          <div className="small muted">
            hisoblarda {fmt(liquid)}
            {receivable ? ` + sizga qarz ${fmt(receivable)}` : ""}
            {payable ? ` − qarzingiz ${fmt(payable)}` : ""}
          </div>
        </div>
        <div className="card">
          <div className="muted small">{monthLabel(today.slice(0, 7))}: kirim / chiqim</div>
          <div className="kv">
            <span style={{ color: "var(--ok)" }}>{fmt(m.income)}</span> <span className="muted">/</span>{" "}
            <span style={{ color: "var(--err)" }}>{fmt(m.expense)}</span>
          </div>
          <div className="small muted">oy oxirigacha chiqim taxminan {fmt(projected)}</div>
        </div>
        <div className="card">
          <div className="muted small">Jamg&apos;arma ulushi</div>
          <div
            className="kv"
            style={{ color: savingRate === null ? undefined : savingRate >= 20 ? "var(--ok)" : savingRate >= 10 ? "var(--warn)" : "var(--err)" }}
          >
            {savingRate === null ? "—" : `${savingRate}%`}
          </div>
          <div className="small muted">kirimdan qolgan qismi · me&apos;yor 20%+</div>
        </div>
        <div className="card">
          <div className="muted small">Xavfsizlik yostig&apos;i</div>
          <div className="kv" style={{ color: cushion === null ? undefined : cushion >= 3 ? "var(--ok)" : cushion >= 1 ? "var(--warn)" : "var(--err)" }}>
            {cushion === null ? "—" : `${cushion.toFixed(1)} oy`}
          </div>
          <div className="small muted">{avgExpense ? `oylik xarajat ~${fmt(avgExpense)} · me'yor 3–6 oy` : "xarajat yozilgach hisoblanadi"}</div>
        </div>
      </div>
      {biz.expense > 0 ? (
        <p className="small muted" style={{ margin: "8px 2px 0" }}>
          Do&apos;kon (biznes) xarajatlari shaxsiy tahlildan alohida: shu oy {fmt(biz.expense)} so&apos;m.
        </p>
      ) : null}
      {hasUsd && !rate ? (
        <div className="notice small" style={{ marginTop: 10 }}>
          Dollar kursi olinmadi, $ hisoblar umumiy summaga qo&apos;shilmadi. <Link href="/moliya/sozlash"><u>Kursni kiriting</u></Link>.
        </div>
      ) : null}

      <div className="two" style={{ marginTop: 14 }}>
        <div className="card">
          <div className="spread">
            <h2>💳 Hisoblar</h2>
            <Link className="small muted" href="/moliya/hisoblar">hammasi ›</Link>
          </div>
          {accounts.map((a) => (
            <div key={a.id} className="spread lrow">
              <span>{a.icon} {a.name}</span>
              <b style={{ color: a.balance < 0 ? "var(--err)" : undefined }}>{money(a.balance, a.currency)}</b>
            </div>
          ))}
          {staleCheck.length ? (
            <p className="small muted" style={{ marginBottom: 0 }}>
              Haftalik tekshiruv: {staleCheck.map((a) => a.name).join(", ")} qoldig&apos;ini{" "}
              <Link href="/moliya/hisoblar#tekshiruv"><u>solishtiring</u></Link>.
            </p>
          ) : null}
        </div>

        <div className="card mt0">
          <div className="spread">
            <h2>📊 Byudjet</h2>
            <Link className="small muted" href="/moliya/byudjet">ochish ›</Link>
          </div>
          {budgetRows.length === 0 ? (
            <p className="small muted" style={{ margin: 0 }}>
              Bu oy uchun byudjet qo&apos;yilmagan. <Link href="/moliya/byudjet"><u>Byudjet tuzing</u></Link>: har toifaga oylik chegara.
            </p>
          ) : (
            <>
              <div className="small muted" style={{ marginBottom: 4 }}>
                Jami {fmt(budgetRows.reduce((s, b) => s + b.spent, 0))} / {fmt(budgetTotal)} so&apos;m · oyning {Math.round((dom / dim) * 100)}% o&apos;tdi
              </div>
              {alerts.length === 0 ? <p className="small" style={{ margin: "8px 0 0", color: "var(--ok)" }}>Hamma toifa chegarada ✅</p> : null}
              {alerts.slice(0, 5).map((b) => (
                <Progress key={b.category} label={b.category} value={b.spent} max={b.amount} />
              ))}
            </>
          )}
        </div>
      </div>

      {dueSoon.length || debtsSoon.length ? (
        <div className="card" style={{ marginTop: 14 }}>
          <h2>⏰ Yaqin to&apos;lovlar</h2>
          {dueSoon.map((r) => {
            const d = daysBetween(today, r.next_date);
            return (
              <div key={r.id} className="spread lrow" style={{ alignItems: "center" }}>
                <span>
                  {r.type === "kirim" ? "➕" : "➖"} <b>{r.name}</b> · {money(r.amount, r.account_id ? accById.get(r.account_id)?.currency : "UZS")}{" "}
                  <span className={`badge ${d < 0 ? "err" : d <= 2 ? "warn" : ""}`}>{d < 0 ? `${-d} kun o'tdi` : d === 0 ? "bugun" : `${d} kundan keyin`}</span>
                </span>
                <form action={markRecurring}>
                  <input type="hidden" name="id" value={r.id} />
                  <input type="hidden" name="back" value="/moliya" />
                  <button className="ghost" type="submit">{r.type === "kirim" ? "Tushdi" : "To'landi"}</button>
                </form>
              </div>
            );
          })}
          {debtsSoon.map((d) => {
            const n = daysBetween(today, d.due_date!);
            return (
              <div key={`d${d.id}`} className="spread lrow">
                <span>🤝 {d.kind === "oldim" ? `${d.person}: qaytarishim kerak` : `${d.person}: qaytarishi kerak`} · {money(d.remaining, d.currency)}</span>
                <Link href="/moliya/qarzlar" className={`badge ${n < 0 ? "err" : "warn"}`}>{n < 0 ? `${-n} kun kechikdi` : n === 0 ? "bugun" : `${n} kun qoldi`}</Link>
              </div>
            );
          })}
        </div>
      ) : null}

      {activeGoals.length ? (
        <div className="card" style={{ marginTop: 14 }}>
          <div className="spread">
            <h2>🎯 Maqsadlar</h2>
            <Link className="small muted" href="/moliya/maqsadlar">hammasi ›</Link>
          </div>
          {activeGoals.map((g) => (
            <Progress key={g.id} label={`${g.icon} ${g.name}`} value={g.saved} max={g.target_amount} currency={g.currency} good />
          ))}
        </div>
      ) : null}

      <div className="card" style={{ marginTop: 14, padding: 0 }}>
        <div className="spread" style={{ padding: "14px 16px 4px" }}>
          <h2 style={{ margin: 0 }}>📝 Oxirgi yozuvlar</h2>
          <Link className="small muted" href="/moliya/yozuvlar">hammasi ›</Link>
        </div>
        {recent.length === 0 ? (
          <div style={{ padding: 16 }} className="muted small">Hali yozuv yo&apos;q. Tepadagi shaklda yoki chatda yozing: «45 ming tushlik, karta».</div>
        ) : null}
        {recent.map((e) => {
          const a = e.account_id ? accById.get(e.account_id) : undefined;
          return (
            <div key={e.id} className="spread entry">
              <div>
                <b style={{ color: e.type === "kirim" ? "var(--ok)" : "var(--err)" }}>
                  {e.type === "kirim" ? "+" : "−"}
                  {money(e.amount, a?.currency)}
                </b>{" "}
                <span className="badge">{e.category}</span>
                {e.note ? <span className="small muted"> {e.note}</span> : null}
              </div>
              <span className="small muted">{a ? `${a.name} · ` : ""}{humanDate(e.entry_date)}</span>
            </div>
          );
        })}
      </div>
    </Shell>
  );
}
