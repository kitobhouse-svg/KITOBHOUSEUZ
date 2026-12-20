import Link from "next/link";
import Ico from "@/components/Ico";
import SubmitButton from "@/components/SubmitButton";
import { hasDb } from "@/lib/db";
import { tashkentToday } from "@/lib/billz";
import { dirOf, type DirKey } from "@/lib/directions";
import { getAllPlans, isOpen, periodStart, progressOf, statusOf, type Plan } from "@/lib/plans";
import {
  BIZ_CATS,
  BIZ_PERIODS,
  GOODS,
  bizDay,
  getBizEntries,
  som,
  sumBiz,
  type BizEntry,
  type BizPeriod,
  type EntryChannel,
} from "@/lib/biz";
import { addBizEntryAction, deleteBizEntryAction } from "./actions";
import { AreaChart, C, Donut } from "@/components/charts";

const dayAdd = (d: string, n: number) => {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};

/** Davr bo'yicha kirim/chiqim qatori: 62 kungacha kunlik, undan uzun bo'lsa oylik. */
export function flowSeries(list: { entry_date: string; type: string; amount: number }[], start: string, end: string) {
  const days: string[] = [];
  for (let d = start; d <= end && days.length < 400; d = dayAdd(d, 1)) days.push(d);
  const monthly = days.length > 62;
  const keys = monthly ? [...new Set(days.map((d) => d.slice(0, 7)))] : days;
  const k = (d: string) => (monthly ? d.slice(0, 7) : d);
  const inc = new Map<string, number>();
  const out = new Map<string, number>();
  for (const e of list) {
    const m = e.type === "kirim" ? inc : out;
    m.set(k(e.entry_date), (m.get(k(e.entry_date)) ?? 0) + Number(e.amount));
  }
  const OYQ = ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avg", "sen", "okt", "noy", "dek"];
  const labels = keys.map((x) => (monthly ? `${OYQ[Number(x.slice(5, 7)) - 1]}` : `${Number(x.slice(8))}.${x.slice(5, 7)}`));
  return { labels, inc: keys.map((x) => inc.get(x) ?? 0), out: keys.map((x) => out.get(x) ?? 0), monthly };
}

export type BizSearch = { davr?: string; dan?: string; gacha?: string; ok?: string; xato?: string };

const OK: Record<string, string> = { qoshildi: "Yozildi ✅", ochirildi: "O'chirildi" };
const XATO: Record<string, string> = {
  summa: "Summani to'g'ri yozing, masalan 1 500 000 yoki 1,5 mln.",
  tur: "Kirim yoki chiqimni tanlang.",
  kanal: "Yo'nalish topilmadi.",
};

export function Flash({ sp }: { sp: BizSearch }) {
  return (
    <>
      {sp.ok && OK[sp.ok] ? <div className="flash ok">{OK[sp.ok]}</div> : null}
      {sp.xato ? <div className="flash err">{XATO[sp.xato] ?? "Saqlab bo'lmadi, qayta urinib ko'ring."}</div> : null}
    </>
  );
}

export const color = (v: number) => (v >= 0 ? "var(--ok)" : "var(--err)");

export function periodHref(path: string, p: BizPeriod, extra: Record<string, string> = {}) {
  const q = new URLSearchParams(p.key === "oraliq" ? { dan: p.start, gacha: p.end, ...extra } : p.key === "oy" ? extra : { davr: p.key, ...extra });
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}

export function PeriodBar({ path, p }: { path: string; p: BizPeriod }) {
  return (
    <>
      <div className="row small" style={{ marginBottom: 10 }}>
        Davr:
        {BIZ_PERIODS.map(([k, l]) => (
          <Link key={k} href={k === "oy" ? path : `${path}?davr=${k}`} className={`badge${p.key === k ? " ok" : ""}`}>{l}</Link>
        ))}
      </div>
      <form method="get" action={path} className="row small" style={{ marginBottom: 18 }}>
        <span>Oraliq:</span>
        <input type="date" name="dan" defaultValue={p.key === "oraliq" ? p.start : ""} style={{ width: "auto" }} />
        <span>–</span>
        <input type="date" name="gacha" defaultValue={p.key === "oraliq" ? p.end : ""} style={{ width: "auto" }} />
        <button className="ghost" style={{ padding: "6px 12px" }}>Ko&apos;rsatish</button>
      </form>
    </>
  );
}

/** Uzum yoki Ulgurji: kirim-chiqim yozish, davr bo'yicha natija va yozuvlar ro'yxati. */
export async function ChannelFinance({ channel, p, path }: { channel: EntryChannel; p: BizPeriod; path: string }) {
  let list: BizEntry[] = [];
  let err: string | null = null;
  if (hasDb()) {
    try {
      list = await getBizEntries(channel, p.start, p.end);
    } catch (e) {
      err = (e as Error).message;
    }
  } else err = "Ma'lumotlar bazasi ulanmagan.";
  const S = sumBiz(list);
  const cats = BIZ_CATS[channel];
  const back = periodHref(path, p);
  const today = tashkentToday();
  const rows = (type: "kirim" | "chiqim") =>
    Object.entries(S.byCat)
      .filter(([k]) => k.startsWith(type + ":"))
      .map(([k, v]) => [k.slice(type.length + 1), v] as [string, number])
      .sort((a, b) => b[1] - a[1]);

  return (
    <>
      {err ? <div className="notice small" style={{ marginBottom: 12 }}>⚠️ {err}</div> : null}
      <div className="kpis">
        <div className="card"><div className="small muted">Kirim</div><div className="kv">{som(S.income)}</div></div>
        <div className="card"><div className="small muted">Chiqim</div><div className="kv">{som(S.expense)}</div><div className="small muted">{S.goods ? `shundan tovar xaridi ${som(S.goods)}` : ""}</div></div>
        <div className="card"><div className="small muted">Foyda (kirim − chiqim)</div><div className="kv" style={{ color: color(S.net) }}>{som(S.net)}</div></div>
        <div className="card"><div className="small muted">Yozuvlar</div><div className="kv">{list.length}</div></div>
      </div>

      {(() => {
        const f = flowSeries(list, p.start, p.end);
        return (
          <div className="card chart-card" style={{ marginTop: 14 }}>
            <h2>Kirim va chiqim · {p.label}</h2>
            <p className="small muted" style={{ marginTop: 0 }}>{f.monthly ? "Oylar bo'yicha" : "Kunlar bo'yicha"}, so&apos;mda.</p>
            <AreaChart labels={f.labels} series={[{ name: "Kirim", color: C.green, values: f.inc }, { name: "Chiqim", color: C.red, values: f.out }]} />
          </div>
        );
      })()}

      <h2 style={{ marginTop: 24 }}>Yangi yozuv</h2>
      <form action={addBizEntryAction} className="card stack">
        <input type="hidden" name="channel" value={channel} />
        <input type="hidden" name="back" value={back} />
        <div className="fields">
          <div>
            <label>Turi</label>
            <select name="type" defaultValue="kirim">
              <option value="kirim">➕ Kirim</option>
              <option value="chiqim">➖ Chiqim</option>
            </select>
          </div>
          <div>
            <label>Summa (so&apos;m)</label>
            <input name="amount" required inputMode="decimal" placeholder="1 500 000 yoki 1,5 mln" />
          </div>
          <div>
            <label>Toifa</label>
            <input name="category" list={`cats-${channel}`} placeholder={cats.kirim[0]} />
            <datalist id={`cats-${channel}`}>
              {[...cats.kirim, ...cats.chiqim].map((c) => <option key={c} value={c} />)}
            </datalist>
          </div>
          <div>
            <label>Sana</label>
            <input type="date" name="entry_date" defaultValue={today} />
          </div>
        </div>
        <div className="fields">
          <div>
            <label>{channel === "ulgurji" ? "Mijoz yoki yetkazib beruvchi" : "Kimdan / kimga (ixtiyoriy)"}</label>
            <input name="counterparty" maxLength={120} />
          </div>
          <div style={{ gridColumn: "span 2" }}>
            <label>Izoh</label>
            <input name="note" maxLength={1000} placeholder="Nima uchun" />
          </div>
        </div>
        <div className="row">
          <SubmitButton pending="Yozilmoqda…">Yozish</SubmitButton>
          <span className="small muted">Kirim toifalari: {cats.kirim.join(", ")}. Chiqim: {cats.chiqim.join(", ")}.</span>
        </div>
      </form>

      {list.length ? (
        <div className="two" style={{ marginTop: 18 }}>
          {(["kirim", "chiqim"] as const).map((t) => (
            <div key={t} className="card">
              <h2>{t === "kirim" ? "Kirim toifalari" : "Chiqim toifalari"}</h2>
              <Donut parts={rows(t).map(([label, value]) => ({ label, value }))} sub={t === "kirim" ? "jami kirim" : "jami chiqim"} size={130} />
            </div>
          ))}
        </div>
      ) : null}

      <h2 style={{ marginTop: 24 }} id="yozuvlar">Yozuvlar · {p.label}</h2>
      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        {list.length ? (
          <table className="tbl">
            <thead><tr><th>Sana</th><th>Turi</th><th>Summa</th><th>Toifa</th><th>Izoh</th><th /></tr></thead>
            <tbody>
              {list.map((e) => (
                <tr key={e.id}>
                  <td>{bizDay(e.entry_date)}</td>
                  <td><span className={`badge ${e.type === "kirim" ? "ok" : "err"}`}>{e.type}</span></td>
                  <td><b>{som(e.amount)}</b></td>
                  <td>{e.category}{e.category === GOODS ? " 📦" : ""}</td>
                  <td className="small">{[e.counterparty, e.note].filter(Boolean).join(" · ")}{e.source === "chat" ? <span className="muted"> · chat</span> : null}</td>
                  <td>
                    <form action={deleteBizEntryAction}>
                      <input type="hidden" name="id" value={e.id} />
                      <input type="hidden" name="back" value={back} />
                      <button className="icon" aria-label="O'chirish">🗑</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="muted small" style={{ padding: 16 }}>Bu davrda yozuv yo&apos;q.</div>
        )}
      </div>
    </>
  );
}

/** Soha bo'yicha joriy hafta va oy rejalari (qisqa ro'yxat). */
export async function AreaPlans({ dir, area, href }: { dir: DirKey; area?: string; href: string }) {
  const today = tashkentToday();
  let plans: Plan[] = [];
  try {
    plans = hasDb() ? await getAllPlans() : [];
  } catch {
    return null;
  }
  const wk = periodStart("hafta", today);
  const mo = periodStart("oy", today);
  const yr = periodStart("yil", today);
  const mine = plans.filter(
    (p) => p.direction === dir && (!area || p.area === area) && ((p.level === "hafta" && p.period_start === wk) || (p.level === "oy" && p.period_start === mo) || (p.level === "yil" && p.period_start === yr)),
  );
  const open = mine.filter(isOpen);
  const order = { hafta: 0, oy: 1, yil: 2 } as const;
  const LBL = { hafta: "Hafta", oy: "Oy", yil: "Yil" } as const;
  return (
    <>
      <div className="spread" style={{ marginTop: 26 }}>
        <h2 className="kpi-row"><Ico e="🗓" size={30} /> Rejalar</h2>
        <Link href={href} className="small">Hammasi va yangi reja ›</Link>
      </div>
      <div className="card" style={{ padding: mine.length ? 0 : undefined }}>
        {mine.length ? (
          [...mine]
            .sort((a, b) => order[a.level] - order[b.level] || a.priority - b.priority)
            .slice(0, 12)
            .map((p) => {
              const pr = progressOf(p);
              return (
                <div key={p.id} className="prow">
                  <div className="spread small">
                    <span><span className="muted">{LBL[p.level]}:</span> <b>{p.title}</b></span>
                    <span className={`badge ${statusOf(p.status).cls}`}>{statusOf(p.status).label}{pr !== null && p.status !== "bajarildi" ? ` · ${Math.round(pr * 100)}%` : ""}</span>
                  </div>
                </div>
              );
            })
        ) : (
          <span className="small muted">Bu hafta, oy va yil uchun {dirOf(dir)?.label.toLowerCase()} rejasi hali yo&apos;q.</span>
        )}
      </div>
      {mine.length ? <div className="small muted" style={{ marginTop: 6 }}>{open.length} ta ochiq, {mine.length - open.length} ta yopilgan.</div> : null}
    </>
  );
}
