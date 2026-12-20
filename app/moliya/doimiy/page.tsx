import Shell from "@/components/Shell";
import MoliyaTabs from "@/components/fin/MoliyaTabs";
import SubmitButton from "@/components/SubmitButton";
import { humanDate, todayTashkent } from "@/lib/personal";
import {
  FREQUENCIES,
  catTree,
  daysBetween,
  fmt,
  getAccounts,
  getCategories,
  getRecurring,
  getUsdRate,
  money,
  toUzs,
  type Account,
  type Category,
  type Recurring,
} from "@/lib/finance";
import { addRecurring, markRecurring, removeRecurring, toggleRecurring, updateRecurring } from "@/app/moliya/actions";
import Ico from "@/components/Ico";

export const dynamic = "force-dynamic";

type SP = { ok?: string; xato?: string };
const BACK = "/moliya/doimiy";

export default async function DoimiyPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const today = todayTashkent();
  let list: Recurring[] = [];
  let accounts: Account[] = [];
  let cats: Category[] = [];
  let rate: number | null = null;
  let err: string | null = null;
  try {
    const r = await Promise.all([getRecurring(true), getAccounts(), getCategories(), getUsdRate()]);
    [list, accounts, cats] = [r[0], r[1], r[2]];
    rate = r[3].rate;
  } catch (e) {
    err = (e as Error).message;
  }
  const accById = new Map(accounts.map((a) => [a.id, a]));
  const curOf = (r: Recurring) => (r.account_id ? accById.get(r.account_id)?.currency ?? "UZS" : "UZS");
  const monthly = (type: "kirim" | "chiqim") =>
    list
      .filter((r) => r.is_active && r.type === type)
      .reduce((s, r) => s + toUzs(r.amount, curOf(r), rate) * (FREQUENCIES.find((f) => f.key === r.frequency)?.perMonth ?? 1), 0);
  const inc = monthly("kirim");
  const exp = monthly("chiqim");
  const active = list.filter((r) => r.is_active);
  const paused = list.filter((r) => !r.is_active);

  return (
    <Shell active="moliya">
      <h1 className="ptitle"><Ico e="🔁" size={44} /> Doimiy to&apos;lovlar va daromadlar</h1>
      <p className="sub">Ijara, kommunal, internet, obunalar, oylik daromad. Sanasi kelganda «To&apos;landi» / «Tushdi» bosilsa, yozuv o&apos;zi qo&apos;shiladi.</p>
      <MoliyaTabs active="doimiy" ok={sp.ok} xato={sp.xato} />
      {err ? <div className="notice small" style={{ marginBottom: 14 }}>⚠️ {err}</div> : null}

      <div className="kpis">
        <div className="card"><div className="muted small">Oylik doimiy daromad</div><div className="kv" style={{ color: "var(--ok)" }}>{fmt(inc)}</div></div>
        <div className="card"><div className="muted small">Oylik majburiyatlar</div><div className="kv" style={{ color: "var(--err)" }}>{fmt(exp)}</div></div>
        <div className="card">
          <div className="muted small">Majburiyat ulushi</div>
          <div className="kv" style={{ color: inc && exp / inc > 0.5 ? "var(--err)" : undefined }}>{inc ? `${Math.round((exp / inc) * 100)}%` : "—"}</div>
          <div className="small muted">daromaddan · 50% dan oshmasin</div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 14, padding: 0 }}>
        {active.length === 0 ? <div style={{ padding: 16 }} className="muted small">Hali doimiy to&apos;lov yo&apos;q. Pastdan qo&apos;shing.</div> : null}
        {active.map((r) => {
          const d = daysBetween(today, r.next_date);
          return (
            <div key={r.id} className="dayblock" style={{ padding: "12px 16px" }}>
              <div className="spread" style={{ alignItems: "center" }}>
                <span>
                  {r.type === "kirim" ? "➕" : "➖"} <b>{r.name}</b> · {money(r.amount, curOf(r))}{" "}
                  <span className="small muted">· {FREQUENCIES.find((f) => f.key === r.frequency)?.label.toLowerCase()} · {r.category}{r.account_id ? ` · ${accById.get(r.account_id)?.name ?? ""}` : ""}</span>
                </span>
                <span className={`badge ${d < 0 ? "err" : d <= 3 ? "warn" : ""}`}>
                  {humanDate(r.next_date)} · {d < 0 ? `${-d} kun o'tdi` : d === 0 ? "bugun" : `${d} kun`}
                </span>
              </div>
              <div className="row" style={{ marginTop: 8 }}>
                <form action={markRecurring} className="row" style={{ gap: 6 }}>
                  <input type="hidden" name="id" value={r.id} />
                  <input type="hidden" name="back" value={BACK} />
                  <input name="amount" inputMode="decimal" placeholder={`${fmt(r.amount)} (boshqa summa bo'lsa)`} style={{ maxWidth: 200 }} autoComplete="off" />
                  <SubmitButton pending="…">{r.type === "kirim" ? "Tushdi" : "To'landi"}</SubmitButton>
                </form>
                <form action={markRecurring}>
                  <input type="hidden" name="id" value={r.id} />
                  <input type="hidden" name="skip" value="1" />
                  <input type="hidden" name="back" value={BACK} />
                  <button className="ghost" type="submit" title="Bu safar yozuvsiz keyingi sanaga o'tkazish">O&apos;tkazib yuborish</button>
                </form>
              </div>
              <details style={{ marginTop: 8 }}>
                <summary className="small muted">tahrirlash</summary>
                <form action={updateRecurring} className="row" style={{ marginTop: 8 }}>
                  <input type="hidden" name="id" value={r.id} />
                  <input type="hidden" name="back" value={BACK} />
                  <input name="amount" inputMode="decimal" defaultValue={String(r.amount)} style={{ maxWidth: 150 }} />
                  <input name="next_date" type="date" defaultValue={r.next_date} style={{ maxWidth: 170 }} />
                  <AccountSelect accounts={accounts} value={r.account_id} />
                  <CategorySelect cats={cats} type={r.type} value={r.category} />
                  <button className="ghost" type="submit">Saqlash</button>
                </form>
                <div className="row" style={{ marginTop: 8 }}>
                  <form action={toggleRecurring}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="active" value="0" />
                    <input type="hidden" name="back" value={BACK} />
                    <button className="ghost" type="submit">To&apos;xtatish</button>
                  </form>
                  <form action={removeRecurring}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="back" value={BACK} />
                    <button className="danger" type="submit">O&apos;chirish</button>
                  </form>
                </div>
              </details>
            </div>
          );
        })}
      </div>

      <details className="card" style={{ marginTop: 14 }} open={list.length === 0}>
        <summary>＋ Yangi doimiy to&apos;lov yoki daromad</summary>
        <form action={addRecurring} className="stack" style={{ marginTop: 12 }}>
          <input type="hidden" name="back" value={BACK} />
          <div className="seg">
            <label><input type="radio" name="type" value="chiqim" defaultChecked /> <span>➖ To&apos;lov</span></label>
            <label><input type="radio" name="type" value="kirim" /> <span>➕ Daromad</span></label>
          </div>
          <div className="fields">
            <div><label>Nomi</label><input name="name" required placeholder="masalan Kvartira ijarasi" /></div>
            <div><label>Summa</label><input name="amount" inputMode="decimal" required /></div>
            <div>
              <label>Qanchada bir</label>
              <select name="frequency" defaultValue="oylik">{FREQUENCIES.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}</select>
            </div>
            <div><label>Keyingi sana</label><input name="next_date" type="date" required defaultValue={today} /></div>
            <div><label>Toifa</label><CategorySelect cats={cats} value="Ijara" /></div>
            <div><label>Hisob</label><AccountSelect accounts={accounts} value={accounts[0]?.id ?? null} /></div>
          </div>
          <div><label>Izoh</label><input name="note" placeholder="ixtiyoriy" /></div>
          <SubmitButton pending="Saqlanmoqda…">Qo&apos;shish</SubmitButton>
        </form>
      </details>

      {paused.length ? (
        <details className="card" style={{ marginTop: 14 }}>
          <summary>To&apos;xtatilganlar ({paused.length})</summary>
          {paused.map((r) => (
            <div key={r.id} className="spread lrow" style={{ alignItems: "center" }}>
              <span>{r.name} · {money(r.amount, curOf(r))}</span>
              <form action={toggleRecurring}>
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="active" value="1" />
                <input type="hidden" name="back" value={BACK} />
                <button className="ghost" type="submit">Qayta yoqish</button>
              </form>
            </div>
          ))}
        </details>
      ) : null}
    </Shell>
  );
}

function AccountSelect({ accounts, value }: { accounts: Account[]; value: number | null }) {
  return (
    <select name="account_id" defaultValue={value ? String(value) : ""} style={{ maxWidth: 200 }}>
      {accounts.map((a) => <option key={a.id} value={a.id}>{a.icon} {a.name}</option>)}
      <option value="">— hisobsiz</option>
    </select>
  );
}

function CategorySelect({ cats, value, type }: { cats: Category[]; value: string; type?: "kirim" | "chiqim" }) {
  const types: ("chiqim" | "kirim")[] = type ? [type] : ["chiqim", "kirim"];
  return (
    <select name="category" defaultValue={value} style={{ maxWidth: 220 }}>
      {types.map((t) =>
        catTree(cats, t).map(({ group, children }) => (
          <optgroup key={group.id} label={`${t === "kirim" ? "➕ " : ""}${group.name}`}>
            {children.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
            <option value={group.name}>{group.name} (umumiy)</option>
          </optgroup>
        )),
      )}
    </select>
  );
}
