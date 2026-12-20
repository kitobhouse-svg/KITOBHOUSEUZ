import Shell from "@/components/Shell";
import MoliyaTabs from "@/components/fin/MoliyaTabs";
import SubmitButton from "@/components/SubmitButton";
import { humanDate, todayTashkent } from "@/lib/personal";
import { daysBetween, getGoals, money, type Currency, type Goal } from "@/lib/finance";
import { addGoal, contributeGoal, removeGoal, setGoalStatus } from "@/app/moliya/actions";
import Ico from "@/components/Ico";
import { C, Ring } from "@/components/charts";

export const dynamic = "force-dynamic";

type SP = { ok?: string; xato?: string };
const BACK = "/moliya/jamgarmalar";

/** So'm va dollarni alohida qo'shib, "1 200 000 so'm + $300" ko'rinishida beradi. */
function sumText(list: { amount: number; currency: Currency }[]) {
  const uzs = list.filter((x) => x.currency !== "USD").reduce((s, x) => s + x.amount, 0);
  const usd = list.filter((x) => x.currency === "USD").reduce((s, x) => s + x.amount, 0);
  return [uzs || !usd ? money(uzs) : "", usd ? money(usd, "USD") : ""].filter(Boolean).join(" + ");
}

export default async function JamgarmalarPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const today = todayTashkent();
  let goals: Goal[] = [];
  let err: string | null = null;
  try {
    goals = await getGoals();
  } catch (e) {
    err = (e as Error).message;
  }
  const active = goals.filter((g) => g.status === "faol");
  const other = goals.filter((g) => g.status !== "faol");
  const target = sumText(active.map((g) => ({ amount: g.target_amount, currency: g.currency })));
  const saved = sumText(active.map((g) => ({ amount: Math.max(0, g.saved), currency: g.currency })));
  const left = sumText(active.map((g) => ({ amount: Math.max(0, g.target_amount - g.saved), currency: g.currency })));
  const next = active.filter((g) => g.target_date && g.target_date >= today).sort((a, b) => a.target_date!.localeCompare(b.target_date!))[0];

  return (
    <Shell active="moliya">
      <h1 className="ptitle"><Ico e="🏦" size={44} /> Jamg&apos;armalar</h1>
      <p className="sub">Kelajakda nima uchun pul yig&apos;ayotganingiz.</p>
      <MoliyaTabs active="jamgarmalar" ok={sp.ok} xato={sp.xato} />
      {err ? <div className="notice small" style={{ marginBottom: 14 }}>⚠️ {err}</div> : null}

      {/* 1. Umumiy holat */}
      <div className="kpis">
        <div className="card">
          <div className="small">Jami maqsad</div>
          <div className="kv">{target}</div>
          <div className="small muted">{active.length} ta jamg&apos;arma</div>
        </div>
        <div className="card kin">
          <div className="small">Yig&apos;ilgan</div>
          <div className="kv">{saved}</div>
          <div className="small muted">qolgani: {left}</div>
        </div>
        <div className="card">
          <div className="small">Eng yaqin sana</div>
          <div className="kv">{next ? `${humanDate(next.target_date!)}` : "—"}</div>
          <div className="small muted">{next ? `${next.name} · ${daysBetween(today, next.target_date!)} kun qoldi` : "sana qo'yilmagan"}</div>
        </div>
      </div>

      {/* 2. Ro'yxat */}
      <div className="card" style={{ padding: 0, marginTop: 14, overflowX: "auto" }}>
        <table className="tbl">
          <thead>
            <tr><th>Maqsad</th><th>Summasi</th><th>Yakuniy sana</th><th></th></tr>
          </thead>
          <tbody>
            {active.length === 0 ? (
              <tr><td colSpan={4} className="muted">Hali jamg&apos;arma yo&apos;q. Pastdagi tugma bilan qo&apos;shing.</td></tr>
            ) : null}
            {active.map((g) => {
              const pct = g.target_amount > 0 ? Math.min(100, Math.max(0, (g.saved / g.target_amount) * 100)) : 0;
              const days = g.target_date ? daysBetween(today, g.target_date) : null;
              return (
                <tr key={g.id}>
                  <td><span className="kpi-row"><Ring value={pct / 100} size={46} color={pct >= 100 ? C.green : C.violet} /><b>{g.name}</b></span></td>
                  <td style={{ minWidth: 170 }}>
                    <b>{money(g.target_amount, g.currency)}</b>
                    <div className="htrack"><div className="hfill" style={{ width: `${pct}%`, background: pct >= 100 ? "var(--ok)" : undefined }} /></div>
                    <div className="small muted">yig&apos;ilgan {money(Math.max(0, g.saved), g.currency)} · {Math.round(pct)}%</div>
                  </td>
                  <td>
                    {g.target_date ? `${humanDate(g.target_date)} ${g.target_date.slice(0, 4)}` : <span className="muted">—</span>}
                    {days !== null ? <div className={`small ${days < 0 ? "" : "muted"}`} style={days < 0 ? { color: "var(--err)" } : undefined}>{days < 0 ? `${-days} kun o'tdi` : days === 0 ? "bugun" : `${days} kun qoldi`}</div> : null}
                  </td>
                  <td style={{ textAlign: "right" }}>
                    <form action={setGoalStatus}>
                      <input type="hidden" name="id" value={g.id} />
                      <input type="hidden" name="status" value="bajarildi" />
                      <input type="hidden" name="back" value={BACK} />
                      <button className="ghost" type="submit" title="Tugatildi deb belgilash">✓</button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {active.length ? (
        <form action={contributeGoal} className="row card" style={{ marginTop: 14 }}>
          <input type="hidden" name="back" value={BACK} />
          <select name="goal_id" style={{ maxWidth: 220 }} defaultValue={String(active[0].id)}>
            {active.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
          <input name="amount" inputMode="decimal" required placeholder="summa" style={{ maxWidth: 160 }} autoComplete="off" />
          <button type="submit" name="dir" value="qoshish">＋ Pul qo&apos;shdim</button>
          <button type="submit" name="dir" value="olish" className="ghost">− Pul oldim</button>
        </form>
      ) : null}

      {/* 3. Qo'shish */}
      <details className="card" style={{ marginTop: 14 }} open={active.length === 0}>
        <summary><b>＋ Jamg&apos;arma qo&apos;shish</b></summary>
        <form action={addGoal} className="stack" style={{ marginTop: 12 }}>
          <input type="hidden" name="back" value={BACK} />
          <input type="hidden" name="icon" value="🏦" />
          <div className="fields">
            <div><label>Maqsad</label><input name="name" required placeholder="masalan Mashina" autoComplete="off" /></div>
            <div><label>Summasi</label><input name="target_amount" inputMode="decimal" required placeholder="masalan 50 mln" autoComplete="off" /></div>
            <div><label>Yakuniy sana</label><input name="target_date" type="date" /></div>
          </div>
          <SubmitButton pending="Saqlanmoqda…">Qo&apos;shish</SubmitButton>
        </form>
      </details>

      {other.length ? (
        <details className="card" style={{ marginTop: 14 }}>
          <summary>Tugatilganlar ({other.length})</summary>
          {other.map((g) => (
            <div key={g.id} className="spread lrow" style={{ alignItems: "center" }}>
              <span>{g.name} · {money(g.saved, g.currency)} / {money(g.target_amount, g.currency)}</span>
              <span className="row" style={{ gap: 4 }}>
                <form action={setGoalStatus}>
                  <input type="hidden" name="id" value={g.id} />
                  <input type="hidden" name="status" value="faol" />
                  <input type="hidden" name="back" value={BACK} />
                  <button className="ghost" type="submit">Qayta ochish</button>
                </form>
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
