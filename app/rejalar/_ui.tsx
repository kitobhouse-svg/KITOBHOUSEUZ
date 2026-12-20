import Link from "next/link";
import Shell from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
import { hasDb } from "@/lib/db";
import { DIRS, areaOf, dirOf, type DirKey } from "@/lib/directions";
import { tashkentToday } from "@/lib/billz";
import {
  LEVELS,
  STATE_LABEL,
  addDays,
  periodEnd,
  shiftPeriod,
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
import Ico, { splitIcon } from "@/components/Ico";
import { BarChart, C, Ring } from "@/components/charts";
import { MonthCalendar, WeekCalendar, type CalEvent, type EvTone } from "@/components/Calendar";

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

type Count = { done: number; count: number };
function countOf(plans: Plan[], level: Level, today: string): Count {
  const start = periodStart(level, today);
  const list = plans.filter((p) => p.level === level && p.period_start === start && p.status !== "toxtatildi");
  return { done: list.filter((p) => p.status === "bajarildi").length, count: list.length };
}
const cnt = (c: Count) => (c.count ? `${c.done}/${c.count}` : "—");

const DIR_TONE: Record<DirKey, EvTone> = { shaxsiy: "violet", biznes: "blue", blog: "pink" };
const LV_COLOR: Record<Level, string> = { hafta: C.blue, oy: C.violet, yil: C.teal };

/** Yo'nalish kartasi (bosh sahifa, Biznes, Blog, Shaxsiy hayot): hafta, oy, yil bo'yicha nechtasi bajarilgani. */
export function DirCard({ s, href }: { s: DirSummary; href?: string }) {
  const d = dirOf(s.dir)!;
  const st = STATE_LABEL[s.state];
  const inner = (
    <>
      <div className="spread" style={{ alignItems: "center" }}>
        <span className="kpi-row"><Ico e={d.icon} size={40} /><b style={{ fontSize: 16 }}>{d.label}</b></span>
        {s.state !== "yoq" ? <span className={`badge ${st.cls}`}>{st.label}</span> : null}
      </div>
      <div className="dirrings">
        {s.levels.map((l) => (
          <div key={l.level} className="dirring">
            <Ring value={l.count ? l.done / l.count : 0} color={l.count && l.done === l.count ? C.green : LV_COLOR[l.level]} size={66} label={l.count ? `${l.done}/${l.count}` : "—"} />
            <span className="small muted">{BU[l.level]}</span>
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
  const [tIcon, tText] = splitIcon(title);

  // Grafik: oxirgi 8 hafta, haftalik rejalar (bajarilgan / jami)
  const thisWeek = periodStart("hafta", today);
  const weeks = Array.from({ length: 8 }, (_, i) => addDays(thisWeek, -7 * (7 - i)));
  const wk = weeks.map((w) => scoped.filter((p) => p.level === "hafta" && p.period_start === w && p.status !== "toxtatildi"));
  const wLabel = (w: string) => `${Number(w.slice(8))}.${w.slice(5, 7)}`;
  // Oylar bo'yicha (yil ko'rinishi uchun)
  const months = Array.from({ length: 12 }, (_, i) => `${start.slice(0, 4)}-${String(i + 1).padStart(2, "0")}-01`);
  const mo = months.map((m) => scoped.filter((p) => p.level === "oy" && p.period_start === m && p.status !== "toxtatildi"));
  const OYQ = ["Yan", "Fev", "Mar", "Apr", "May", "Iyn", "Iyl", "Avg", "Sen", "Okt", "Noy", "Dek"];

  // Kalendar: muddat sanasi bor rejalar shu davr ichida
  const end = periodEnd(level, start);
  const areaIdx = (p: Plan) => Math.max(0, dirOf(p.direction)?.areas.findIndex((a) => a.key === p.area) ?? 0);
  const AREA_TONES: EvTone[] = ["blue", "violet", "amber", "pink", "teal", "green"];
  const toneOf = (p: Plan): EvTone => (dir ? AREA_TONES[areaIdx(p) % AREA_TONES.length] : DIR_TONE[p.direction]);
  const events: CalEvent[] = scoped
    .filter((p) => p.due_date && p.due_date >= (level === "oy" ? addDays(start, -7) : start) && p.due_date <= (level === "oy" ? addDays(end, 14) : end) && p.status !== "toxtatildi")
    .map((p) => {
      const done = p.status === "bajarildi";
      const d = dirOf(p.direction);
      const sub = !dir && d ? d.label : p.area !== "umumiy" ? areaOf(p.direction, p.area).label : undefined;
      return {
        key: p.id,
        date: p.due_date!,
        title: p.title,
        sub,
        tone: toneOf(p),
        done,
        node:
          level === "hafta" ? (
            <form action={setPlanStatusAction}>
              <input type="hidden" name="id" value={p.id} />
              <input type="hidden" name="status" value={done ? "rejada" : "bajarildi"} />
              <input type="hidden" name="back" value={here} />
              <button className={`ev ev-${toneOf(p)}${done ? " done" : ""}`} title={done ? "Qaytarish" : "Bajarildi deb belgilash"}>
                {done ? "✓ " : ""}{p.title}
                {sub ? <small>{sub}</small> : null}
              </button>
            </form>
          ) : undefined,
      };
    });
  const undatedWeek = level === "hafta" ? list.filter((p) => !p.due_date).length : 0;

  return (
    <Shell active={active}>
      <h1 className="ptitle">{tIcon ? <Ico e={tIcon} size={44} /> : null} {tText}</h1>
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
        <h2 style={{ marginTop: 0 }} className="kpi-row"><Ico e="＋" size={30} /> Yangi reja</h2>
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
          <input type="date" name="due_date" aria-label="Sana (ixtiyoriy)" title="Sana (ixtiyoriy): kalendarda shu kunda ko'rinadi" style={{ flex: "0 1 160px" }} />
          <select name="level" defaultValue={level} aria-label="Davr">
            {LV.map((l) => <option key={l} value={l}>{isNow ? BU[l] : periodLabel(l, periodStart(l, start))}</option>)}
          </select>
          <SubmitButton pending="…">Qo&apos;shish</SubmitButton>
        </div>
      </form>

      {/* 2. Qisqa holat: halqalar */}
      {dir === null && !area ? (
        <div className="kpis kpis3" style={{ marginTop: 14 }}>
          {DIRS.map((d) => {
            const mine = plans.filter((p) => p.direction === d.key);
            return (
              <Link key={d.key} href={d.plansHref} className="card" style={{ display: "block" }}>
                <span className="kpi-row"><Ico e={d.icon} size={40} /><b style={{ fontSize: 16 }}>{d.label}</b></span>
                <div className="dirrings">
                  {LV.map((l) => {
                    const c = countOf(mine, l, today);
                    return (
                      <div key={l} className="dirring">
                        <Ring value={c.count ? c.done / c.count : 0} color={c.count && c.done === c.count ? C.green : LV_COLOR[l]} size={66} label={cnt(c)} />
                        <span className="small muted">{BU[l]}</span>
                      </div>
                    );
                  })}
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="kpis kpis3" style={{ marginTop: 14 }}>
          {LV.map((l) => {
            const c = countOf(scoped, l, today);
            return (
              <div key={l} className="card">
                <div className="kpi-row">
                  <Ring value={c.count ? c.done / c.count : 0} color={c.count && c.done === c.count ? C.green : LV_COLOR[l]} size={62} />
                  <div>
                    <div className="muted small">{BU[l]}</div>
                    <div className="kv">{cnt(c)}</div>
                    <div className="small muted">{c.count ? `${c.count - c.done} ta qoldi` : "reja yo'q"}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 2b. Grafik */}
      <div className="card chart-card" style={{ marginTop: 14 }}>
        {level === "yil" ? (
          <>
            <h2>{start.slice(0, 4)}-yil: oylik rejalar</h2>
            <p className="small muted" style={{ marginTop: 0 }}>Har oy nechta reja qo&apos;yildi va nechtasi bajarildi.</p>
            <BarChart labels={OYQ} unit="ta" highlight={start.slice(0, 4) === today.slice(0, 4) ? Number(today.slice(5, 7)) - 1 : undefined}
              series={[{ name: "Jami", color: "#a5b4fc", values: mo.map((x) => x.length) }, { name: "Bajarildi", color: C.green, values: mo.map((x) => x.filter((p) => p.status === "bajarildi").length) }]} />
          </>
        ) : (
          <>
            <h2>Oxirgi 8 hafta: haftalik rejalar</h2>
            <p className="small muted" style={{ marginTop: 0 }}>Har hafta nechta reja qo&apos;yildi va nechtasi bajarildi.</p>
            <BarChart labels={weeks.map(wLabel)} unit="ta" highlight={7}
              series={[{ name: "Jami", color: "#a5b4fc", values: wk.map((x) => x.length) }, { name: "Bajarildi", color: C.green, values: wk.map((x) => x.filter((p) => p.status === "bajarildi").length) }]} />
          </>
        )}
      </div>

      {/* 2c. Kalendar */}
      {level !== "yil" ? (
        <div className="card" style={{ marginTop: 14 }}>
          <div className="spread" style={{ alignItems: "center", marginBottom: 10 }}>
            <h2 className="kpi-row" style={{ margin: 0 }}><Ico e="🗓" size={32} /> Kalendar · {periodLabel(level, start)}</h2>
            <nav className="seg links">
              <Link href={q({ s: shiftPeriod(level, start, -1) })} scroll={false} aria-label="Oldingi davr">‹</Link>
              <Link href={q({ s: undefined })} scroll={false} className={isNow ? "on" : ""}>Bugun</Link>
              <Link href={q({ s: shiftPeriod(level, start, 1) })} scroll={false} aria-label="Keyingi davr">›</Link>
            </nav>
          </div>
          {level === "hafta" ? <WeekCalendar start={start} today={today} events={events} /> : <MonthCalendar month={start} today={today} events={events} />}
          <p className="small muted" style={{ marginBottom: 0 }}>
            Kalendarda sanasi bor rejalar chiqadi{level === "hafta" ? " (bossangiz, bajarildi deb belgilanadi)" : ""}. Sanani yangi reja qo&apos;shayotganda tanlang.
            {undatedWeek ? ` Bu haftada sanasiz ${undatedWeek} ta reja bor, ular pastdagi ro'yxatda.` : ""}
          </p>
        </div>
      ) : null}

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
    p.due_date ? `📅 ${Number(p.due_date.slice(8))}.${p.due_date.slice(5, 7)}` : null,
    p.target ? `${fmtNum(p.current ?? 0)}/${fmtNum(p.target)}${p.unit ? ` ${p.unit}` : ""}` : null,
  ].filter(Boolean);
  return (
    <div className="prow" style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <form action={setPlanStatusAction}>
        <input type="hidden" name="id" value={p.id} />
        <input type="hidden" name="status" value={done ? "rejada" : "bajarildi"} />
        <input type="hidden" name="back" value={back} />
        <button className="chk" aria-label={done ? "Bajarilmagan deb qaytarish" : "Bajarildi"} title={done ? "Qaytarish" : "Bajarildi"} style={{ width: "auto" }}>
          <span className={`box${done ? " on" : ""}`}>{done ? "✓" : ""}</span>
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
