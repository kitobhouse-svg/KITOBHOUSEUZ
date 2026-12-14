import Link from "next/link";
import Shell from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
import { hasDb } from "@/lib/db";
import { DIRS, areaOf, dirOf, type DirKey } from "@/lib/directions";
import { tashkentToday } from "@/lib/billz";
import {
  LEVELS,
  PRIORITIES,
  STATE_LABEL,
  STATUSES,
  dayLabel,
  dirSummaries,
  getAllPlans,
  isDay,
  isLevel,
  isOverdue,
  periodEnd,
  periodLabel,
  periodStart,
  progressOf,
  shiftPeriod,
  statusOf,
  type DirSummary,
  type Level,
  type Plan,
} from "@/lib/plans";
import { deletePlanAction, savePlanAction, setPlanCurrentAction, setPlanStatusAction } from "@/app/plans-actions";

export type PlansSearch = { d?: string; s?: string; soha?: string; tahrir?: string; ok?: string; xato?: string; yangi?: string };

const OK: Record<string, string> = {
  qoshildi: "Reja qo'shildi ✅",
  saqlandi: "Saqlandi ✅",
  holat: "Holat yangilandi ✅",
  ochirildi: "Reja o'chirildi",
};
const XATO: Record<string, string> = {
  nomi: "Reja nomini yozing.",
  yonalish: "Yo'nalishni tanlang.",
  daraja: "Hafta, oy yoki yilni tanlang.",
  qiymat: "Hozirgi qiymatni son bilan yozing.",
  ota: "Reja o'zining ichida bo'la olmaydi.",
  topilmadi: "Reja topilmadi.",
};

const pctTxt = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`);
const fmtNum = (v: number) => Math.round(v * 100) / 100 === Math.round(v) ? Math.round(v).toLocaleString("ru-RU").replace(/[\s,]/g, " ") : String(Math.round(v * 100) / 100);

function Bar({ value, expected }: { value: number | null; expected?: number }) {
  const color = value === null ? undefined : value >= 1 ? "var(--ok)" : undefined;
  return (
    <div className="htrack ptrack">
      <div className="hfill" style={{ width: `${Math.max(0, Math.min(1, value ?? 0)) * 100}%`, background: color }} />
      {expected !== undefined && expected > 0 && expected < 1 ? <div className="pmark" style={{ left: `${expected * 100}%` }} title="Vaqt bo'yicha kutilgan" /> : null}
    </div>
  );
}

export function RejaTabs({ dir }: { dir: DirKey | null }) {
  return (
    <nav className="ftabs" aria-label="Rejalar">
      <Link href="/rejalar" className={dir === null ? "on" : ""}>🗓 Umumiy</Link>
      {DIRS.map((d) => (
        <Link key={d.key} href={d.plansHref} className={dir === d.key ? "on" : ""}>
          {d.icon} {d.label}
        </Link>
      ))}
    </nav>
  );
}

/** Yo'nalish kartasi: hafta, oy, yil bo'yicha bajarilish va vaqt bo'yicha kutilgan daraja. */
export function DirCard({ s, href }: { s: DirSummary; href?: string }) {
  const d = dirOf(s.dir)!;
  const st = STATE_LABEL[s.state];
  const inner = (
    <>
      <div className="spread">
        <b>{d.icon} {d.label}</b>
        <span className={`badge ${st.cls}`}>{st.label}</span>
      </div>
      <div className="stack" style={{ marginTop: 10 }}>
        {s.levels.map((l) => (
          <div key={l.level}>
            <div className="spread small">
              <span>{LEVELS.find((x) => x.key === l.level)!.label}: {l.count ? `${l.done}/${l.count} bajarildi` : "reja yo'q"}</span>
              <span className={l.state === "orqada" ? "perr" : "muted"}>{pctTxt(l.avg)}{l.count ? ` · kutilgan ${pctTxt(l.expected)}` : ""}</span>
            </div>
            <Bar value={l.avg} expected={l.count ? l.expected : undefined} />
          </div>
        ))}
      </div>
      {s.overdueAll ? <div className="small perr" style={{ marginTop: 8 }}>⏰ Muddati o&apos;tgan: {s.overdueAll} ta</div> : null}
    </>
  );
  return href ? (
    <Link href={href} className="card" style={{ display: "block" }}>{inner}</Link>
  ) : (
    <div className="card">{inner}</div>
  );
}

/** Eng orqada qolgan yo'nalishni bitta jumlada aytadi. */
function behindLine(sums: DirSummary[]) {
  const withPlans = sums.filter((s) => s.state !== "yoq");
  if (!withPlans.length) return "Hali reja kiritilmagan. Har bir yo'nalishga yillik maqsad va shu haftalik ishlarni qo'shishdan boshlang.";
  const gap = (s: DirSummary) =>
    Math.max(...s.levels.filter((l) => l.avg !== null).map((l) => l.expected - (l.avg ?? 0)), 0) + s.overdueAll * 0.1;
  const worst = [...withPlans].sort((a, b) => gap(b) - gap(a))[0];
  const noPlans = sums.filter((s) => s.state === "yoq").map((s) => dirOf(s.dir)!.label);
  const parts: string[] = [];
  if (worst.state === "orqada") parts.push(`Eng ko'p orqada qolgan yo'nalish: ${dirOf(worst.dir)!.label}.`);
  else parts.push("Hamma yo'nalish vaqtga mos ketyapti.");
  if (noPlans.length) parts.push(`${noPlans.join(" va ")} uchun hali reja yo'q.`);
  return parts.join(" ");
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
  showTabs?: boolean;
};

export async function PlansView({ dir, area, sp, path, active, title, sub, extra, showTabs = true }: ViewProps) {
  const today = tashkentToday();
  const level: Level = isLevel(sp.d) ? sp.d : "hafta";
  const start = periodStart(level, isDay(sp.s) ? sp.s : today);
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

  const inScope = (p: Plan) => (!dir || p.direction === dir) && (!soha || p.area === soha);
  const scoped = plans.filter(inScope);
  const sums = dirSummaries(area ? scoped : plans, today);
  const mySum = dir ? sums.find((s) => s.dir === dir)! : null;
  const byId = new Map(plans.map((p) => [p.id, p]));
  const kids = new Map<number, Plan[]>();
  for (const p of plans) if (p.parent_id) kids.set(p.parent_id, [...(kids.get(p.parent_id) ?? []), p]);

  const list = scoped.filter((p) => p.level === level && p.period_start === start);
  const overdue = scoped.filter((p) => isOverdue(p, today) && !(p.level === level && p.period_start === start));
  const editing = sp.tahrir ? plans.find((p) => p.id === Number(sp.tahrir)) ?? null : null;

  const q = (extraQ: Record<string, string | undefined>) => {
    const u = new URLSearchParams();
    const merged = { d: level === "hafta" ? undefined : level, s: start === periodStart(level, today) ? undefined : start, soha: area ? undefined : soha, ...extraQ };
    for (const [k, v] of Object.entries(merged)) if (v) u.set(k, v);
    const s = u.toString();
    return s ? `${path}?${s}` : path;
  };
  const here = q({});

  // Guruhlash: umumiy sahifada yo'nalish bo'yicha, yo'nalish ichida soha bo'yicha.
  const groups: { key: string; label: string; items: Plan[] }[] = dir
    ? dirDef!.areas
        .filter((a) => !soha || a.key === soha)
        .map((a) => ({ key: a.key, label: `${a.icon} ${a.label}`, items: list.filter((p) => p.area === a.key) }))
    : DIRS.map((d) => ({ key: d.key, label: `${d.icon} ${d.label}`, items: list.filter((p) => p.direction === d.key) }));
  const orphan = dir ? list.filter((p) => !dirDef!.areas.some((a) => a.key === p.area)) : [];
  if (orphan.length) groups.push({ key: "boshqa", label: "Boshqa", items: orphan });

  const parents = plans
    .filter((p) => (p.level === "yil" || p.level === "oy") && (!dir || p.direction === dir) && p.status !== "toxtatildi")
    .filter((p) => p.period_start.slice(0, 4) >= String(Number(today.slice(0, 4)) - 1))
    .sort((a, b) => (a.level === b.level ? b.period_start.localeCompare(a.period_start) : a.level === "yil" ? -1 : 1));

  return (
    <Shell active={active}>
      <h1>{title}</h1>
      <p className="sub">{sub}</p>
      {extra}
      {showTabs ? <RejaTabs dir={dir} /> : null}
      {sp.ok && OK[sp.ok] ? <div className="flash ok">{OK[sp.ok]}</div> : null}
      {sp.xato ? <div className="flash err">{XATO[sp.xato] ?? "Saqlab bo'lmadi, qayta urinib ko'ring."}</div> : null}
      {err ? <div className="notice small" style={{ marginBottom: 14 }}>⚠️ {err}</div> : null}

      {dir === null ? (
        <>
          <div className="notice small" style={{ marginBottom: 12 }}>{behindLine(sums)}</div>
          <div className="kpis kpis3">
            {sums.map((s) => <DirCard key={s.dir} s={s} href={dirOf(s.dir)!.plansHref} />)}
          </div>
        </>
      ) : mySum ? (
        <div className="kpis kpis3"><DirCard s={mySum} /></div>
      ) : null}
      <p className="small muted" style={{ marginTop: 8 }}>
        Chiziqdagi belgi vaqt bo&apos;yicha kutilgan darajani ko&apos;rsatadi: masalan oyning yarmi o&apos;tgan bo&apos;lsa, rejalarning taxminan yarmi bajarilgan bo&apos;lishi kerak.
      </p>

      {overdue.length ? (
        <>
          <h2 style={{ marginTop: 22 }}>⏰ Muddati o&apos;tgan rejalar</h2>
          <div className="card" style={{ padding: 0 }}>
            {overdue.slice(0, 12).map((p) => (
              <PlanRow key={p.id} p={p} today={today} back={here} showDir={!dir} showPeriod kids={kids.get(p.id) ?? []} parent={p.parent_id ? byId.get(p.parent_id) : undefined} />
            ))}
          </div>
          {overdue.length > 12 ? <div className="small muted" style={{ marginTop: 6 }}>Yana {overdue.length - 12} ta.</div> : null}
        </>
      ) : null}

      <h2 style={{ marginTop: 26 }} id="rejalar">Rejalar ro&apos;yxati</h2>
      <div className="row" style={{ marginBottom: 10 }}>
        <div className="seg links">
          {LEVELS.map((l) => (
            <Link key={l.key} href={q({ d: l.key === "hafta" ? undefined : l.key, s: undefined })} className={l.key === level ? "on" : ""}>{l.label}</Link>
          ))}
        </div>
        <div className="row small">
          <Link href={q({ s: shiftPeriod(level, start, -1) })} className="badge" aria-label="Oldingi">‹</Link>
          <b>{periodLabel(level, start)}</b>
          <Link href={q({ s: shiftPeriod(level, start, 1) })} className="badge" aria-label="Keyingi">›</Link>
          {start !== periodStart(level, today) ? <Link href={q({ s: undefined })} className="badge ok">Hozirgi</Link> : null}
        </div>
      </div>
      {dir && !area ? (
        <div className="row small" style={{ marginBottom: 12 }}>
          <Link href={q({ soha: undefined })} className={`badge${!soha ? " ok" : ""}`}>Hammasi</Link>
          {dirDef!.areas.map((a) => (
            <Link key={a.key} href={q({ soha: a.key })} className={`badge${soha === a.key ? " ok" : ""}`}>{a.icon} {a.label}</Link>
          ))}
        </div>
      ) : null}

      <div className="stack">
        {groups.map((g) =>
          g.items.length || dir ? (
            <div key={g.key} className="card" style={{ padding: 0 }}>
              <div className="pghead spread">
                <b>{g.label}</b>
                <span className="small muted">{g.items.length ? `${g.items.filter((p) => p.status === "bajarildi").length}/${g.items.length} bajarildi` : "reja yo'q"}</span>
              </div>
              {g.items.map((p) => (
                <PlanRow key={p.id} p={p} today={today} back={here} showDir={false} kids={kids.get(p.id) ?? []} parent={p.parent_id ? byId.get(p.parent_id) : undefined} />
              ))}
            </div>
          ) : null,
        )}
        {!dir && !list.length ? <div className="card muted small">{periodLabel(level, start)} uchun reja yo&apos;q.</div> : null}
      </div>

      <h2 style={{ marginTop: 26 }} id="yangi-reja">{editing ? "Rejani tahrirlash" : "Yangi reja"}</h2>
      <PlanForm
        key={editing?.id ?? "new"}
        dir={dir}
        area={soha}
        plan={editing}
        level={editing?.level ?? level}
        start={editing?.period_start ?? start}
        parents={parents.filter((p) => p.id !== editing?.id)}
        back={here}
        cancel={editing ? here : undefined}
      />
    </Shell>
  );
}

function PlanRow({ p, today, back, showDir, showPeriod, kids, parent }: { p: Plan; today: string; back: string; showDir: boolean; showPeriod?: boolean; kids: Plan[]; parent?: Plan }) {
  const prog = progressOf(p);
  const st = statusOf(p.status);
  const late = isOverdue(p, today);
  const kidProg = kids.map(progressOf).filter((v): v is number => v !== null);
  const kidAvg = kidProg.length ? kidProg.reduce((a, b) => a + b, 0) / kidProg.length : null;
  const editHref = `${back}${back.includes("?") ? "&" : "?"}tahrir=${p.id}#yangi-reja`;
  return (
    <div className="prow">
      <div className="spread">
        <div style={{ minWidth: 0, flex: "1 1 260px" }}>
          <div className={p.status === "bajarildi" ? "pdone" : ""}><b>{p.title}</b></div>
          <div className="row small" style={{ gap: 6, marginTop: 4 }}>
            <span className={`badge ${st.cls}`}>{st.label}</span>
            {p.priority === 1 ? <span className="badge err">Muhim</span> : null}
            {showDir ? <span className="badge">{dirOf(p.direction)?.icon} {dirOf(p.direction)?.label}</span> : null}
            {p.area !== "umumiy" ? <span className="badge">{areaOf(p.direction, p.area).label}</span> : null}
            {showPeriod ? <span className="muted">{LEVELS.find((l) => l.key === p.level)!.label}: {periodLabel(p.level, p.period_start)}</span> : null}
            {p.due_date ? <span className={late ? "perr" : "muted"}>muddat {dayLabel(p.due_date)}</span> : late ? <span className="perr">davr tugagan</span> : null}
          </div>
        </div>
        <div className="row" style={{ gap: 2 }}>
          <Link href={editHref} className="icon small" aria-label="Tahrirlash">✏️</Link>
          <form action={deletePlanAction}>
            <input type="hidden" name="id" value={p.id} />
            <input type="hidden" name="back" value={back} />
            <button className="icon" aria-label="O'chirish" title="O'chirish">🗑</button>
          </form>
        </div>
      </div>
      <div className="spread small" style={{ marginTop: 6 }}>
        <span className="muted">
          {p.target ? `${fmtNum(p.current ?? 0)} / ${fmtNum(p.target)}${p.unit ? ` ${p.unit}` : ""}` : "Bajarilish"}
        </span>
        <b>{pctTxt(prog)}</b>
      </div>
      <Bar value={prog} />
      {parent ? <div className="small muted" style={{ marginTop: 6 }}>↳ {LEVELS.find((l) => l.key === parent.level)!.plural} maqsad: {parent.title}</div> : null}
      {kids.length ? <div className="small muted" style={{ marginTop: 4 }}>Ichida {kids.length} ta reja, o&apos;rtacha {pctTxt(kidAvg)} bajarilgan</div> : null}
      {p.note ? <div className="small muted pnote">{p.note}</div> : null}
      <div className="row pbtns">
        {STATUSES.filter((s) => s.key !== p.status).map((s) => (
          <form key={s.key} action={setPlanStatusAction}>
            <input type="hidden" name="id" value={p.id} />
            <input type="hidden" name="status" value={s.key} />
            <input type="hidden" name="back" value={back} />
            <button className="ghost">{s.key === "bajarildi" ? "✓ " : ""}{s.label}</button>
          </form>
        ))}
        {p.target ? (
          <form action={setPlanCurrentAction} className="row" style={{ gap: 6 }}>
            <input type="hidden" name="id" value={p.id} />
            <input type="hidden" name="back" value={back} />
            <input name="current" inputMode="decimal" placeholder="Hozirgi qiymat" defaultValue={p.current ?? ""} style={{ width: 130 }} aria-label="Hozirgi qiymat" />
            <button className="ghost">Saqlash</button>
          </form>
        ) : null}
      </div>
    </div>
  );
}

function PlanForm({ dir, area, plan, level, start, parents, back, cancel }: { dir: DirKey | null; area?: string; plan: Plan | null; level: Level; start: string; parents: Plan[]; back: string; cancel?: string }) {
  const d = plan?.direction ?? dir;
  const areas = dirOf(d)?.areas ?? [];
  return (
    <form action={savePlanAction} className="card stack">
      {plan ? <input type="hidden" name="id" value={plan.id} /> : null}
      <input type="hidden" name="back" value={back} />
      <div className="field">
        <label>Reja nomi</label>
        <input name="title" required maxLength={300} defaultValue={plan?.title ?? ""} placeholder="Masalan: 12 ta kitob o'qish" />
      </div>
      <div className="fields">
        {dir && !plan ? (
          <input type="hidden" name="direction" value={dir} />
        ) : (
          <div>
            <label>Yo&apos;nalish</label>
            <select name="direction" defaultValue={d ?? "biznes"}>
              {DIRS.map((x) => <option key={x.key} value={x.key}>{x.icon} {x.label}</option>)}
            </select>
          </div>
        )}
        {d ? (
          <div>
            <label>Soha</label>
            <select name="area" defaultValue={plan?.area ?? area ?? "umumiy"}>
              {areas.map((a) => <option key={a.key} value={a.key}>{a.icon} {a.label}</option>)}
            </select>
          </div>
        ) : (
          <div>
            <label>Soha</label>
            <select name="area" defaultValue="umumiy">
              <option value="umumiy">⭐ Umumiy</option>
              {DIRS.flatMap((x) => x.areas.filter((a) => a.key !== "umumiy").map((a) => <option key={`${x.key}-${a.key}`} value={a.key}>{x.label} › {a.label}</option>))}
            </select>
          </div>
        )}
        <div>
          <label>Qaysi davr rejasi</label>
          <select name="level" defaultValue={level}>
            {LEVELS.map((l) => <option key={l.key} value={l.key}>{l.plural}</option>)}
          </select>
        </div>
        <div>
          <label>Davrdagi istalgan kun</label>
          <input type="date" name="period" defaultValue={start} />
        </div>
      </div>
      <div className="fields">
        <div>
          <label>Raqamli maqsad (ixtiyoriy)</label>
          <input name="target" inputMode="decimal" defaultValue={plan?.target ?? ""} placeholder="12" />
        </div>
        <div>
          <label>Hozirgi qiymat</label>
          <input name="current" inputMode="decimal" defaultValue={plan?.current ?? ""} placeholder="0" />
        </div>
        <div>
          <label>Birlik</label>
          <input name="unit" maxLength={30} defaultValue={plan?.unit ?? ""} placeholder="kitob, so'm, video" />
        </div>
        <div>
          <label>Muddat (ixtiyoriy)</label>
          <input type="date" name="due_date" defaultValue={plan?.due_date ?? ""} />
        </div>
      </div>
      <div className="fields">
        <div>
          <label>Holat</label>
          <select name="status" defaultValue={plan?.status ?? "rejada"}>
            {STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </div>
        <div>
          <label>Muhimligi</label>
          <select name="priority" defaultValue={String(plan?.priority ?? 2)}>
            {PRIORITIES.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
          </select>
        </div>
        <div style={{ gridColumn: "span 2" }}>
          <label>Qaysi katta maqsadga xizmat qiladi</label>
          <select name="parent_id" defaultValue={String(plan?.parent_id ?? "")}>
            <option value="">— yo&apos;q —</option>
            {parents.map((p) => (
              <option key={p.id} value={p.id}>
                {dir ? "" : `${dirOf(p.direction)?.label} · `}{periodLabel(p.level, p.period_start)}: {p.title}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="field">
        <label>Izoh</label>
        <textarea name="note" maxLength={4000} defaultValue={plan?.note ?? ""} style={{ minHeight: 70 }} />
      </div>
      <div className="row">
        <SubmitButton pending="Saqlanmoqda…">{plan ? "Saqlash" : "Reja qo'shish"}</SubmitButton>
        {cancel ? <Link href={cancel} className="btn ghost">Bekor qilish</Link> : null}
        <span className="small muted">Raqamli maqsad bo&apos;lsa, foiz hozirgi qiymatdan hisoblanadi. Bo&apos;lmasa: Rejada 0%, Jarayonda 50%, Bajarildi 100%.</span>
      </div>
      <div className="small muted">Davr: {LEVELS.find((l) => l.key === level)!.label.toLowerCase()} {periodLabel(level, start)} ({dayLabel(start)} – {dayLabel(periodEnd(level, start))}).</div>
    </form>
  );
}
