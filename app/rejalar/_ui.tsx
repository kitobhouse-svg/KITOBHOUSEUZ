import Link from "next/link";
import Shell from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
import { hasDb } from "@/lib/db";
import { DIRS, areaOf, dirOf, type DirKey } from "@/lib/directions";
import { tashkentToday } from "@/lib/billz";
import {
  LEVELS,
  STATE_LABEL,
  getAllPlans,
  isDay,
  isLevel,
  isOverdue,
  periodLabel,
  periodStart,
  type DirSummary,
  type Level,
  type Plan,
} from "@/lib/plans";
import { deletePlanAction, savePlanAction, setPlanStatusAction } from "@/app/plans-actions";

// Rejalar: sodda ko'rinish. Tepada tez qo'shish, keyin qisqa holat, keyin shu davr ro'yxati.
// Ro'yxatda faqat ikki amal: ✓ bajarildi (yana bosilsa qaytadi) va 🗑 o'chirish.
// Jadvaldagi boshqa ustunlar (raqamli maqsad, muhimlik, izoh, ota reja) saqlanib qoladi, faqat ekranda yashirilgan.

export type PlansSearch = { d?: string; s?: string; soha?: string; tahrir?: string; ok?: string; xato?: string; yangi?: string };

const OK: Record<string, string> = {
  qoshildi: "Reja qo'shildi ✅",
  saqlandi: "Saqlandi ✅",
  holat: "Yangilandi ✅",
  ochirildi: "Reja o'chirildi",
};
const XATO: Record<string, string> = {
  nomi: "Reja nomini yozing.",
  yonalish: "Yo'nalishni tanlang.",
  daraja: "Hafta, oy yoki yilni tanlang.",
  topilmadi: "Reja topilmadi.",
};

const BU: Record<Level, string> = { hafta: "Bu hafta", oy: "Bu oy", yil: "Bu yil" };
const LV: Level[] = ["hafta", "oy", "yil"];
const fmtNum = (v: number) => (Number.isInteger(v) ? v.toLocaleString("ru-RU").replace(/[\s,]/g, " ") : String(Math.round(v * 100) / 100));

function Bar({ done, count }: { done: number; count: number }) {
  const v = count ? done / count : 0;
  return (
    <div className="htrack">
      <div className="hfill" style={{ width: `${v * 100}%`, background: count && done === count ? "var(--ok)" : undefined }} />
    </div>
  );
}

type Count = { done: number; count: number };
function countOf(plans: Plan[], level: Level, today: string): Count {
  const start = periodStart(level, today);
  const list = plans.filter((p) => p.level === level && p.period_start === start && p.status !== "toxtatildi");
  return { done: list.filter((p) => p.status === "bajarildi").length, count: list.length };
}
const cnt = (c: Count) => (c.count ? `${c.done}/${c.count}` : "—");

/** Yo'nalish kartasi (bosh sahifa, Biznes, Blog, Shaxsiy hayot): hafta, oy, yil bo'yicha nechtasi bajarilgani. */
export function DirCard({ s, href }: { s: DirSummary; href?: string }) {
  const d = dirOf(s.dir)!;
  const st = STATE_LABEL[s.state];
  const inner = (
    <>
      <div className="spread">
        <b>{d.icon} {d.label}</b>
        {s.state !== "yoq" ? <span className={`badge ${st.cls}`}>{st.label}</span> : null}
      </div>
      <div className="stack" style={{ marginTop: 10 }}>
        {s.levels.map((l) => (
          <div key={l.level}>
            <div className="spread small">
              <span>{BU[l.level]}</span>
              <span className="muted">{l.count ? `${l.done}/${l.count} bajarildi` : "reja yo'q"}</span>
            </div>
            <Bar done={l.done} count={l.count} />
          </div>
        ))}
      </div>
      {s.overdueAll ? <div className="small perr" style={{ marginTop: 8 }}>Bajarilmay qolgan: {s.overdueAll} ta</div> : null}
    </>
  );
  return href ? (
    <Link href={href} className="card" style={{ display: "block" }}>{inner}</Link>
  ) : (
    <div className="card">{inner}</div>
  );
}

type ViewProps = {
  dir: DirKey | null;
  /** Faqat shu soha (masalan Blog › YouTube). */
  area?: string;
  sp: PlansSearch;
  path: string;
  active: string;
  title: string;
  sub: string;
  /** Sarlavha ostidagi qo'shimcha (masalan kanal havolalari). */
  extra?: React.ReactNode;
  /** Eski parametr, endi ishlatilmaydi. */
  showTabs?: boolean;
};

export async function PlansView({ dir, area, sp, path, active, title, sub, extra }: ViewProps) {
  const today = tashkentToday();
  const level: Level = isLevel(sp.d) ? sp.d : "hafta";
  const start = periodStart(level, isDay(sp.s) ? sp.s : today);
  const isNow = start === periodStart(level, today);
  const dirDef = dirOf(dir);
  const soha = area ?? (dirDef?.areas.some((a) => a.key === sp.soha) ? sp.soha : undefined);

  let plans: Plan[] = [];
  let err: string | null = null;
  if (hasDb()) {
    try {
      plans = await getAllPlans();
    } catch (e) {
      err = (e as Error).message;
    }
  } else err = "Ma'lumotlar bazasi ulanmagan.";

  const scoped = plans.filter((p) => (!dir || p.direction === dir) && (!soha || p.area === soha));
  const list = scoped
    .filter((p) => p.level === level && p.period_start === start && p.status !== "toxtatildi")
    .sort((a, b) => Number(a.status === "bajarildi") - Number(b.status === "bajarildi") || a.priority - b.priority || a.id - b.id);
  const left = scoped.filter((p) => isOverdue(p, today) && !(p.level === level && p.period_start === start));

  const q = (extraQ: Record<string, string | undefined>) => {
    const u = new URLSearchParams();
    const merged = { d: level === "hafta" ? undefined : level, s: isNow ? undefined : start, soha: area ? undefined : soha, ...extraQ };
    for (const [k, v] of Object.entries(merged)) if (v) u.set(k, v);
    const s = u.toString();
    return s ? `${path}?${s}` : path;
  };
  const here = q({});
  const areas = dirDef && !area ? dirDef.areas : [];

  return (
    <Shell active={active}>
      <h1>{title}</h1>
      <p className="sub">{sub}</p>
      {extra}
      {sp.ok && OK[sp.ok] ? <div className="flash ok">{OK[sp.ok]}</div> : null}
      {sp.xato ? <div className="flash err">{XATO[sp.xato] ?? "Saqlab bo'lmadi, qayta urinib ko'ring."}</div> : null}
      {err ? <div className="notice small" style={{ marginBottom: 14 }}>⚠️ {err}</div> : null}

      {/* 1. Tez qo'shish */}
      <form action={savePlanAction} className="card">
        <input type="hidden" name="back" value={here} />
        <input type="hidden" name="period" value={isNow ? today : start} />
        <input type="hidden" name="status" value="rejada" />
        <input type="hidden" name="priority" value="2" />
        {dir ? <input type="hidden" name="direction" value={dir} /> : null}
        {area || (!dir) ? <input type="hidden" name="area" value={area ?? "umumiy"} /> : null}
        <h2 style={{ marginTop: 0 }}>＋ Yangi reja</h2>
        <div className="row">
          <input name="title" required maxLength={300} placeholder="Masalan: 2 ta kitob o'qish" autoComplete="off" style={{ flex: "3 1 240px" }} aria-label="Reja nomi" />
          {!dir ? (
            <select name="direction" defaultValue="shaxsiy" aria-label="Yo'nalish">
              {DIRS.map((x) => <option key={x.key} value={x.key}>{x.icon} {x.label}</option>)}
            </select>
          ) : null}
          {areas.length > 1 ? (
            <select name="area" defaultValue={soha ?? "umumiy"} aria-label="Soha">
              {areas.map((a) => <option key={a.key} value={a.key}>{a.icon} {a.label}</option>)}
            </select>
          ) : null}
          <select name="level" defaultValue={level} aria-label="Davr">
            {LV.map((l) => <option key={l} value={l}>{isNow ? BU[l] : periodLabel(l, periodStart(l, start))}</option>)}
          </select>
          <SubmitButton pending="…">Qo&apos;shish</SubmitButton>
        </div>
      </form>

      {/* 2. Qisqa holat */}
      {dir === null && !area ? (
        <div className="card" style={{ padding: 0, marginTop: 14 }}>
          <table className="tbl">
            <thead>
              <tr><th>Yo&apos;nalish</th><th>Hafta</th><th>Oy</th><th>Yil</th></tr>
            </thead>
            <tbody>
              {DIRS.map((d) => {
                const mine = plans.filter((p) => p.direction === d.key);
                return (
                  <tr key={d.key}>
                    <td><Link href={d.plansHref}><b>{d.icon} {d.label}</b></Link></td>
                    {LV.map((l) => <td key={l}>{cnt(countOf(mine, l, today))}</td>)}
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="small muted" style={{ padding: "8px 14px" }}>Bajarilgan / jami rejalar, joriy davr bo&apos;yicha.</div>
        </div>
      ) : (
        <div className="kpis" style={{ marginTop: 14, gridTemplateColumns: "repeat(3, 1fr)" }}>
          {LV.map((l) => {
            const c = countOf(scoped, l, today);
            return (
              <div key={l} className="card">
                <div className="muted small">{BU[l]}</div>
                <div className="kv">{cnt(c)}</div>
                <Bar done={c.done} count={c.count} />
              </div>
            );
          })}
        </div>
      )}

      {/* 3. Shu davr ro'yxati */}
      <div className="spread" style={{ marginTop: 22, alignItems: "center" }} id="rejalar">
        <h2 style={{ margin: 0 }}>{periodLabel(level, start)}</h2>
        <nav className="seg links">
          {LV.map((l) => (
            <Link key={l} href={q({ d: l === "hafta" ? undefined : l, s: undefined })} className={l === level ? "on" : ""} scroll={false}>
              {LEVELS.find((x) => x.key === l)!.label}
            </Link>
          ))}
        </nav>
      </div>
      {!isNow ? <div className="small" style={{ marginTop: 6 }}><Link href={q({ s: undefined })}><u>Hozirgi davrga qaytish</u></Link></div> : null}
      <div className="card" style={{ padding: 0, marginTop: 10 }}>
        {list.length ? (
          list.map((p) => <PlanRow key={p.id} p={p} back={here} showDir={!dir} />)
        ) : (
          <div className="small muted" style={{ padding: 16 }}>Hali reja yo&apos;q. Tepadagi shaklda qo&apos;shing.</div>
        )}
      </div>

      {/* 4. O'tgan davrdan qolganlar */}
      {left.length ? (
        <>
          <h2 style={{ marginTop: 22 }}>Bajarilmay qolganlar</h2>
          <div className="card" style={{ padding: 0 }}>
            {left.slice(0, 10).map((p) => <PlanRow key={p.id} p={p} back={here} showDir={!dir} showPeriod />)}
          </div>
          {left.length > 10 ? <div className="small muted" style={{ marginTop: 6 }}>Yana {left.length - 10} ta.</div> : null}
        </>
      ) : null}
    </Shell>
  );
}

function PlanRow({ p, back, showDir, showPeriod }: { p: Plan; back: string; showDir: boolean; showPeriod?: boolean }) {
  const done = p.status === "bajarildi";
  const d = dirOf(p.direction);
  const meta = [
    showDir && d ? `${d.icon} ${d.label}` : null,
    p.area !== "umumiy" ? areaOf(p.direction, p.area).label : null,
    showPeriod ? periodLabel(p.level, p.period_start) : null,
    p.target ? `${fmtNum(p.current ?? 0)}/${fmtNum(p.target)}${p.unit ? ` ${p.unit}` : ""}` : null,
  ].filter(Boolean);
  return (
    <div className="prow" style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <form action={setPlanStatusAction}>
        <input type="hidden" name="id" value={p.id} />
        <input type="hidden" name="status" value={done ? "rejada" : "bajarildi"} />
        <input type="hidden" name="back" value={back} />
        <button className="icon" aria-label={done ? "Bajarilmagan deb qaytarish" : "Bajarildi"} title={done ? "Qaytarish" : "Bajarildi"} style={{ fontSize: 20 }}>
          {done ? "✅" : "⬜"}
        </button>
      </form>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className={done ? "pdone" : ""}>{p.title}</div>
        {meta.length ? <div className="small muted">{meta.join(" · ")}</div> : null}
      </div>
      <form action={deletePlanAction}>
        <input type="hidden" name="id" value={p.id} />
        <input type="hidden" name="back" value={back} />
        <button className="icon" aria-label="O'chirish" title="O'chirish">🗑</button>
      </form>
    </div>
  );
}
