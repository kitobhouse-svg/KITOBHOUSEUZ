import Shell from "@/components/Shell";
import MoliyaTabs from "@/components/fin/MoliyaTabs";
import SubmitButton from "@/components/SubmitButton";
import { humanDate, todayTashkent } from "@/lib/personal";
import {
  ACCOUNT_KINDS,
  daysBetween,
  fmt,
  getAccounts,
  getChecks,
  getTransfers,
  getUsdRate,
  money,
  toUzs,
  type Account,
  type BalanceCheck,
  type Transfer,
} from "@/lib/finance";
import { addAccount, addTransfer, checkBalance, removeTransfer, updateAccount } from "@/app/moliya/actions";
import Ico from "@/components/Ico";

export const dynamic = "force-dynamic";

type SP = { ok?: string; xato?: string };
const BACK = "/moliya/hisoblar";

export default async function HisoblarPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const today = todayTashkent();
  let accounts: Account[] = [];
  let transfers: Transfer[] = [];
  let checks: BalanceCheck[] = [];
  let rate: number | null = null;
  let err: string | null = null;
  try {
    const r = await Promise.all([getAccounts(true), getTransfers(null, null, 30), getChecks(20), getUsdRate()]);
    [accounts, transfers, checks] = [r[0], r[1], r[2]];
    rate = r[3].rate;
  } catch (e) {
    err = (e as Error).message;
  }
  const active = accounts.filter((a) => !a.is_archived);
  const archived = accounts.filter((a) => a.is_archived);
  const byId = new Map(accounts.map((a) => [a.id, a]));
  const total = active.reduce((s, a) => s + toUzs(a.balance, a.currency, rate), 0);

  return (
    <Shell active="moliya">
      <h1 className="ptitle"><Ico e="💳" size={44} /> Hisoblar</h1>
      <p className="sub">Naqd pul, kartalar va valyuta. Qoldiq = boshlang&apos;ich qoldiq + kirim − chiqim ± o&apos;tkazmalar ± qarzlar.</p>
      <MoliyaTabs active="hisoblar" ok={sp.ok} xato={sp.xato} />
      {err ? <div className="notice small" style={{ marginBottom: 14 }}>⚠️ {err}</div> : null}

      <div className="card">
        <div className="spread" style={{ alignItems: "baseline" }}>
          <h2>Jami: {fmt(total)} so&apos;m</h2>
          {rate ? <span className="small muted">1 $ = {fmt(rate)} so&apos;m</span> : null}
        </div>
        {active.map((a) => (
          <details key={a.id} className="accrow">
            <summary>
              <span className="spread" style={{ display: "inline-flex", width: "calc(100% - 20px)" }}>
                <span>{a.icon} {a.name} <span className="small muted">· {ACCOUNT_KINDS.find((k) => k.key === a.kind)?.label}</span></span>
                <b style={{ color: a.balance < 0 ? "var(--err)" : undefined }}>{money(a.balance, a.currency)}</b>
              </span>
            </summary>
            <div className="small muted" style={{ margin: "6px 0" }}>
              Boshlang&apos;ich qoldiq {money(a.opening_balance, a.currency)} ({humanDate(a.opening_date)}) ·{" "}
              {a.last_checked_on ? `oxirgi tekshiruv ${humanDate(a.last_checked_on)}` : "hali tekshirilmagan"}
            </div>
            <AccountForm a={a} />
          </details>
        ))}
        {archived.length ? (
          <details style={{ marginTop: 12 }}>
            <summary className="small muted">Arxivdagi hisoblar ({archived.length})</summary>
            {archived.map((a) => (
              <details key={a.id} className="accrow">
                <summary>{a.icon} {a.name} · {money(a.balance, a.currency)}</summary>
                <AccountForm a={a} />
              </details>
            ))}
          </details>
        ) : null}
      </div>

      <div className="two" style={{ marginTop: 14 }}>
        <form action={checkBalance} className="card stack" id="tekshiruv">
          <input type="hidden" name="back" value={BACK} />
          <h2 style={{ margin: 0 }}>🔎 Qoldiqni tekshirish</h2>
          <p className="small muted" style={{ margin: 0 }}>
            Haftada bir marta: hamyondagi naqd va karta ilovasidagi qoldiqni yozing. Tizim hisob-kitob bilan solishtiradi, unutilgan xarajatlar shu yerda chiqadi.
          </p>
          <div className="fields">
            <div>
              <label>Hisob</label>
              <select name="account_id">
                {active.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} (tizimda {money(a.balance, a.currency)}{a.last_checked_on && daysBetween(a.last_checked_on, today) <= 7 ? ", tekshirilgan" : ""})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label>Haqiqiy qoldiq</label>
              <input name="actual_balance" inputMode="decimal" required placeholder="masalan 2 350 000" autoComplete="off" />
            </div>
          </div>
          <label className="check"><input type="checkbox" name="adjust" /> Farq bo&apos;lsa, uni tuzatish yozuvi qilib qo&apos;shish</label>
          <SubmitButton pending="Tekshirilmoqda…">Solishtirish</SubmitButton>
        </form>

        <form action={addTransfer} className="card stack mt0">
          <input type="hidden" name="back" value={BACK} />
          <h2 style={{ margin: 0 }}>↔ Hisoblar orasida o&apos;tkazma</h2>
          <p className="small muted" style={{ margin: 0 }}>Kartadan naqd yechish, kartaga pul solish, dollar sotib olish. Bu kirim ham, chiqim ham emas.</p>
          <div className="fields">
            <div>
              <label>Qayerdan</label>
              <select name="from_account_id" defaultValue={String(active.find((a) => a.kind === "karta")?.id ?? active[0]?.id ?? "")}>
                {active.map((a) => <option key={a.id} value={a.id}>{a.icon} {a.name}</option>)}
              </select>
            </div>
            <div>
              <label>Qayerga</label>
              <select name="to_account_id" defaultValue={String(active.find((a) => a.kind === "naqd")?.id ?? active[1]?.id ?? "")}>
                {active.map((a) => <option key={a.id} value={a.id}>{a.icon} {a.name}</option>)}
              </select>
            </div>
            <div>
              <label>Summa</label>
              <input name="amount" inputMode="decimal" required autoComplete="off" />
            </div>
            <div>
              <label>Tushgan summa (faqat valyuta almashsa)</label>
              <input name="to_amount" inputMode="decimal" placeholder="masalan 100 ($)" autoComplete="off" />
            </div>
            <div>
              <label>Sana</label>
              <input name="transfer_date" type="date" defaultValue={today} />
            </div>
            <div>
              <label>Izoh</label>
              <input name="note" autoComplete="off" placeholder="ixtiyoriy" />
            </div>
          </div>
          <SubmitButton pending="Saqlanmoqda…">O&apos;tkazmani yozish</SubmitButton>
        </form>
      </div>

      <details className="card" style={{ marginTop: 14 }}>
        <summary>＋ Yangi hisob qo&apos;shish</summary>
        <div style={{ marginTop: 12 }}>
          <AccountForm />
        </div>
      </details>

      {transfers.length ? (
        <div className="card" style={{ marginTop: 14, padding: 0 }}>
          <h2 style={{ padding: "14px 16px 0" }}>Oxirgi o&apos;tkazmalar</h2>
          {transfers.map((t) => {
            const a = byId.get(t.from_account_id);
            const b = byId.get(t.to_account_id);
            return (
              <div key={t.id} className="spread entry">
                <span>
                  <b>{money(t.amount, a?.currency)}</b> {a?.name} → {b?.name}
                  {t.to_amount ? <span className="muted"> ({money(t.to_amount, b?.currency)})</span> : null}
                  <span className="small muted"> · {humanDate(t.transfer_date)}{t.note ? ` · ${t.note}` : ""}</span>
                </span>
                <form action={removeTransfer}>
                  <input type="hidden" name="id" value={t.id} />
                  <input type="hidden" name="back" value={BACK} />
                  <button className="icon" title="O'chirish" type="submit">✕</button>
                </form>
              </div>
            );
          })}
        </div>
      ) : null}

      {checks.length ? (
        <div className="card" style={{ marginTop: 14, padding: 0 }}>
          <h2 style={{ padding: "14px 16px 0" }}>Tekshiruvlar tarixi</h2>
          {checks.map((c) => {
            const a = byId.get(c.account_id);
            const diff = c.expected_balance === null ? 0 : c.actual_balance - c.expected_balance;
            return (
              <div key={c.id} className="spread entry small">
                <span>{humanDate(c.checked_on)} · {a?.name}: haqiqiy {money(c.actual_balance, a?.currency)}</span>
                <span style={{ color: diff === 0 ? "var(--ok)" : "var(--warn)" }}>{diff === 0 ? "to'g'ri ✅" : `farq ${diff > 0 ? "+" : "−"}${fmt(Math.abs(diff))}`}</span>
              </div>
            );
          })}
        </div>
      ) : null}
    </Shell>
  );
}

function AccountForm({ a }: { a?: Account }) {
  return (
    <form action={a ? updateAccount : addAccount} className="stack">
      <input type="hidden" name="back" value={BACK} />
      {a ? <input type="hidden" name="id" value={a.id} /> : null}
      <div className="fields">
        <div>
          <label>Nomi</label>
          <input name="name" required defaultValue={a?.name} placeholder="masalan Humo karta" />
        </div>
        <div>
          <label>Turi</label>
          <select name="kind" defaultValue={a?.kind ?? "karta"}>
            {ACCOUNT_KINDS.map((k) => <option key={k.key} value={k.key}>{k.icon} {k.label}</option>)}
          </select>
        </div>
        <div>
          <label>Valyuta</label>
          <select name="currency" defaultValue={a?.currency ?? "UZS"}>
            <option value="UZS">So&apos;m</option>
            <option value="USD">Dollar ($)</option>
          </select>
        </div>
        <div>
          <label>Boshlang&apos;ich qoldiq</label>
          <input name="opening_balance" inputMode="decimal" defaultValue={a ? String(a.opening_balance) : ""} placeholder="hozir hisobda qancha bor" />
        </div>
        <div>
          <label>Qaysi sanadagi qoldiq</label>
          <input name="opening_date" type="date" defaultValue={a?.opening_date ?? todayTashkent()} />
        </div>
        <div>
          <label>Belgi</label>
          <input name="icon" defaultValue={a?.icon} placeholder="💳" maxLength={8} />
        </div>
      </div>
      <div className="row">
        {a ? <label className="check"><input type="checkbox" name="is_archived" defaultChecked={a.is_archived} /> Arxivga (yopilgan hisob)</label> : null}
        <SubmitButton pending="Saqlanmoqda…">{a ? "Saqlash" : "Hisob qo'shish"}</SubmitButton>
      </div>
    </form>
  );
}
