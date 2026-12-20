import Shell from "@/components/Shell";
import MoliyaTabs from "@/components/fin/MoliyaTabs";
import SubmitButton from "@/components/SubmitButton";
import { humanDate, todayTashkent } from "@/lib/personal";
import { daysBetween, getDebts, money, type Currency, type Debt } from "@/lib/finance";
import { addDebt, payDebt, removeDebt, setDebtClosed } from "@/app/moliya/actions";
import Ico from "@/components/Ico";

export const dynamic = "force-dynamic";

type SP = { ok?: string; xato?: string };
const BACK = "/moliya/qarzlar";

/** So'm va dollarni alohida qo'shib, "1 200 000 so'm + $300" ko'rinishida beradi. */
function sumText(list: { amount: number; currency: Currency }[]) {
  const uzs = list.filter((x) => x.currency !== "USD").reduce((s, x) => s + x.amount, 0);
  const usd = list.filter((x) => x.currency === "USD").reduce((s, x) => s + x.amount, 0);
  return [uzs || !usd ? money(uzs) : "", usd ? money(usd, "USD") : ""].filter(Boolean).join(" + ");
}

const dateYear = (d: string) => `${humanDate(d)} ${d.slice(0, 4)}`;

export default async function QarzlarPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const today = todayTashkent();
  let debts: Debt[] = [];
  let err: string | null = null;
  try {
    debts = await getDebts();
  } catch (e) {
    err = (e as Error).message;
  }
  // "Kimdan qancha qarzmiz": asosiy ro'yxat men olgan qarzlar. Men bergan qarz bo'lsa, alohida ko'rinadi.
  const open = debts.filter((d) => !d.closed_at);
  const owe = open.filter((d) => d.kind === "oldim");
  const owed = open.filter((d) => d.kind === "berdim");
  const closed = debts.filter((d) => d.closed_at);
  const late = owe.filter((d) => d.due_date && d.due_date < today);
  const next = owe.filter((d) => d.due_date && d.due_date >= today).sort((a, b) => a.due_date!.localeCompare(b.due_date!))[0];

  return (
    <Shell active="moliya">
      <h1 className="ptitle"><Ico e="🤝" size={44} /> Qarzlar</h1>
      <p className="sub">Kimdan qancha qarzingiz bor, to&apos;lov sanalari bilan.</p>
      <MoliyaTabs active="qarzlar" ok={sp.ok} xato={sp.xato} />
      {err ? <div className="notice small" style={{ marginBottom: 14 }}>⚠️ {err}</div> : null}

      {/* 1. Umumiy holat */}
      <div className="kpis">
        <div className="card kout">
          <div className="small">Jami qarzim</div>
          <div className="kv">{sumText(owe.map((d) => ({ amount: d.remaining, currency: d.currency })))}</div>
          <div className="small muted">{owe.length} ta qarz</div>
        </div>
        <div className="card">
          <div className="small">Eng yaqin to&apos;lov</div>
          <div className="kv">{next ? humanDate(next.due_date!) : "—"}</div>
          <div className="small muted">{next ? `${next.person} · ${money(next.remaining, next.currency)}` : "sana qo'yilmagan"}</div>
        </div>
        <div className="card">
          <div className="small">Muddati o&apos;tgan</div>
          <div className="kv" style={late.length ? { color: "var(--err)" } : undefined}>{late.length} ta</div>
          <div className="small muted">{late.length ? sumText(late.map((d) => ({ amount: d.remaining, currency: d.currency }))) : "yo'q"}</div>
        </div>
        {owed.length ? (
          <div className="card kin">
            <div className="small">Menga qarzdorlar</div>
            <div className="kv">{sumText(owed.map((d) => ({ amount: d.remaining, currency: d.currency })))}</div>
            <div className="small muted">{owed.length} kishi</div>
          </div>
        ) : null}
      </div>

      {/* 2. Ro'yxat */}
      <DebtTable list={owe} today={today} empty="Hozircha qarz yozilmagan. Pastdagi tugma bilan qo'shing." />
      {owed.length ? (
        <>
          <h2 style={{ marginTop: 22 }}>Menga qarzdorlar</h2>
          <DebtTable list={owed} today={today} empty="" who="Kimga?" />
        </>
      ) : null}

      {open.length ? (
        <form action={payDebt} className="row card" style={{ marginTop: 14 }}>
          <input type="hidden" name="back" value={BACK} />
          <select name="debt_id" style={{ maxWidth: 220 }} defaultValue={String(open[0].id)}>
            {open.map((d) => <option key={d.id} value={d.id}>{d.person} · {money(d.remaining, d.currency)}</option>)}
          </select>
          <input name="amount" inputMode="decimal" required placeholder="summa" style={{ maxWidth: 160 }} autoComplete="off" />
          <SubmitButton pending="…" className="ghost">Qisman qaytarildi</SubmitButton>
        </form>
      ) : null}

      {/* 3. Qo'shish */}
      <details className="card" style={{ marginTop: 14 }} open={open.length === 0}>
        <summary><b>＋ Qarz qo&apos;shish</b></summary>
        <form action={addDebt} className="stack" style={{ marginTop: 12 }}>
          <input type="hidden" name="back" value={BACK} />
          <input type="hidden" name="kind" value="oldim" />
          <div className="fields">
            <div><label>Kimdan?</label><input name="person" required placeholder="ism" autoComplete="off" /></div>
            <div><label>Qancha?</label><input name="amount" inputMode="decimal" required placeholder="masalan 2 mln" autoComplete="off" /></div>
            <div><label>To&apos;lov sanasi</label><input name="due_date" type="date" /></div>
          </div>
          <SubmitButton pending="Saqlanmoqda…">Qo&apos;shish</SubmitButton>
        </form>
      </details>

      {closed.length ? (
        <details className="card" style={{ marginTop: 14 }}>
          <summary>Qaytarilgan qarzlar ({closed.length})</summary>
          {closed.map((d) => (
            <div key={d.id} className="spread lrow" style={{ alignItems: "center" }}>
              <span>{d.person} · {money(d.amount, d.currency)} <span className="small muted">qaytarildi {dateYear(d.closed_at!)}</span></span>
              <span className="row" style={{ gap: 4 }}>
                <form action={setDebtClosed}>
                  <input type="hidden" name="id" value={d.id} />
                  <input type="hidden" name="open" value="1" />
                  <input type="hidden" name="back" value={BACK} />
                  <button className="ghost" type="submit">Qayta ochish</button>
                </form>
                <form action={removeDebt}>
                  <input type="hidden" name="id" value={d.id} />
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

function DebtTable({ list, today, empty, who = "Kimdan?" }: { list: Debt[]; today: string; empty: string; who?: string }) {
  return (
    <div className="card" style={{ padding: 0, marginTop: 14, overflowX: "auto" }}>
      <table className="tbl">
        <thead>
          <tr><th>{who}</th><th>Qancha?</th><th>To&apos;lov sanasi</th><th></th></tr>
        </thead>
        <tbody>
          {list.length === 0 ? <tr><td colSpan={4} className="muted">{empty}</td></tr> : null}
          {list.map((d) => {
            const n = d.due_date ? daysBetween(today, d.due_date) : null;
            return (
              <tr key={d.id}>
                <td>
                  <b>{d.person}</b>
                  <div className="small muted">{dateYear(d.start_date)} da olingan{d.note ? ` · ${d.note}` : ""}</div>
                </td>
                <td>
                  <b>{money(d.remaining, d.currency)}</b>
                  {d.paid > 0 ? <div className="small muted">{money(d.amount, d.currency)} dan {money(d.paid, d.currency)} qaytarilgan</div> : null}
                </td>
                <td>
                  {d.due_date ? dateYear(d.due_date) : <span className="muted">—</span>}
                  {n !== null ? <div className="small" style={{ color: n < 0 ? "var(--err)" : n <= 7 ? "var(--warn)" : "var(--muted)" }}>{n < 0 ? `${-n} kun o'tdi` : n === 0 ? "bugun" : `${n} kun qoldi`}</div> : null}
                </td>
                <td style={{ textAlign: "right" }}>
                  <form action={setDebtClosed}>
                    <input type="hidden" name="id" value={d.id} />
                    <input type="hidden" name="back" value={BACK} />
                    <button className="ghost" type="submit" title="To'liq qaytarildi">✓ Qaytarildi</button>
                  </form>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
