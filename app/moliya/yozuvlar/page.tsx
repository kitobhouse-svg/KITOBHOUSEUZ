import Link from "next/link";
import Shell from "@/components/Shell";
import MoliyaTabs from "@/components/fin/MoliyaTabs";
import EntryForm from "@/components/fin/EntryForm";
import { PERIODS, addDays, getFinance, humanDate, monthLabel, periodRange, todayTashkent, type FinanceEntry, type Period } from "@/lib/personal";
import {
  accCurrencyMap,
  entryUzs,
  fmt,
  getAccounts,
  getCategories,
  getEntry,
  getTransfers,
  getUsdRate,
  makeGroupOf,
  money,
  totals,
  type Account,
  type Category,
  type Transfer,
} from "@/lib/finance";
import { removeEntry } from "@/app/moliya/actions";
import Ico from "@/components/Ico";

export const dynamic = "force-dynamic";

type SP = { davr?: string; sana?: string; hisob?: string; tur?: string; toifa?: string; tahrir?: string; ok?: string; xato?: string };

export default async function YozuvlarPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const today = todayTashkent();
  const davr = (PERIODS.some((p) => p.key === sp.davr) ? sp.davr : "oy") as Period;
  const sana = sp.sana && /^\d{4}-\d{2}-\d{2}$/.test(sp.sana) ? sp.sana : today;
  const r = periodRange(davr, sana);
  const hisob = Number(sp.hisob) || null;
  const tur = sp.tur === "kirim" || sp.tur === "chiqim" ? sp.tur : null;
  const toifa = sp.toifa?.slice(0, 60) || null;
  const qs = (o: Record<string, string | number | null | undefined>) => {
    const p = new URLSearchParams();
    const all = { davr, sana, hisob, tur, toifa, ...o };
    for (const [k, v] of Object.entries(all)) if (v !== null && v !== undefined && v !== "") p.set(k, String(v));
    return `/moliya/yozuvlar?${p.toString()}`;
  };
  const self = qs({});

  let all: FinanceEntry[] = [];
  let accounts: Account[] = [];
  let cats: Category[] = [];
  let transfers: Transfer[] = [];
  let editing: FinanceEntry | null = null;
  let rate: number | null = null;
  let err: string | null = null;
  try {
    const res = await Promise.all([
      getFinance(r.from, r.to),
      getAccounts(true),
      getCategories(true),
      getTransfers(r.from, r.to),
      getUsdRate(),
      sp.tahrir ? getEntry(Number(sp.tahrir)) : Promise.resolve(null),
    ]);
    [all, accounts, cats, transfers] = [res[0], res[1], res[2], res[3]];
    rate = res[4].rate;
    editing = res[5];
  } catch (e) {
    err = (e as Error).message;
  }
  const groupOf = makeGroupOf(cats);
  const accCur = accCurrencyMap(accounts);
  const accById = new Map(accounts.map((a) => [a.id, a]));
  const entries = all.filter(
    (e) => (!hisob || e.account_id === hisob) && (!tur || e.type === tur) && (!toifa || e.category === toifa || groupOf(e.type, e.category) === toifa),
  );
  const tr = transfers.filter((t) => !hisob || t.from_account_id === hisob || t.to_account_id === hisob);
  const s = totals(entries, accCur, rate);

  // Grafik
  let buckets: { key: string; label: string; inc: number; exp: number }[] = [];
  if (davr === "hafta" || davr === "oy") {
    for (let d = r.from!; d <= r.to!; d = addDays(d, 1)) buckets.push({ key: d, label: String(Number(d.slice(8))), inc: 0, exp: 0 });
    for (const e of entries) {
      const b = buckets.find((x) => x.key === e.entry_date);
      if (b) e.type === "kirim" ? (b.inc += entryUzs(e, accCur, rate)) : (b.exp += entryUzs(e, accCur, rate));
    }
  } else if (davr === "yil" || davr === "hammasi") {
    const map = new Map<string, { inc: number; exp: number }>();
    for (const e of entries) {
      const k = e.entry_date.slice(0, 7);
      const v = map.get(k) ?? { inc: 0, exp: 0 };
      e.type === "kirim" ? (v.inc += entryUzs(e, accCur, rate)) : (v.exp += entryUzs(e, accCur, rate));
      map.set(k, v);
    }
    buckets = [...map.entries()].sort().map(([k, v]) => ({ key: k, label: monthLabel(k).slice(0, 3), ...v }));
  }
  const maxBar = Math.max(1, ...buckets.map((b) => Math.max(b.inc, b.exp)));

  // Guruhlar bo'yicha
  const groupSums = (type: "kirim" | "chiqim") => {
    const m = new Map<string, number>();
    for (const e of entries) if (e.type === type) m.set(groupOf(type, e.category), (m.get(groupOf(type, e.category)) ?? 0) + entryUzs(e, accCur, rate));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };

  // Kunlar bo'yicha (yozuvlar + o'tkazmalar)
  const days = new Map<string, { entries: FinanceEntry[]; transfers: Transfer[] }>();
  for (const e of entries) {
    const d = days.get(e.entry_date) ?? { entries: [], transfers: [] };
    d.entries.push(e);
    days.set(e.entry_date, d);
  }
  if (!tur && !toifa)
    for (const t of tr) {
      const d = days.get(t.transfer_date) ?? { entries: [], transfers: [] };
      d.transfers.push(t);
      days.set(t.transfer_date, d);
    }
  const dayKeys = [...days.keys()].sort().reverse();

  return (
    <Shell active="moliya">
      <h1 className="ptitle"><Ico e="📝" size={44} /> Yozuvlar</h1>
      <p className="sub">Barcha kirim, chiqim va o&apos;tkazmalar. Davr, hisob yoki toifa bo&apos;yicha saralang.</p>
      <MoliyaTabs active="yozuvlar" ok={sp.ok} xato={sp.xato} />
      {err ? <div className="notice small" style={{ marginBottom: 14 }}>⚠️ {err}</div> : null}

      {editing ? (
        <>
          <EntryForm accounts={accounts} cats={cats} back={self} entry={editing} title={`✎ Yozuvni tahrirlash (${humanDate(editing.entry_date)})`} />
          <p className="small" style={{ marginTop: -6 }}><Link href={self.replace(/&?tahrir=\d+/, "")}><u>Bekor qilish</u></Link></p>
        </>
      ) : null}

      <div className="spread" style={{ alignItems: "center", marginBottom: 12 }}>
        <div className="seg links">
          {PERIODS.map((p) => (
            <Link key={p.key} href={qs({ davr: p.key, tahrir: null })} className={p.key === davr ? "on" : ""}>{p.label}</Link>
          ))}
        </div>
        {davr !== "hammasi" ? (
          <div className="row">
            <Link className="btn ghost" href={qs({ sana: r.prev })}>‹</Link>
            <b>{r.label}</b>
            <Link className="btn ghost" href={qs({ sana: r.next })}>›</Link>
            {sana !== today ? <Link className="small muted" href={qs({ sana: today })}>bugunga</Link> : null}
          </div>
        ) : <b>{r.label}</b>}
      </div>

      <form className="row filters" action="/moliya/yozuvlar" style={{ marginBottom: 12 }}>
        <input type="hidden" name="davr" value={davr} />
        <input type="hidden" name="sana" value={sana} />
        <select name="hisob" defaultValue={hisob ? String(hisob) : ""}>
          <option value="">Barcha hisoblar</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.icon} {a.name}</option>)}
        </select>
        <select name="tur" defaultValue={tur ?? ""}>
          <option value="">Kirim va chiqim</option>
          <option value="chiqim">Faqat chiqim</option>
          <option value="kirim">Faqat kirim</option>
        </select>
        <select name="toifa" defaultValue={toifa ?? ""}>
          <option value="">Barcha toifalar</option>
          {cats.filter((c) => !c.parent_id).map((g) => <option key={g.id} value={g.name}>{g.type === "kirim" ? "➕ " : ""}{g.name}</option>)}
        </select>
        <button className="ghost" type="submit">Saralash</button>
        {hisob || tur || toifa ? <Link className="small muted" href={`/moliya/yozuvlar?davr=${davr}&sana=${sana}`}>tozalash</Link> : null}
      </form>

      <div className="kpis">
        <div className="card"><div className="muted small">Kirim</div><div className="kv" style={{ color: "var(--ok)" }}>{fmt(s.income)}</div></div>
        <div className="card"><div className="muted small">Chiqim</div><div className="kv" style={{ color: "var(--err)" }}>{fmt(s.expense)}</div></div>
        <div className="card"><div className="muted small">Farq</div><div className="kv">{fmt(s.balance)}</div></div>
        <div className="card"><div className="muted small">Yozuvlar</div><div className="kv">{entries.length}</div><div className="small muted">{tr.length ? `+ ${tr.length} o'tkazma` : "so'mda hisoblangan"}</div></div>
      </div>

      {buckets.length > 1 ? (
        <div className="card" style={{ marginTop: 14 }}>
          <div className="spread small muted" style={{ marginBottom: 8 }}>
            <span>{davr === "yil" || davr === "hammasi" ? "Oylar bo'yicha" : "Kunlar bo'yicha"}</span>
            <span><span className="dot ok" /> kirim <span className="dot err" /> chiqim</span>
          </div>
          <div className="bars">
            {buckets.map((b) => (
              <div className="bar" key={b.key} title={`${b.key}: kirim ${fmt(b.inc)}, chiqim ${fmt(b.exp)}`}>
                <div className="pair">
                  <div className="fill" style={{ height: `${(b.inc / maxBar) * 100}%`, background: "var(--ok)" }} />
                  <div className="fill" style={{ height: `${(b.exp / maxBar) * 100}%`, background: "var(--err)" }} />
                </div>
                <div className="lbl">{b.label}</div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="two" style={{ marginTop: 14 }}>
        <div className="card">
          <h2>Chiqim guruhlari</h2>
          <CatList cats={groupSums("chiqim")} total={s.expense} color="var(--err)" link={(k) => qs({ toifa: k, tur: "chiqim" })} />
        </div>
        <div className="card mt0">
          <h2>Kirim manbalari</h2>
          <CatList cats={groupSums("kirim")} total={s.income} color="var(--ok)" link={(k) => qs({ toifa: k, tur: "kirim" })} />
        </div>
      </div>

      <div className="spread" style={{ marginTop: 26, alignItems: "center" }}>
        <h2 style={{ margin: 0 }}>Ro&apos;yxat · {r.label}</h2>
        <a className="small muted" href={`/moliya/export?from=${r.from ?? ""}&to=${r.to ?? ""}`}><u>CSV yuklab olish</u></a>
      </div>
      <div className="card" style={{ padding: 0, marginTop: 10 }}>
        {dayKeys.length === 0 ? <div style={{ padding: 16 }} className="muted">Bu davrda yozuv yo&apos;q.</div> : null}
        {dayKeys.map((d) => {
          const v = days.get(d)!;
          const ds = totals(v.entries, accCur, rate);
          return (
            <div key={d} className="dayblock">
              <div className="spread dayhead small">
                <b>{humanDate(d)}{d === today ? " · bugun" : ""}</b>
                <span className="muted">+{fmt(ds.income)} / −{fmt(ds.expense)}</span>
              </div>
              {v.entries.map((e) => {
                const a = e.account_id ? accById.get(e.account_id) : undefined;
                return (
                  <div key={e.id} className="spread entry">
                    <div>
                      <b style={{ color: e.type === "kirim" ? "var(--ok)" : "var(--err)" }}>
                        {e.type === "kirim" ? "+" : "−"}{money(e.amount, a?.currency)}
                      </b>{" "}
                      <span className="badge">{e.category}</span>
                      {a ? <span className="small muted"> · {a.name}</span> : null}
                      {e.note ? <span className="small muted"> · {e.note}</span> : null}
                      {e.source && e.source !== "sayt" ? <span className="small muted"> · {e.source}</span> : null}
                    </div>
                    <div className="row" style={{ gap: 2 }}>
                      <Link className="icon" href={qs({ tahrir: e.id })} title="Tahrirlash">✎</Link>
                      <form action={removeEntry}>
                        <input type="hidden" name="id" value={e.id} />
                        <input type="hidden" name="back" value={self} />
                        <button className="icon" title="O'chirish" type="submit">✕</button>
                      </form>
                    </div>
                  </div>
                );
              })}
              {v.transfers.map((t) => {
                const a = accById.get(t.from_account_id);
                const b = accById.get(t.to_account_id);
                return (
                  <div key={`t${t.id}`} className="spread entry">
                    <div>
                      <b className="muted">↔ {money(t.amount, a?.currency)}</b> <span className="small muted">{a?.name} → {b?.name}{t.to_amount ? ` (${money(t.to_amount, b?.currency)})` : ""}{t.note ? ` · ${t.note}` : ""}</span>
                    </div>
                    <Link className="small muted" href="/moliya/hisoblar">o&apos;tkazma</Link>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </Shell>
  );
}

function CatList({ cats, total, color, link }: { cats: [string, number][]; total: number; color: string; link: (k: string) => string }) {
  if (!cats.length) return <div className="small muted">Yozuv yo&apos;q.</div>;
  return (
    <div className="hlist">
      {cats.map(([k, v]) => (
        <Link className="hrow" key={k} href={link(k)} style={{ display: "block" }}>
          <div className="spread small">
            <span>{k}</span>
            <span><b>{fmt(v)}</b> <span className="muted">· {Math.round((v / Math.max(1, total)) * 100)}%</span></span>
          </div>
          <div className="htrack"><div className="hfill" style={{ width: `${(v / Math.max(1, total)) * 100}%`, background: color }} /></div>
        </Link>
      ))}
    </div>
  );
}
