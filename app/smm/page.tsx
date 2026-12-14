import Link from "next/link";
import Shell from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
import { tashkentToday } from "@/lib/billz";
import { daysLeft, fmtNum, getChecklist, getContent, getMetrics, getProject, getTasks, metricProgress, sana, type Metric } from "@/lib/smm";
import { deleteMetricAction, saveMetricsAction, saveProjectAction } from "./actions";
import { Bar, SmmHeader, type SmmSearch } from "./_ui";

export const dynamic = "force-dynamic";

const inp = (v: number | null) => (v === null ? "" : String(v));

export default async function SmmHome({ searchParams }: { searchParams: Promise<SmmSearch> }) {
  const sp = await searchParams;
  const [p, metrics, checks, tasks, content] = await Promise.all([getProject(), getMetrics(), getChecklist(), getTasks(), getContent()]);
  const today = tashkentToday();
  const done = tasks.filter((t) => t.status === "done").length;
  const doing = tasks.filter((t) => t.status === "doing").length;
  const cDone = checks.filter((c) => c.done).length;
  const left = daysLeft(p, today);
  const todayTasks = tasks.filter((t) => t.task_date === today && t.status !== "done");
  const late = tasks.filter((t) => t.task_date && t.task_date < today && t.status !== "done");

  return (
    <Shell active="smm">
      <SmmHeader active="umumiy" sp={sp} sub={<>{p.name} · {sana(p.start_date)} – {sana(p.end_date)}.{p.end_date.slice(0, 4)}</>} />

      {p.goal ? (
        <div className="card" style={{ marginBottom: 14 }}>
          <div className="muted small">Asosiy maqsad</div>
          <div style={{ whiteSpace: "pre-wrap", marginTop: 4 }}>{p.goal}</div>
        </div>
      ) : null}

      <div className="kpis" style={{ marginBottom: 14 }}>
        <div className="card">
          <div className="muted small">Vazifalar bajarildi</div>
          <div className="kv">{tasks.length ? Math.round((done / tasks.length) * 100) : 0}%</div>
          <div className="small muted">{done} / {tasks.length} · jarayonda {doing}</div>
          <Bar value={tasks.length ? done / tasks.length : 0} />
        </div>
        <div className="card">
          <div className="muted small">Qolgan kunlar</div>
          <div className="kv">{left}</div>
          <div className="small muted">{today < p.start_date ? `${sana(p.start_date)} da boshlanadi` : today > p.end_date ? "Loyiha tugagan" : `${sana(p.end_date)} gacha`}</div>
        </div>
        <div className="card">
          <div className="muted small">Start checklist</div>
          <div className="kv">{checks.length ? Math.round((cDone / checks.length) * 100) : 0}%</div>
          <div className="small muted">{cDone} / {checks.length}</div>
          <Bar value={checks.length ? cDone / checks.length : 0} />
        </div>
        <div className="card">
          <div className="muted small">Chiqqan kontent</div>
          <div className="kv">{content.length}</div>
          <div className="small muted">{content.filter((c) => c.result === "Uchdi").length} tasi uchdi</div>
        </div>
      </div>

      {todayTasks.length || late.length ? (
        <div className="card" style={{ marginBottom: 14 }}>
          <h2>Bugun va kechikkan vazifalar</h2>
          {[...late, ...todayTasks].map((t) => (
            <div key={t.id} className="lrow spread small">
              <span>{t.task_date && t.task_date < today ? <span className="badge err">kechikdi {sana(t.task_date)}</span> : <span className="badge warn">bugun</span>} {t.title}</span>
              <span className="muted">{t.area}</span>
            </div>
          ))}
          <div className="small" style={{ marginTop: 8 }}><Link href="/smm/vazifalar" className="muted">Barcha vazifalar →</Link></div>
        </div>
      ) : null}

      <form action={saveMetricsAction} className="card" id="korsatkichlar" style={{ marginBottom: 14 }}>
        <div className="spread">
          <h2>Ko&apos;rsatkichlar: A nuqta → Hozir → B nuqta</h2>
          <SubmitButton pending="Saqlanmoqda…">Saqlash</SubmitButton>
        </div>
        <p className="small muted" style={{ marginTop: -6 }}>A — boshlanishdagi raqam, Hozir — oxirgi o&apos;lchov, B — maqsad. Chiziq A dan B gacha qancha yurilganini ko&apos;rsatadi.</p>
        {metrics.map((m) => (
          <MetricRow key={m.id} m={m} />
        ))}
        <div className="lrow">
          <div className="small muted" style={{ marginBottom: 6 }}>＋ Yangi ko&apos;rsatkich</div>
          <div className="mrow">
            <input name="new_name" placeholder="Nomi" />
            <input name="new_a" inputMode="decimal" placeholder="A" />
            <input name="new_now" inputMode="decimal" placeholder="Hozir" />
            <input name="new_b" inputMode="decimal" placeholder="B" />
          </div>
        </div>
      </form>

      <details className="card" style={{ marginBottom: 14 }}>
        <summary>⚙️ Loyiha: nomi, sanalari, maqsadi</summary>
        <form action={saveProjectAction} style={{ marginTop: 12 }}>
          <div className="fields">
            <div><label>Nomi</label><input name="name" defaultValue={p.name} /></div>
            <div><label>Boshlanishi</label><input type="date" name="start_date" defaultValue={p.start_date} required /></div>
            <div><label>Tugashi</label><input type="date" name="end_date" defaultValue={p.end_date} required /></div>
          </div>
          <div className="field" style={{ marginTop: 12 }}>
            <label>Asosiy maqsad</label>
            <textarea name="goal" defaultValue={p.goal} style={{ minHeight: 80 }} placeholder="Masalan: 30 dekabrgacha Instagramdan haftasiga 20 ta buyurtma" />
          </div>
          <div style={{ marginTop: 12 }}><SubmitButton pending="Saqlanmoqda…">Saqlash</SubmitButton></div>
        </form>
      </details>

      <details className="card">
        <summary>💬 Chatda yozib yangilash</summary>
        <div className="small" style={{ marginTop: 10, lineHeight: 1.7 }}>
          Claude bilan chatda shunday yozsangiz, shu yerga o&apos;zi yozib qo&apos;yadi:
          <br />• «SMM: Instagram obunachilar hozir 3 720»
          <br />• «SMM: 1-Reels chiqarish bajarildi» yoki «… jarayonda»
          <br />• «SMM: bugun Reels chiqdi, Pushkin haqida, 12 400 ko&apos;rish, qamrov 9 800, 310 layk, 25 saqlash, uchdi, 3 kishi yozdi, 1 sotuv»
          <br />• «SMM e&apos;tiroz: Directda, Atomic Habits, narx qimmat dedi, o&apos;ylab ko&apos;radi»
          <br />• «SMM checklist: Bio tayyor»
          <br />• «SMM 1-hafta: ishladi — Reels, ishlamadi — karusel»
        </div>
        <div className="small" style={{ marginTop: 10 }}>
          <a href="/smm/export" className="muted">⬇️ Barcha SMM ma&apos;lumotini yuklab olish (JSON)</a>
        </div>
      </details>
    </Shell>
  );
}

function MetricRow({ m }: { m: Metric }) {
  const pr = metricProgress(m);
  const diff = m.a_value !== null && m.now_value !== null ? m.now_value - m.a_value : null;
  return (
    <div className="lrow">
      <input type="hidden" name="id" value={m.id} />
      <div className="mrow">
        <input name={`name_${m.id}`} defaultValue={m.name} aria-label="Nomi" />
        <input name={`a_${m.id}`} defaultValue={inp(m.a_value)} inputMode="decimal" placeholder="A" aria-label="A nuqta" />
        <input name={`now_${m.id}`} defaultValue={inp(m.now_value)} inputMode="decimal" placeholder="Hozir" aria-label="Hozir" />
        <input name={`b_${m.id}`} defaultValue={inp(m.b_value)} inputMode="decimal" placeholder="B" aria-label="B nuqta" />
        <button className="icon" formAction={deleteMetricAction} name="del_id" value={m.id} title="O'chirish" aria-label={`${m.name} ko'rsatkichini o'chirish`} formNoValidate>✕</button>
      </div>
      <div className="spread small muted" style={{ marginTop: 4 }}>
        <span>
          {fmtNum(m.a_value)} → <b style={{ color: "var(--text)" }}>{fmtNum(m.now_value)}</b> → {fmtNum(m.b_value)}
          {diff !== null ? <> · {diff >= 0 ? "+" : ""}{fmtNum(diff)}</> : null}
        </span>
        <span>{pr === null ? (m.b_value === null ? "B nuqta yozilmagan" : m.now_value === null ? "Hozirgi raqam yozilmagan" : "") : `${Math.round(pr * 100)}%`}</span>
      </div>
      {pr !== null ? <Bar value={pr} color={pr >= 1 ? "var(--ok)" : undefined} /> : null}
    </div>
  );
}
