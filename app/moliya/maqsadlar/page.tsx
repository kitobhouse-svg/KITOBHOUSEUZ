import Shell from "@/components/Shell";
import MoliyaTabs from "@/components/fin/MoliyaTabs";
import SubmitButton from "@/components/SubmitButton";
import Progress from "@/components/fin/Progress";
import { getFinance, humanDate, todayTashkent } from "@/lib/personal";
import {
  accCurrencyMap,
  addMonths,
  daysBetween,
  fmt,
  getAccounts,
  getCategories,
  getContributions,
  getGoals,
  getUsdRate,
  makeNeedOf,
  money,
  monthStart,
  toUzs,
  totals,
  type Goal,
  type GoalContribution,
} from "@/lib/finance";
import { addGoal, contributeGoal, removeGoal, setGoalStatus } from "@/app/moliya/actions";

export const dynamic = "force-dynamic";

type SP = { ok?: string; xato?: string };
const BACK = "/moliya/maqsadlar";
const PRIO = ["", "Yuqori", "O'rta", "Past"];

export default async function MaqsadlarPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const today = todayTashkent();
  let goals: Goal[] = [];
  let contribs: GoalContribution[] = [];
  let avgExpense = 0;
  let liquid = 0;
  let err: string | null = null;
  try {
    const mStart = monthStart(today);
    const r = await Promise.all([getGoals(), getContributions(), getAccounts(), getCategories(true), getFinance(addMonths(mStart, -3), today), getUsdRate()]);
    [goals, contribs] = [r[0], r[1]];
    const accounts = r[2];
    const rate = r[5].rate;
    const needOf = makeNeedOf(r[3]);
    const hist = r[4].filter((e) => e.entry_date < mStart);
    const n = new Set(hist.map((e) => e.entry_date.slice(0, 7))).size;
    avgExpense = n ? totals(hist, accCurrencyMap(accounts), rate, (e) => !(e.type === "chiqim" && needOf(e.category) === "biznes")).expense / n : 0;
    liquid = accounts.reduce((s, a) => s + toUzs(a.balance, a.currency, rate), 0);
  } catch (e) {
    err = (e as Error).message;
  }
  const active = goals.filter((g) => g.status === "faol");
  const other = goals.filter((g) => g.status !== "faol");
  const earmarked = active.filter((g) => g.currency === "UZS").reduce((s, g) => s + Math.max(0, g.saved), 0);
  const hasCushion = goals.some((g) => /yostiq|zaxira|favqulodda/i.test(g.name));

  return (
    <Shell active="moliya">
      <h1>🎯 Jamg&apos;arma maqsadlari</h1>
      <p className="sub">Har bir maqsadga pul ajrating. Pul o&apos;z hisobida qoladi, tizim faqat qaysi maqsadga atalganini kuzatadi.</p>
      <MoliyaTabs active="maqsadlar" ok={sp.ok} xato={sp.xato} />
      {err ? <div className="notice small" style={{ marginBottom: 14 }}>⚠️ {err}</div> : null}

      {earmarked > 0 ? (
        <div className="card small" style={{ marginBottom: 14 }}>
          Maqsadlarga ajratilgan: <b>{fmt(earmarked)} so&apos;m</b> · hisoblarda jami {fmt(liquid)} · erkin pul{" "}
          <b style={{ color: liquid - earmarked < 0 ? "var(--err)" : "var(--ok)" }}>{fmt(liquid - earmarked)} so&apos;m</b>
        </div>
      ) : null}

      {!hasCushion ? (
        <div className="notice small" style={{ marginBottom: 14 }}>
          <b>Birinchi maqsad: xavfsizlik yostig&apos;i.</b> Kutilmagan holat (kasallik, daromad to&apos;xtashi) uchun 3–6 oylik xarajat miqdorida alohida zaxira.
          {avgExpense ? <> Sizning o&apos;rtacha oylik xarajatingiz ~{fmt(avgExpense)} so&apos;m, demak maqsad {fmt(avgExpense * 3)}–{fmt(avgExpense * 6)} so&apos;m.</> : null}
          <form action={addGoal} className="row" style={{ marginTop: 8 }}>
            <input type="hidden" name="back" value={BACK} />
            <input type="hidden" name="name" value="Xavfsizlik yostig'i" />
            <input type="hidden" name="icon" value="🛟" />
            <input type="hidden" name="priority" value="1" />
            <input name="target_amount" inputMode="decimal" required placeholder="maqsad summasi" defaultValue={avgExpense ? String(Math.ceil((avgExpense * 3) / 1e6) * 1e6) : ""} style={{ maxWidth: 200 }} />
            <button type="submit">Yostiq maqsadini ochish</button>
          </form>
        </div>
      ) : null}

      {active.length === 0 ? <div className="card muted small">Faol maqsad yo&apos;q. Pastda yangi maqsad qo&apos;shing.</div> : null}
      {active.map((g) => {
        const left = Math.max(0, g.target_amount - g.saved);
        const months = g.target_date ? Math.max(1, Math.ceil(daysBetween(today, g.target_date) / 30.4)) : null;
        const perMonth = months ? left / months : null;
        const history = contribs.filter((c) => c.goal_id === g.id).slice(0, 5);
        return (
          <div key={g.id} className="card">
            <div className="spread" style={{ alignItems: "center" }}>
              <h2 style={{ margin: 0 }}>{g.icon} {g.name}</h2>
              <span className="badge">{PRIO[g.priority]} muhimlik</span>
            </div>
            <Progress
              label={g.target_date ? `muddat: ${humanDate(g.target_date)} ${g.target_date.slice(0, 4)}` : "muddatsiz"}
              value={g.saved}
              max={g.target_amount}
              currency={g.currency}
              good
              sub={
                left <= 0
                  ? "Maqsadga yetdingiz 🎉"
                  : perMonth
                    ? `Qoldi ${money(left, g.currency)}: muddatga ulgurish uchun oyiga ${money(perMonth, g.currency)} ajratish kerak${months! <= 0 ? "" : ` (${months} oy)`}.`
                    : `Qoldi ${money(left, g.currency)}.`
              }
            />
            <form action={contributeGoal} className="row" style={{ marginTop: 12 }}>
              <input type="hidden" name="back" value={BACK} />
              <input type="hidden" name="goal_id" value={g.id} />
              <select name="dir" style={{ maxWidth: 130 }}>
                <option value="qoshish">＋ Ajratish</option>
                <option value="olish">− Olish</option>
              </select>
              <input name="amount" inputMode="decimal" required placeholder={g.currency === "USD" ? "summa ($)" : "summa"} style={{ maxWidth: 160 }} autoComplete="off" />
              <input name="note" placeholder="izoh" style={{ maxWidth: 200 }} autoComplete="off" />
              <SubmitButton pending="…">Yozish</SubmitButton>
            </form>
            {history.length ? (
              <div className="small muted" style={{ marginTop: 8 }}>
                {history.map((c) => `${humanDate(c.contrib_date)}: ${c.amount > 0 ? "+" : "−"}${money(Math.abs(c.amount), g.currency)}`).join(" · ")}
              </div>
            ) : null}
            <div className="row" style={{ marginTop: 10 }}>
              <StatusBtn id={g.id} status="bajarildi" label="✓ Bajarildi" />
              <StatusBtn id={g.id} status="toxtatildi" label="To'xtatish" />
            </div>
          </div>
        );
      })}

      <details className="card" style={{ marginTop: 14 }} open={goals.length === 0}>
        <summary>＋ Yangi maqsad</summary>
        <form action={addGoal} className="stack" style={{ marginTop: 12 }}>
          <input type="hidden" name="back" value={BACK} />
          <div className="fields">
            <div><label>Nomi</label><input name="name" required placeholder="masalan Uy uchun boshlang'ich to'lov" /></div>
            <div><label>Maqsad summasi</label><input name="target_amount" inputMode="decimal" required placeholder="masalan 50 mln" /></div>
            <div>
              <label>Valyuta</label>
              <select name="currency"><option value="UZS">So&apos;m</option><option value="USD">Dollar ($)</option></select>
            </div>
            <div><label>Muddat</label><input name="target_date" type="date" /></div>
            <div>
              <label>Muhimligi</label>
              <select name="priority" defaultValue="2"><option value="1">Yuqori</option><option value="2">O&apos;rta</option><option value="3">Past</option></select>
            </div>
            <div><label>Belgi</label><input name="icon" placeholder="🎯" maxLength={8} /></div>
          </div>
          <div><label>Izoh</label><input name="note" placeholder="ixtiyoriy" /></div>
          <SubmitButton pending="Saqlanmoqda…">Maqsad qo&apos;shish</SubmitButton>
        </form>
      </details>

      {other.length ? (
        <details className="card" style={{ marginTop: 14 }}>
          <summary>Bajarilgan va to&apos;xtatilgan ({other.length})</summary>
          {other.map((g) => (
            <div key={g.id} className="spread lrow" style={{ alignItems: "center" }}>
              <span>{g.icon} {g.name} · {money(g.saved, g.currency)} / {money(g.target_amount, g.currency)} <span className="badge">{g.status}</span></span>
              <span className="row" style={{ gap: 4 }}>
                <StatusBtn id={g.id} status="faol" label="Qayta ochish" />
                <form action={removeGoal}>
                  <input type="hidden" name="id" value={g.id} />
                  <input type="hidden" name="back" value={BACK} />
                  <button className="icon" title="O'chirish" type="submit">✕</button>
                </form>
              </span>
            </div>
          ))}
        </details>
      ) : null}
    </Shell>
  );
}

function StatusBtn({ id, status, label }: { id: number; status: string; label: string }) {
  return (
    <form action={setGoalStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <input type="hidden" name="back" value={BACK} />
      <button className="ghost" type="submit">{label}</button>
    </form>
  );
}
