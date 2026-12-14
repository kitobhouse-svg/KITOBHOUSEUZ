import Link from "next/link";
import Shell from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
import { tashkentToday } from "@/lib/billz";
import { AREAS, STATUS, getTasks, hafta, sana, type Task, type TaskStatus } from "@/lib/smm";
import { deleteTaskAction, saveTaskAction, setTaskStatusAction } from "../actions";
import { Bar, SmmHeader, type SmmSearch } from "../_ui";

export const dynamic = "force-dynamic";

const ST_BADGE: Record<TaskStatus, string> = { todo: "", doing: " warn", done: " ok" };

export default async function SmmTasks({ searchParams }: { searchParams: Promise<SmmSearch> }) {
  const sp = await searchParams;
  const all = await getTasks();
  const today = tashkentToday();
  const holat = sp.holat && sp.holat in STATUS ? (sp.holat as TaskStatus) : null;
  const soha = sp.soha && AREAS.includes(sp.soha) ? sp.soha : null;
  const list = all.filter((t) => (!holat || t.status === holat) && (!soha || t.area === soha));
  const q = (h: string | null, s: string | null) => {
    const u = new URLSearchParams();
    if (h) u.set("holat", h);
    if (s) u.set("soha", s);
    const x = u.toString();
    return x ? `/smm/vazifalar?${x}` : "/smm/vazifalar";
  };
  const here = q(holat, soha);
  const areas = AREAS.map((a) => {
    const ts = all.filter((t) => t.area === a);
    return { a, n: ts.length, d: ts.filter((t) => t.status === "done").length };
  }).filter((x) => x.n > 0);

  return (
    <Shell active="smm">
      <SmmHeader active="vazifalar" sp={sp} sub={<>{all.filter((t) => t.status === "done").length} / {all.length} bajarildi</>} />

      <details className="card" style={{ marginBottom: 14 }}>
        <summary>＋ Yangi vazifa</summary>
        <div style={{ marginTop: 12 }}>
          <TaskForm back={here} />
        </div>
      </details>

      <div className="row small" style={{ marginBottom: 8 }}>
        Holat:
        <Link href={q(null, soha)} className={`badge${!holat ? " ok" : ""}`}>Hammasi ({all.length})</Link>
        {(Object.keys(STATUS) as TaskStatus[]).map((k) => (
          <Link key={k} href={q(k, soha)} className={`badge${holat === k ? " ok" : ""}`}>
            {STATUS[k]} ({all.filter((t) => t.status === k).length})
          </Link>
        ))}
      </div>
      <div className="row small" style={{ marginBottom: 14 }}>
        Soha:
        <Link href={q(holat, null)} className={`badge${!soha ? " ok" : ""}`}>Hammasi</Link>
        {areas.map((x) => (
          <Link key={x.a} href={q(holat, x.a)} className={`badge${soha === x.a ? " ok" : ""}`}>{x.a}</Link>
        ))}
      </div>

      <div className="card item-list" style={{ padding: 0, marginBottom: 14 }}>
        {list.length === 0 ? <div style={{ padding: 16 }} className="muted">Bu tanlovda vazifa yo&apos;q.</div> : null}
        {list.map((t) => (
          <TaskRow key={t.id} t={t} today={today} back={here} />
        ))}
      </div>

      <div className="card">
        <h2>Sohalar bo&apos;yicha</h2>
        <div className="hlist">
          {areas.map((x) => (
            <div key={x.a} className="hrow">
              <div className="spread small">
                <Link href={q(holat, x.a)}>{x.a}</Link>
                <span>{x.d} / {x.n}</span>
              </div>
              <Bar value={x.n ? x.d / x.n : 0} color={x.d === x.n ? "var(--ok)" : undefined} />
            </div>
          ))}
        </div>
      </div>
    </Shell>
  );
}

function TaskRow({ t, today, back }: { t: Task; today: string; back: string }) {
  const late = t.task_date && t.task_date < today && t.status !== "done";
  return (
    <details className="brow" id={`t${t.id}`}>
      <summary>
        <div className="spread" style={{ alignItems: "center" }}>
          <div style={{ flex: "1 1 220px", minWidth: 0 }}>
            <div style={{ fontWeight: 600, ...(t.status === "done" ? { textDecoration: "line-through", color: "var(--muted)" } : {}) }}>{t.title}</div>
            <div className="small muted">
              {t.task_date ? <span style={late ? { color: "var(--err)" } : undefined}>📅 {sana(t.task_date)} {hafta(t.task_date)}{late ? " · kechikdi" : ""}</span> : "Sanasiz"} · {t.area}
            </div>
            {t.note ? <div className="small muted" style={{ whiteSpace: "pre-wrap" }}>{t.note}</div> : null}
          </div>
          <span className={`badge${ST_BADGE[t.status]}`}>{STATUS[t.status]}</span>
        </div>
      </summary>
      <div style={{ marginTop: 12 }}>
        <div className="row" style={{ marginBottom: 12 }}>
          {(Object.keys(STATUS) as TaskStatus[]).map((k) => (
            <form key={k} action={setTaskStatusAction}>
              <input type="hidden" name="id" value={t.id} />
              <input type="hidden" name="status" value={k} />
              <input type="hidden" name="back" value={back} />
              <button className={t.status === k ? "" : "ghost"} disabled={t.status === k} style={{ padding: "6px 12px" }}>{STATUS[k]}</button>
            </form>
          ))}
        </div>
        <TaskForm t={t} back={back} />
        <form action={deleteTaskAction} style={{ marginTop: 10 }}>
          <input type="hidden" name="id" value={t.id} />
          <input type="hidden" name="back" value={back} />
          <button className="danger" style={{ padding: "6px 12px" }}>O&apos;chirish</button>
        </form>
      </div>
    </details>
  );
}

function TaskForm({ t, back }: { t?: Task; back: string }) {
  return (
    <form action={saveTaskAction}>
      {t ? <input type="hidden" name="id" value={t.id} /> : null}
      <input type="hidden" name="back" value={back} />
      <div className="field"><label>Vazifa</label><input name="title" defaultValue={t?.title} required /></div>
      <div className="fields" style={{ marginTop: 12 }}>
        <div>
          <label>Soha</label>
          <select name="area" defaultValue={t?.area ?? "Instagram · Reels"}>
            {AREAS.map((a) => <option key={a}>{a}</option>)}
          </select>
        </div>
        <div><label>Sana</label><input type="date" name="task_date" defaultValue={t?.task_date ?? ""} /></div>
        <div>
          <label>Holat</label>
          <select name="status" defaultValue={t?.status ?? "todo"}>
            {(Object.keys(STATUS) as TaskStatus[]).map((k) => <option key={k} value={k}>{STATUS[k]}</option>)}
          </select>
        </div>
      </div>
      <div className="field" style={{ marginTop: 12 }}>
        <label>Izoh</label>
        <textarea name="note" defaultValue={t?.note} style={{ minHeight: 60 }} />
      </div>
      <div style={{ marginTop: 12 }}><SubmitButton pending="Saqlanmoqda…">{t ? "Saqlash" : "Qo'shish"}</SubmitButton></div>
    </form>
  );
}
