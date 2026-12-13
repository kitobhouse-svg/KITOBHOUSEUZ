import Link from "next/link";
import Shell from "@/components/Shell";
import SummaryBox from "@/components/SummaryBox";
import SubmitButton from "@/components/SubmitButton";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PERIODS,
  addDays,
  getFinance,
  getSummaries,
  humanDate,
  monthLabel,
  periodRange,
  sumBy,
  todayTashkent,
  type AiSummary,
  type FinanceEntry,
  type Period,
} from "@/lib/personal";
import { addFinanceEntry, deleteFinanceEntry, summarizeFinance } from "@/app/personal-actions";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const fmt = (n: number) => new Intl.NumberFormat("ru-RU").format(Math.round(n));

type SP = { davr?: string; sana?: string; ok?: string; xato?: string; xulosa?: string; aixato?: string; tg?: string };

export default async function MoliyaPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const today = todayTashkent();
  const davr = (PERIODS.some((p) => p.key === sp.davr) ? sp.davr : "oy") as Period;
  const sana = sp.sana && /^\d{4}-\d{2}-\d{2}$/.test(sp.sana) ? sp.sana : today;
  const r = periodRange(davr, sana);
  const self = `/moliya?davr=${davr}&sana=${sana}`;

  let entries: FinanceEntry[] = [];
  let todayEntries: FinanceEntry[] = [];
  let summaries: AiSummary[] = [];
  let err: string | null = null;
  try {
    [entries, todayEntries, summaries] = await Promise.all([getFinance(r.from, r.to), getFinance(today, today), getSummaries("moliya")]);
  } catch (e) {
    err = (e as Error).message;
  }
  const s = sumBy(entries);
  const t = sumBy(todayEntries);

  // Kunlik / oylik ustunlar
  let buckets: { key: string; label: string; inc: number; exp: number }[] = [];
  if (davr === "hafta" || davr === "oy") {
    for (let d = r.from!; d <= r.to!; d = addDays(d, 1)) buckets.push({ key: d, label: String(Number(d.slice(8))), inc: 0, exp: 0 });
    for (const e of entries) {
      const b = buckets.find((x) => x.key === e.entry_date);
      if (b) e.type === "kirim" ? (b.inc += e.amount) : (b.exp += e.amount);
    }
  } else if (davr === "yil" || davr === "hammasi") {
    const map = new Map<string, { inc: number; exp: number }>();
    for (const e of entries) {
      const k = e.entry_date.slice(0, 7);
      const v = map.get(k) ?? { inc: 0, exp: 0 };
      e.type === "kirim" ? (v.inc += e.amount) : (v.exp += e.amount);
      map.set(k, v);
    }
    buckets = [...map.entries()].sort().map(([k, v]) => ({ key: k, label: monthLabel(k).slice(0, 3), ...v }));
  }
  const maxBar = Math.max(1, ...buckets.map((b) => Math.max(b.inc, b.exp)));
  const days = davr === "kun" ? 1 : r.from && r.to ? Math.min(Math.round((Date.parse(r.to <= today ? r.to : today) - Date.parse(r.from)) / 864e5) + 1, 366) : new Set(entries.map((e) => e.entry_date)).size || 1;
  const savingRate = s.income > 0 ? Math.round((s.balance / s.income) * 100) : null;

  // Yozuvlarni kun bo'yicha guruhlash
  const byDay = new Map<string, FinanceEntry[]>();
  for (const e of entries) byDay.set(e.entry_date, [...(byDay.get(e.entry_date) ?? []), e]);

  return (
    <Shell active="moliya">
      <h1>💰 Shaxsiy moliya</h1>
      <p className="sub">Kunlik kirim va chiqimlaringiz. Faqat siz ko&apos;rasiz (sayt paroli bilan).</p>
      {err ? <div className="notice small" style={{ marginBottom: 14 }}>⚠️ {err}</div> : null}

      <form action={addFinanceEntry} className="card stack" style={{ marginBottom: 14 }}>
        <input type="hidden" name="back" value={self} />
        <div className="spread" style={{ alignItems: "center" }}>
          <h2 style={{ margin: 0 }}>＋ Tez yozish</h2>
          <div className="seg">
            <label><input type="radio" name="type" value="chiqim" defaultChecked /> <span>➖ Chiqim</span></label>
            <label><input type="radio" name="type" value="kirim" /> <span>➕ Kirim</span></label>
          </div>
        </div>
        <div className="fields">
          <div>
            <label>Summa (so&apos;m)</label>
            <input name="amount" inputMode="numeric" placeholder="masalan 45 000" required autoComplete="off" />
          </div>
          <div>
            <label>Toifa</label>
            <input name="category" list="fin-cats" placeholder="Oziq-ovqat" autoComplete="off" />
            <datalist id="fin-cats">
              {[...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES.filter((c) => !EXPENSE_CATEGORIES.includes(c))].map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <div>
            <label>Sana</label>
            <input name="entry_date" type="date" defaultValue={today} max={addDays(today, 1)} />
          </div>
        </div>
        <div className="row" style={{ alignItems: "flex-end" }}>
          <div style={{ flex: 1, minWidth: 200 }}>
            <label>Izoh (ixtiyoriy)</label>
            <input name="note" placeholder="nima uchun, kimga" autoComplete="off" />
          </div>
          <SubmitButton pending="Saqlanmoqda…">Saqlash</SubmitButton>
        </div>
        {sp.ok ? <div className="small muted">{sp.ok === "kirim" ? "Kirim" : "Chiqim"} yozildi ✅</div> : null}
        {sp.xato === "summa" ? <div className="small" style={{ color: "var(--err)" }}>Summani to&apos;g&apos;ri kiriting.</div> : null}
      </form>

      <div className="card small" style={{ marginBottom: 14 }}>
        <b>Bugun ({humanDate(today)}):</b> kirim {fmt(t.income)} so&apos;m · chiqim {fmt(t.expense)} so&apos;m · qoldiq{" "}
        <b style={{ color: t.balance < 0 ? "var(--err)" : "var(--ok)" }}>{fmt(t.balance)} so&apos;m</b>
      </div>

      <div className="spread" style={{ alignItems: "center", marginBottom: 12 }}>
        <div className="seg links">
          {PERIODS.map((p) => (
            <Link key={p.key} href={`/moliya?davr=${p.key}&sana=${sana}`} className={p.key === davr ? "on" : ""}>{p.label}</Link>
          ))}
        </div>
        {davr !== "hammasi" ? (
          <div className="row">
            <Link className="btn ghost" href={`/moliya?davr=${davr}&sana=${r.prev}`}>‹</Link>
            <b>{r.label}</b>
            <Link className="btn ghost" href={`/moliya?davr=${davr}&sana=${r.next}`}>›</Link>
            {sana !== today ? <Link className="small muted" href={`/moliya?davr=${davr}`}>bugunga</Link> : null}
          </div>
        ) : <b>{r.label}</b>}
      </div>

      <div className="kpis">
        <div className="card"><div className="muted small">Kirim</div><div className="kv" style={{ color: "var(--ok)" }}>{fmt(s.income)}</div><div className="small muted">so&apos;m</div></div>
        <div className="card"><div className="muted small">Chiqim</div><div className="kv" style={{ color: "var(--err)" }}>{fmt(s.expense)}</div><div className="small muted">so&apos;m</div></div>
        <div className="card"><div className="muted small">Qoldiq</div><div className="kv">{fmt(s.balance)}</div><div className="small muted">{savingRate !== null ? `kirimning ${savingRate}% i` : "so'm"}</div></div>
        <div className="card"><div className="muted small">O&apos;rtacha kunlik chiqim</div><div className="kv">{fmt(s.expense / Math.max(1, days))}</div><div className="small muted">{entries.length} ta yozuv</div></div>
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
          <h2>Chiqim toifalari</h2>
          <CatList cats={s.expCats} total={s.expense} color="var(--err)" />
        </div>
        <div className="card" style={{ marginTop: 0 }}>
          <h2>Kirim manbalari</h2>
          <CatList cats={s.incCats} total={s.income} color="var(--ok)" />
        </div>
      </div>

      <SummaryBox summaries={summaries} openId={Number(sp.xulosa) || undefined} backUrl={self} tg={sp.tg} aiError={sp.aixato}>
        <form action={summarizeFinance}>
          <input type="hidden" name="davr" value={davr} />
          <input type="hidden" name="sana" value={sana} />
          <input type="hidden" name="back" value={self} />
          <SubmitButton pending="Claude tahlil qilmoqda… (20–40 soniya)">✨ {r.label} uchun xulosa</SubmitButton>
        </form>
      </SummaryBox>
      {sp.xato === "bosh" ? <div className="notice small" style={{ marginTop: 10 }}>Bu davrda yozuv yo&apos;q, xulosa uchun avval kirim yoki chiqim yozing.</div> : null}

      <h2 style={{ marginTop: 26 }}>Yozuvlar · {r.label}</h2>
      <div className="card" style={{ padding: 0 }}>
        {entries.length === 0 ? <div style={{ padding: 16 }} className="muted">Bu davrda yozuv yo&apos;q.</div> : null}
        {[...byDay.entries()].map(([d, list]) => {
          const ds = sumBy(list);
          return (
            <div key={d} className="dayblock">
              <div className="spread dayhead small">
                <b>{humanDate(d)}{d === today ? " · bugun" : ""}</b>
                <span className="muted">+{fmt(ds.income)} / −{fmt(ds.expense)}</span>
              </div>
              {list.map((e) => (
                <div key={e.id} className="spread entry">
                  <div>
                    <b style={{ color: e.type === "kirim" ? "var(--ok)" : "var(--err)" }}>
                      {e.type === "kirim" ? "+" : "−"}{fmt(e.amount)}
                    </b>{" "}
                    <span className="badge">{e.category}</span>
                    {e.note ? <span className="small muted"> {e.note}</span> : null}
                  </div>
                  <form action={deleteFinanceEntry}>
                    <input type="hidden" name="id" value={e.id} />
                    <input type="hidden" name="back" value={self} />
                    <button className="icon" title="O'chirish" type="submit">✕</button>
                  </form>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </Shell>
  );
}

function CatList({ cats, total, color }: { cats: [string, number][]; total: number; color: string }) {
  if (!cats.length) return <div className="small muted">Yozuv yo&apos;q.</div>;
  return (
    <div className="hlist">
      {cats.map(([k, v]) => (
        <div className="hrow" key={k}>
          <div className="spread small">
            <span>{k}</span>
            <span><b>{fmt(v)}</b> <span className="muted">· {Math.round((v / Math.max(1, total)) * 100)}%</span></span>
          </div>
          <div className="htrack"><div className="hfill" style={{ width: `${(v / Math.max(1, total)) * 100}%`, background: color }} /></div>
        </div>
      ))}
    </div>
  );
}
