import Link from "next/link";
import Shell from "@/components/Shell";
import MoliyaTabs from "@/components/fin/MoliyaTabs";
import SubmitButton from "@/components/SubmitButton";
import Progress from "@/components/fin/Progress";
import { getFinance, monthLabel, todayTashkent, type FinanceEntry } from "@/lib/personal";
import {
  FREQUENCIES,
  accCurrencyMap,
  addMonths,
  catTree,
  entryUzs,
  fmt,
  getAccounts,
  getBudgets,
  getCategories,
  getLatestBudgetsBefore,
  getRecurring,
  getUsdRate,
  makeGroupOf,
  monthEnd,
  monthStart,
  toUzs,
  type Account,
  type Budget,
  type Category,
  type Recurring,
} from "@/lib/finance";
import { copyBudgets, saveBudgets, suggestBudgets } from "@/app/moliya/actions";
import Ico from "@/components/Ico";

export const dynamic = "force-dynamic";

type SP = { oy?: string; ok?: string; xato?: string };

export default async function ByudjetPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const today = todayTashkent();
  const month = sp.oy && /^\d{4}-\d{2}$/.test(sp.oy) ? `${sp.oy}-01` : monthStart(today);
  const ym = month.slice(0, 7);
  const back = `/moliya/byudjet?oy=${ym}`;
  const histFrom = addMonths(month, -3);

  let cats: Category[] = [];
  let budgets: Budget[] = [];
  let prevBudgets: Budget[] = [];
  let entries: FinanceEntry[] = [];
  let accounts: Account[] = [];
  let recurring: Recurring[] = [];
  let rate: number | null = null;
  let err: string | null = null;
  try {
    const r = await Promise.all([
      getCategories(),
      getBudgets(month),
      getLatestBudgetsBefore(month),
      getFinance(histFrom, monthEnd(month)),
      getAccounts(true),
      getRecurring(false),
      getUsdRate(),
    ]);
    [cats, budgets, prevBudgets, entries, accounts, recurring] = [r[0], r[1], r[2], r[3], r[4], r[5]];
    rate = r[6].rate;
  } catch (e) {
    err = (e as Error).message;
  }
  const accCur = accCurrencyMap(accounts);
  const groupOf = makeGroupOf(cats);
  const tree = catTree(cats, "chiqim");
  const inMonth = (e: FinanceEntry, m: string) => e.entry_date.startsWith(m.slice(0, 7));
  const spentIn = (name: string, filter: (e: FinanceEntry) => boolean) =>
    entries
      .filter((e) => e.type === "chiqim" && filter(e) && (e.category === name || groupOf("chiqim", e.category) === name))
      .reduce((s, e) => s + entryUzs(e, accCur, rate), 0);
  const histMonths = new Set(entries.filter((e) => e.entry_date < month).map((e) => e.entry_date.slice(0, 7))).size || 1;

  const budgetOf = new Map(budgets.map((b) => [b.category, b.amount]));
  const fallback = new Map(prevBudgets.map((b) => [b.category, b.amount]));
  const rows = [
    ...tree.map((t) => t.group.name),
    ...budgets.map((b) => b.category).filter((c) => !tree.some((t) => t.group.name === c)),
  ].map((name) => ({
    name,
    icon: tree.find((t) => t.group.name === name)?.group.icon ?? "",
    budget: budgetOf.get(name),
    spent: spentIn(name, (e) => inMonth(e, month)),
    prev: spentIn(name, (e) => inMonth(e, addMonths(month, -1))),
    avg: spentIn(name, (e) => e.entry_date < month) / histMonths,
  }));
  const totalBudget = budgets.reduce((s, b) => s + b.amount, 0);
  const totalSpent = entries.filter((e) => e.type === "chiqim" && inMonth(e, month)).reduce((s, e) => s + entryUzs(e, accCur, rate), 0);
  const unbudgeted = rows.filter((r) => r.budget === undefined).reduce((s, r) => s + r.spent, 0);
  const plannedIncome = recurring
    .filter((r) => r.type === "kirim")
    .reduce((s, r) => s + toUzs(r.amount, r.account_id ? accCur.get(r.account_id) : "UZS", rate) * (FREQUENCIES.find((f) => f.key === r.frequency)?.perMonth ?? 1), 0);
  const lastIncome = entries.filter((e) => e.type === "kirim" && inMonth(e, addMonths(month, -1))).reduce((s, e) => s + entryUzs(e, accCur, rate), 0);
  const income = plannedIncome || lastIncome;
  const isCurrent = month === monthStart(today);
  const dayShare = isCurrent ? Number(today.slice(8)) / Number(monthEnd(month).slice(8)) : month < monthStart(today) ? 1 : 0;

  return (
    <Shell active="moliya">
      <h1 className="ptitle"><Ico e="📊" size={44} /> Oylik byudjet</h1>
      <p className="sub">Har bir xarajat guruhiga oylik chegara. Oy davomida qancha ishlatilgani avtomatik hisoblanadi.</p>
      <MoliyaTabs active="byudjet" ok={sp.ok} xato={sp.xato} />
      {err ? <div className="notice small" style={{ marginBottom: 14 }}>⚠️ {err}</div> : null}

      <div className="row" style={{ marginBottom: 12 }}>
        <Link className="btn ghost" href={`/moliya/byudjet?oy=${addMonths(month, -1).slice(0, 7)}`}>‹</Link>
        <b>{monthLabel(ym)}</b>
        <Link className="btn ghost" href={`/moliya/byudjet?oy=${addMonths(month, 1).slice(0, 7)}`}>›</Link>
      </div>

      <div className="kpis">
        <div className="card"><div className="muted small">Byudjet</div><div className="kv">{fmt(totalBudget)}</div><div className="small muted">so&apos;m</div></div>
        <div className="card"><div className="muted small">Ishlatildi</div><div className="kv" style={{ color: totalBudget && totalSpent > totalBudget ? "var(--err)" : undefined }}>{fmt(totalSpent)}</div><div className="small muted">{totalBudget ? `${Math.round((totalSpent / totalBudget) * 100)}% · oyning ${Math.round(dayShare * 100)}% o'tdi` : "so'm"}</div></div>
        <div className="card"><div className="muted small">Kutilgan kirim</div><div className="kv">{fmt(income)}</div><div className="small muted">{plannedIncome ? "doimiy daromadlardan" : lastIncome ? "o'tgan oy kirimi" : "doimiy daromad qo'shing"}</div></div>
        <div className="card"><div className="muted small">Jamg&apos;armaga qoladi</div><div className="kv" style={{ color: income && income - totalBudget < income * 0.2 ? "var(--warn)" : "var(--ok)" }}>{income ? fmt(income - totalBudget) : "—"}</div><div className="small muted">{income ? `kirimning ${Math.round(((income - totalBudget) / income) * 100)}% · me'yor 20%+` : ""}</div></div>
      </div>

      <div className="notice small" style={{ marginTop: 12 }}>
        <b>Mutaxassis qoidasi (50/30/20):</b> kirimning taxminan 50% i zarur xarajatlarga (uy, oziq-ovqat, transport, sog&apos;liq), 30% i ixtiyoriy xarajatlarga, kamida 20% i jamg&apos;arma va qarzni yopishga. Avval o&apos;rtacha xarajatdan taklif oling, keyin har guruhni 5–10% ga qisqartirib ko&apos;ring.
      </div>

      <form action={saveBudgets} className="card" style={{ marginTop: 14, padding: 0 }}>
        <input type="hidden" name="back" value={back} />
        <input type="hidden" name="month" value={month} />
        <div className="spread" style={{ padding: "14px 16px 0", alignItems: "center" }}>
          <h2 style={{ margin: 0 }}>Guruhlar bo&apos;yicha chegara</h2>
          <SubmitButton pending="Saqlanmoqda…">Saqlash</SubmitButton>
        </div>
        <p className="small muted" style={{ padding: "4px 16px 0", margin: 0 }}>Bo&apos;sh qoldirilgan guruhga chegara qo&apos;yilmaydi. Summani 2 000 000 yoki 2 mln deb yozish mumkin.</p>
        {rows.map((r) => (
          <div key={r.name} className="brow">
            <div className="spread small" style={{ alignItems: "center" }}>
              <b>{r.icon} {r.name}</b>
              <span className="muted">o&apos;tgan oy {fmt(r.prev)} · 3 oy o&apos;rtacha {fmt(r.avg)}</span>
            </div>
            <div className="row" style={{ alignItems: "center", marginTop: 6 }}>
              <input
                name={`b:${r.name}`}
                inputMode="decimal"
                defaultValue={r.budget !== undefined ? String(r.budget) : ""}
                placeholder={fallback.has(r.name) ? `o'tgan: ${fmt(fallback.get(r.name)!)}` : "chegara"}
                style={{ maxWidth: 180 }}
                autoComplete="off"
              />
              <span className="small">ishlatildi <b>{fmt(r.spent)}</b>{r.budget ? <span className="muted"> · qoldi {fmt(r.budget - r.spent)}</span> : null}</span>
            </div>
            {r.budget ? <Progress label="" value={r.spent} max={r.budget} /> : null}
          </div>
        ))}
        {unbudgeted > 0 && budgets.length ? (
          <p className="small" style={{ padding: "8px 16px", margin: 0, color: "var(--warn)" }}>Chegarasiz guruhlarda {fmt(unbudgeted)} so&apos;m sarflangan.</p>
        ) : null}
        <div style={{ padding: 16 }}><SubmitButton pending="Saqlanmoqda…">Byudjetni saqlash</SubmitButton></div>
      </form>

      <div className="row" style={{ marginTop: 14 }}>
        <form action={suggestBudgets}>
          <input type="hidden" name="back" value={back} />
          <input type="hidden" name="month" value={month} />
          <button className="ghost" type="submit">✨ O&apos;rtacha xarajatdan taklif</button>
        </form>
        <form action={copyBudgets}>
          <input type="hidden" name="back" value={back} />
          <input type="hidden" name="month" value={month} />
          <button className="ghost" type="submit">⧉ Oldingi oydan nusxa</button>
        </form>
      </div>
    </Shell>
  );
}
