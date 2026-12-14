import Shell from "@/components/Shell";
import MoliyaTabs from "@/components/fin/MoliyaTabs";
import SubmitButton from "@/components/SubmitButton";
import Progress from "@/components/fin/Progress";
import { humanDate, todayTashkent } from "@/lib/personal";
import {
  daysBetween,
  fmt,
  getAccounts,
  getDebtPayments,
  getDebts,
  getUsdRate,
  money,
  toUzs,
  type Account,
  type Debt,
  type DebtPayment,
} from "@/lib/finance";
import { addDebt, payDebt, removeDebt, setDebtClosed } from "@/app/moliya/actions";

export const dynamic = "force-dynamic";

type SP = { ok?: string; xato?: string };
const BACK = "/moliya/qarzlar";

export default async function QarzlarPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const today = todayTashkent();
  let debts: Debt[] = [];
  let payments: DebtPayment[] = [];
  let accounts: Account[] = [];
  let rate: number | null = null;
  let err: string | null = null;
  try {
    const r = await Promise.all([getDebts(), getDebtPayments(), getAccounts(), getUsdRate()]);
    [debts, payments, accounts] = [r[0], r[1], r[2]];
    rate = r[3].rate;
  } catch (e) {
    err = (e as Error).message;
  }
  const open = debts.filter((d) => !d.closed_at);
  const closed = debts.filter((d) => d.closed_at);
  const owe = open.filter((d) => d.kind === "oldim");
  const owed = open.filter((d) => d.kind === "berdim");
  const sum = (l: Debt[]) => l.reduce((s, d) => s + toUzs(d.remaining, d.currency, rate), 0);

  return (
    <Shell active="moliya">
      <h1>🤝 Qarzlar</h1>
      <p className="sub">Kimdan olganingiz va kimga berganingiz, qaytarish muddatlari bilan. Qarz kirim ham, chiqim ham emas.</p>
      <MoliyaTabs active="qarzlar" ok={sp.ok} xato={sp.xato} />
      {err ? <div className="notice small" style={{ marginBottom: 14 }}>⚠️ {err}</div> : null}

      <div className="kpis">
        <div className="card"><div className="muted small">Men qarzdorman</div><div className="kv" style={{ color: owe.length ? "var(--err)" : undefined }}>{fmt(sum(owe))}</div><div className="small muted">{owe.length} ta qarz</div></div>
        <div className="card"><div className="muted small">Menga qarzdor</div><div className="kv" style={{ color: owed.length ? "var(--ok)" : undefined }}>{fmt(sum(owed))}</div><div className="small muted">{owed.length} ta qarz</div></div>
        <div className="card"><div className="muted small">Farq</div><div className="kv">{fmt(sum(owed) - sum(owe))}</div><div className="small muted">so&apos;m</div></div>
      </div>
      {owe.length > 1 ? (
        <div className="notice small" style={{ marginTop: 12 }}>
          <b>Maslahat:</b> bir nechta qarz bo&apos;lsa, avval foizli yoki muddati o&apos;tganini, keyin eng kichigini yoping. Har yopilgan qarz keyingisiga bo&apos;shagan pulni beradi.
        </div>
      ) : null}

      <DebtList title="Men qarzdorman" list={owe} accounts={accounts} payments={payments} today={today} />
      <DebtList title="Menga qarzdor" list={owed} accounts={accounts} payments={payments} today={today} />

      <details className="card" style={{ marginTop: 14 }} open={debts.length === 0}>
        <summary>＋ Yangi qarz</summary>
        <form action={addDebt} className="stack" style={{ marginTop: 12 }}>
          <input type="hidden" name="back" value={BACK} />
          <div className="seg">
            <label><input type="radio" name="kind" value="oldim" defaultChecked /> <span>Men oldim</span></label>
            <label><input type="radio" name="kind" value="berdim" /> <span>Men berdim</span></label>
          </div>
          <div className="fields">
            <div><label>Kim</label><input name="person" required placeholder="ism yoki tashkilot" /></div>
            <div><label>Summa</label><input name="amount" inputMode="decimal" required /></div>
            <div><label>Valyuta</label><select name="currency"><option value="UZS">So&apos;m</option><option value="USD">Dollar ($)</option></select></div>
            <div><label>Qachon</label><input name="start_date" type="date" defaultValue={today} /></div>
            <div><label>Qaytarish muddati</label><input name="due_date" type="date" /></div>
            <div>
              <label>Pul qaysi hisobga tushdi / chiqdi</label>
              <select name="account_id" defaultValue="">
                <option value="">— eski qarz, hisobga ta&apos;sir qilmasin</option>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.icon} {a.name}</option>)}
              </select>
            </div>
          </div>
          <div><label>Izoh</label><input name="note" placeholder="foiz, shartlar" /></div>
          <SubmitButton pending="Saqlanmoqda…">Qarzni yozish</SubmitButton>
        </form>
      </details>

      {closed.length ? (
        <details className="card" style={{ marginTop: 14 }}>
          <summary>Yopilgan qarzlar ({closed.length})</summary>
          {closed.map((d) => (
            <div key={d.id} className="spread lrow" style={{ alignItems: "center" }}>
              <span>{d.kind === "oldim" ? "↙" : "↗"} {d.person} · {money(d.amount, d.currency)} <span className="small muted">yopildi {humanDate(d.closed_at!)}</span></span>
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

function DebtList({ title, list, accounts, payments, today }: { title: string; list: Debt[]; accounts: Account[]; payments: DebtPayment[]; today: string }) {
  if (!list.length) return null;
  return (
    <>
      <h2 style={{ marginTop: 22 }}>{title}</h2>
      {list.map((d) => {
        const n = d.due_date ? daysBetween(today, d.due_date) : null;
        const hist = payments.filter((p) => p.debt_id === d.id).slice(0, 5);
        return (
          <div key={d.id} className="card">
            <div className="spread" style={{ alignItems: "center" }}>
              <b>{d.person}</b>
              {n !== null ? (
                <span className={`badge ${n < 0 ? "err" : n <= 7 ? "warn" : ""}`}>
                  {n < 0 ? `${-n} kun kechikdi` : n === 0 ? "bugun" : `${humanDate(d.due_date!)} gacha · ${n} kun`}
                </span>
              ) : <span className="badge">muddatsiz</span>}
            </div>
            <Progress
              label={`${humanDate(d.start_date)} da ${d.kind === "oldim" ? "olingan" : "berilgan"}${d.note ? ` · ${d.note}` : ""}`}
              value={d.paid}
              max={d.amount}
              currency={d.currency}
              good
              sub={`Qoldi: ${money(d.remaining, d.currency)}`}
            />
            <form action={payDebt} className="row" style={{ marginTop: 12 }}>
              <input type="hidden" name="back" value={BACK} />
              <input type="hidden" name="debt_id" value={d.id} />
              <input name="amount" inputMode="decimal" required placeholder={d.kind === "oldim" ? "to'lagan summam" : "qaytargan summa"} defaultValue={String(d.remaining)} style={{ maxWidth: 160 }} autoComplete="off" />
              <select name="account_id" defaultValue={String(d.account_id ?? accounts[0]?.id ?? "")} style={{ maxWidth: 180 }}>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.icon} {a.name}</option>)}
                <option value="">— hisobsiz</option>
              </select>
              <input name="pay_date" type="date" defaultValue={today} style={{ maxWidth: 160 }} />
              <SubmitButton pending="…">{d.kind === "oldim" ? "To'ladim" : "Qaytardi"}</SubmitButton>
            </form>
            {hist.length ? (
              <div className="small muted" style={{ marginTop: 8 }}>{hist.map((p) => `${humanDate(p.pay_date)}: ${money(p.amount, d.currency)}`).join(" · ")}</div>
            ) : null}
            <form action={setDebtClosed} style={{ marginTop: 8 }}>
              <input type="hidden" name="id" value={d.id} />
              <input type="hidden" name="back" value={BACK} />
              <button className="ghost" type="submit">Yopilgan deb belgilash</button>
            </form>
          </div>
        );
      })}
    </>
  );
}
