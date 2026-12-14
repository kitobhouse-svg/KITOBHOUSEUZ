import Link from "next/link";
import Shell from "@/components/Shell";
import MoliyaTabs from "@/components/fin/MoliyaTabs";
import SummaryBox from "@/components/SummaryBox";
import SubmitButton from "@/components/SubmitButton";
import { getFinance, getSummaries, humanDate, monthLabel, todayTashkent, type AiSummary, type FinanceEntry } from "@/lib/personal";
import {
  accCurrencyMap,
  addMonths,
  catTree,
  entryUzs,
  fmt,
  getAccounts,
  getBudgets,
  getCategories,
  getUsdRate,
  makeGroupOf,
  makeNeedOf,
  monthEnd,
  monthStart,
  totals,
  type Account,
  type Budget,
  type Category,
} from "@/lib/finance";
import { summarizeFinance } from "@/app/personal-actions";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

type SP = { oy?: string; xulosa?: string; aixato?: string; tg?: string; xato?: string };
const WD = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"];

export default async function HisobotPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const today = todayTashkent();
  const month = sp.oy && /^\d{4}-\d{2}$/.test(sp.oy) ? `${sp.oy}-01` : monthStart(today);
  const ym = month.slice(0, 7);
  const self = `/moliya/hisobot?oy=${ym}`;
  const yearFrom = addMonths(month, -11);

  let entries: FinanceEntry[] = [];
  let accounts: Account[] = [];
  let cats: Category[] = [];
  let budgets: Budget[] = [];
  let summaries: AiSummary[] = [];
  let rate: number | null = null;
  let err: string | null = null;
  try {
    const r = await Promise.all([getFinance(yearFrom, monthEnd(month)), getAccounts(true), getCategories(true), getBudgets(month), getSummaries("moliya"), getUsdRate()]);
    [entries, accounts, cats, budgets, summaries] = [r[0], r[1], r[2], r[3], r[4]];
    rate = r[5].rate;
  } catch (e) {
    err = (e as Error).message;
  }
  const accCur = accCurrencyMap(accounts);
  const groupOf = makeGroupOf(cats);
  const needOf = makeNeedOf(cats);
  const uzs = (e: FinanceEntry) => entryUzs(e, accCur, rate);
  const personal = (e: FinanceEntry) => !(e.type === "chiqim" && needOf(e.category) === "biznes");
  const inM = (m: string) => (e: FinanceEntry) => e.entry_date.startsWith(m.slice(0, 7));

  const cur = entries.filter(inM(month));
  const prevMonth = addMonths(month, -1);
  const prev = entries.filter(inM(prevMonth));
  const t = totals(cur, accCur, rate, personal);
  const tp = totals(prev, accCur, rate, personal);
  const bizExp = totals(cur, accCur, rate, (e) => !personal(e)).expense;
  const saving = t.income > 0 ? (t.balance / t.income) * 100 : null;
  const delta = (a: number, b: number) => (b > 0 ? Math.round(((a - b) / b) * 100) : null);

  // 50/30/20
  const needSum = (n: string) => cur.filter((e) => e.type === "chiqim" && needOf(e.category) === n).reduce((s, e) => s + uzs(e), 0);
  const zarur = needSum("zarur");
  const ixt = needSum("ixtiyoriy");
  const base = t.income || t.expense || 1;

  // Guruhlar jadvali
  const hist3 = [1, 2, 3].map((i) => addMonths(month, -i));
  const histMonths = hist3.filter((m) => entries.some(inM(m))).length || 1;
  const groupSum = (list: FinanceEntry[], g: string) => list.filter((e) => e.type === "chiqim" && groupOf("chiqim", e.category) === g).reduce((s, e) => s + uzs(e), 0);
  const tree = catTree(cats, "chiqim");
  const budgetOf = new Map(budgets.map((b) => [b.category, b.amount]));
  const groups = tree
    .map(({ group, children }) => {
      const now = groupSum(cur, group.name);
      const p = groupSum(prev, group.name);
      const avg = hist3.reduce((s, m) => s + groupSum(entries.filter(inM(m)), group.name), 0) / histMonths;
      const kids = children
        .map((c) => ({ name: c.name, v: cur.filter((e) => e.type === "chiqim" && e.category === c.name).reduce((s, e) => s + uzs(e), 0) }))
        .filter((k) => k.v > 0)
        .sort((a, b) => b.v - a.v);
      return { name: group.name, icon: group.icon, now, p, avg, budget: budgetOf.get(group.name), kids };
    })
    .filter((g) => g.now || g.p || g.avg);
  const unknown = [...new Set(cur.filter((e) => e.type === "chiqim" && !tree.some((tr) => tr.group.name === groupOf("chiqim", e.category))).map((e) => e.category))];
  for (const u of unknown) groups.push({ name: u, icon: "❔", now: groupSum(cur, u), p: groupSum(prev, u), avg: 0, budget: budgetOf.get(u), kids: [] });
  groups.sort((a, b) => b.now - a.now);

  // Kirim manbalari
  const incMap = new Map<string, number>();
  for (const e of cur) if (e.type === "kirim") incMap.set(e.category, (incMap.get(e.category) ?? 0) + uzs(e));
  const incomes = [...incMap.entries()].sort((a, b) => b[1] - a[1]);

  // 12 oy trendi
  const trend = Array.from({ length: 12 }, (_, i) => addMonths(month, i - 11)).map((m) => {
    const tt = totals(entries.filter(inM(m)), accCur, rate, personal);
    return { m, ...tt };
  });
  const maxTrend = Math.max(1, ...trend.map((x) => Math.max(x.income, x.expense)));

  // Hafta kunlari va eng katta xarajatlar
  const wd = Array(7).fill(0) as number[];
  for (const e of cur) if (e.type === "chiqim" && personal(e)) wd[(new Date(e.entry_date + "T00:00:00Z").getUTCDay() + 6) % 7] += uzs(e);
  const maxWd = Math.max(1, ...wd);
  const top = cur.filter((e) => e.type === "chiqim").sort((a, b) => uzs(b) - uzs(a)).slice(0, 7);

  return (
    <Shell active="moliya">
      <h1>📈 Oylik hisobot</h1>
      <p className="sub">Oy yakuni: qancha topildi, qayerga ketdi, o&apos;tgan oy va o&apos;rtachaga nisbatan qanday.</p>
      <MoliyaTabs active="hisobot" xato={sp.xato} />
      {err ? <div className="notice small" style={{ marginBottom: 14 }}>⚠️ {err}</div> : null}

      <div className="spread" style={{ marginBottom: 12, alignItems: "center" }}>
        <div className="row">
          <Link className="btn ghost" href={`/moliya/hisobot?oy=${prevMonth.slice(0, 7)}`}>‹</Link>
          <b>{monthLabel(ym)}</b>
          <Link className="btn ghost" href={`/moliya/hisobot?oy=${addMonths(month, 1).slice(0, 7)}`}>›</Link>
        </div>
        <a className="small muted" href={`/moliya/export?from=${month}&to=${monthEnd(month)}`}><u>CSV yuklab olish</u></a>
      </div>

      <div className="kpis">
        <Kpi label="Kirim" v={t.income} d={delta(t.income, tp.income)} color="var(--ok)" goodUp />
        <Kpi label="Shaxsiy chiqim" v={t.expense} d={delta(t.expense, tp.expense)} color="var(--err)" />
        <div className="card">
          <div className="muted small">Jamg&apos;arildi</div>
          <div className="kv" style={{ color: t.balance < 0 ? "var(--err)" : "var(--ok)" }}>{fmt(t.balance)}</div>
          <div className="small muted">{saving !== null ? `kirimning ${Math.round(saving)}% i` : "—"}</div>
        </div>
        <div className="card">
          <div className="muted small">Biznes xarajati</div>
          <div className="kv">{fmt(bizExp)}</div>
          <div className="small muted">shaxsiy hisobdan chiqarilgan</div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <h2>50 / 30 / 20 tahlili</h2>
        <div className="stackbar">
          <div style={{ width: `${Math.min(100, (zarur / base) * 100)}%`, background: "var(--accent)" }} title="Zarur" />
          <div style={{ width: `${Math.min(100, (ixt / base) * 100)}%`, background: "var(--warn)" }} title="Ixtiyoriy" />
          <div style={{ width: `${Math.max(0, Math.min(100, (t.balance / base) * 100))}%`, background: "var(--ok)" }} title="Jamg'arma" />
        </div>
        <div className="fields small" style={{ marginTop: 10 }}>
          <Rule label="Zarur xarajatlar" v={zarur} share={(zarur / base) * 100} target="≤ 50%" ok={zarur / base <= 0.5} />
          <Rule label="Ixtiyoriy xarajatlar" v={ixt} share={(ixt / base) * 100} target="≤ 30%" ok={ixt / base <= 0.3} />
          <Rule label="Jamg'arma" v={t.balance} share={(t.balance / base) * 100} target="≥ 20%" ok={t.balance / base >= 0.2} />
        </div>
        {!t.income ? <p className="small muted" style={{ marginBottom: 0 }}>Bu oy kirim yozilmagan, ulushlar xarajatdan hisoblandi.</p> : null}
      </div>

      <div className="card" style={{ marginTop: 14, padding: 0, overflowX: "auto" }}>
        <h2 style={{ padding: "14px 16px 0" }}>Xarajatlar guruhlar bo&apos;yicha</h2>
        <table className="tbl">
          <thead>
            <tr><th>Guruh</th><th>Shu oy</th><th>O&apos;tgan oy</th><th>3 oy o&apos;rt.</th><th>Byudjet</th></tr>
          </thead>
          <tbody>
            {groups.length === 0 ? <tr><td colSpan={5} className="muted">Xarajat yo&apos;q.</td></tr> : null}
            {groups.map((g) => {
              const ch = g.avg > 0 ? Math.round(((g.now - g.avg) / g.avg) * 100) : null;
              return (
                <tr key={g.name}>
                  <td>
                    {g.icon} {g.name}
                    {g.kids.length ? <div className="small muted">{g.kids.slice(0, 4).map((k) => `${k.name} ${fmt(k.v)}`).join(" · ")}</div> : null}
                  </td>
                  <td>
                    <b>{fmt(g.now)}</b>
                    {ch !== null && Math.abs(ch) >= 15 ? <div className="small" style={{ color: ch > 0 ? "var(--err)" : "var(--ok)" }}>{ch > 0 ? "▲" : "▼"} {Math.abs(ch)}%</div> : null}
                  </td>
                  <td className="muted">{fmt(g.p)}</td>
                  <td className="muted">{fmt(g.avg)}</td>
                  <td style={{ color: g.budget !== undefined && g.now > g.budget ? "var(--err)" : undefined }}>{g.budget !== undefined ? fmt(g.budget) : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="two" style={{ marginTop: 14 }}>
        <div className="card">
          <h2>Kirim manbalari</h2>
          {incomes.length === 0 ? <div className="small muted">Kirim yo&apos;q.</div> : null}
          {incomes.map(([k, v]) => (
            <div key={k} className="spread lrow small"><span>{k}</span><b>{fmt(v)} <span className="muted">· {Math.round((v / Math.max(1, t.income)) * 100)}%</span></b></div>
          ))}
          {incomes.length === 1 ? <p className="small muted" style={{ marginBottom: 0 }}>Bitta daromad manbai xavfli: ikkinchi manba haqida o&apos;ylang.</p> : null}
        </div>
        <div className="card mt0">
          <h2>Hafta kunlari bo&apos;yicha chiqim</h2>
          <div className="bars" style={{ height: 120 }}>
            {wd.map((v, i) => (
              <div className="bar" key={i} title={`${WD[i]}: ${fmt(v)}`}>
                <div className="fill" style={{ height: `${(v / maxWd) * 100}%` }} />
                <div className="lbl">{WD[i]}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <div className="spread small muted" style={{ marginBottom: 8 }}>
          <span>So&apos;nggi 12 oy (shaxsiy)</span>
          <span><span className="dot ok" /> kirim <span className="dot err" /> chiqim</span>
        </div>
        <div className="bars">
          {trend.map((b) => (
            <div className="bar" key={b.m} title={`${monthLabel(b.m.slice(0, 7))}: kirim ${fmt(b.income)}, chiqim ${fmt(b.expense)}`}>
              <div className="pair">
                <div className="fill" style={{ height: `${(b.income / maxTrend) * 100}%`, background: "var(--ok)" }} />
                <div className="fill" style={{ height: `${(b.expense / maxTrend) * 100}%`, background: "var(--err)" }} />
              </div>
              <div className="lbl">{monthLabel(b.m.slice(0, 7)).slice(0, 3)}</div>
            </div>
          ))}
        </div>
      </div>

      {top.length ? (
        <div className="card" style={{ marginTop: 14, padding: 0 }}>
          <h2 style={{ padding: "14px 16px 0" }}>Eng katta xarajatlar</h2>
          {top.map((e) => (
            <div key={e.id} className="spread entry small">
              <span><b>{fmt(uzs(e))}</b> <span className="badge">{e.category}</span>{e.note ? <span className="muted"> {e.note}</span> : null}</span>
              <span className="muted">{humanDate(e.entry_date)}</span>
            </div>
          ))}
        </div>
      ) : null}

      <SummaryBox summaries={summaries} openId={Number(sp.xulosa) || undefined} backUrl={self} tg={sp.tg} aiError={sp.aixato}>
        <form action={summarizeFinance}>
          <input type="hidden" name="davr" value="oy" />
          <input type="hidden" name="sana" value={month} />
          <input type="hidden" name="back" value={self} />
          <SubmitButton pending="Claude tahlil qilmoqda… (20–40 soniya)">✨ {monthLabel(ym)} uchun xulosa</SubmitButton>
        </form>
      </SummaryBox>
      <p className="small muted">Xulosani chatda ham so&apos;rash mumkin: «moliya xulosasi» deb yozing.</p>
    </Shell>
  );
}

function Kpi({ label, v, d, color, goodUp = false }: { label: string; v: number; d: number | null; color: string; goodUp?: boolean }) {
  const good = d === null ? null : goodUp ? d >= 0 : d <= 0;
  return (
    <div className="card">
      <div className="muted small">{label}</div>
      <div className="kv" style={{ color }}>{fmt(v)}</div>
      <div className="small" style={{ color: good === null ? "var(--muted)" : good ? "var(--ok)" : "var(--err)" }}>
        {d === null ? "o'tgan oy ma'lumoti yo'q" : `${d > 0 ? "▲" : d < 0 ? "▼" : ""} ${Math.abs(d)}% o'tgan oyga nisbatan`}
      </div>
    </div>
  );
}

function Rule({ label, v, share, target, ok }: { label: string; v: number; share: number; target: string; ok: boolean }) {
  return (
    <div>
      <div className="muted">{label}</div>
      <b style={{ color: ok ? "var(--ok)" : "var(--warn)" }}>{Math.round(share)}%</b> <span className="muted">· {fmt(v)} · me&apos;yor {target}</span>
    </div>
  );
}
