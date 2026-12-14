import Shell from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
import { addDays, tashkentToday } from "@/lib/billz";
import { STATUS, getContent, getObjections, getProject, getTasks, getWeekNotes, hafta, sana, weeksOf } from "@/lib/smm";
import { saveWeekAction, setTaskStatusAction } from "../actions";
import { Bar, SmmHeader, type SmmSearch } from "../_ui";

export const dynamic = "force-dynamic";

export default async function SmmWeekly({ searchParams }: { searchParams: Promise<SmmSearch> }) {
  const sp = await searchParams;
  const [p, tasks, notes, content, objections] = await Promise.all([getProject(), getTasks(), getWeekNotes(), getContent(), getObjections()]);
  const today = tashkentToday();
  const weeks = weeksOf(p);
  const undated = tasks.filter((t) => !t.task_date || t.task_date < p.start_date || t.task_date > p.end_date);

  return (
    <Shell active="smm">
      <SmmHeader active="haftalik" sp={sp} sub={<>{weeks.length} hafta · {sana(p.start_date)} – {sana(p.end_date)}</>} />

      {weeks.map((w) => {
        const wt = tasks.filter((t) => t.task_date && t.task_date >= w.start && t.task_date <= w.end);
        const wd = wt.filter((t) => t.status === "done").length;
        const wc = content.filter((c) => c.published_on >= w.start && c.published_on <= w.end).length;
        const wo = objections.filter((o) => o.obj_date >= w.start && o.obj_date <= w.end).length;
        const now = today >= w.start && today <= w.end;
        const note = notes[w.start];
        const days: string[] = [];
        for (let d = w.start; d <= w.end; d = addDays(d, 1)) days.push(d);
        return (
          <div key={w.start} id={`w${w.start}`} className="card" style={now ? { borderColor: "var(--accent)" } : undefined}>
            <div className="spread">
              <h2>{w.n}-hafta · {sana(w.start)} – {sana(w.end)} {now ? <span className="badge ok">shu hafta</span> : null}</h2>
              <span className="small muted">Vazifa {wd}/{wt.length} · Kontent {wc} · E&apos;tiroz {wo}</span>
            </div>
            <Bar value={wt.length ? wd / wt.length : 0} />
            {note?.focus ? <div className="small" style={{ marginTop: 8 }}><b>Fokus:</b> {note.focus}</div> : null}

            <div style={{ marginTop: 10 }}>
              {days.map((d) => {
                const dt = wt.filter((t) => t.task_date === d);
                return (
                  <div key={d} className="lrow" style={d === today ? { background: "var(--accent-soft)", borderRadius: 8, padding: "8px 8px" } : undefined}>
                    <div className="small muted" style={{ fontWeight: 600 }}>{hafta(d)} {sana(d)}{d === today ? " · bugun" : ""}</div>
                    {dt.length === 0 ? <div className="small muted">—</div> : null}
                    {dt.map((t) => (
                      <form key={t.id} action={setTaskStatusAction} className="small" style={{ marginTop: 2 }}>
                        <input type="hidden" name="id" value={t.id} />
                        <input type="hidden" name="status" value={t.status === "done" ? "todo" : "done"} />
                        <input type="hidden" name="back" value="/smm/haftalik" />
                        <button type="submit" className="chk" title={t.status === "done" ? "Qaytarish" : "Bajarildi deb belgilash"}>
                          <span className={`box${t.status === "done" ? " on" : ""}`}>{t.status === "done" ? "✓" : ""}</span>
                          <span style={t.status === "done" ? { textDecoration: "line-through", color: "var(--muted)" } : undefined}>
                            {t.title} <span className="muted">· {t.area}{t.status === "doing" ? ` · ${STATUS.doing}` : ""}</span>
                          </span>
                        </button>
                      </form>
                    ))}
                  </div>
                );
              })}
            </div>

            <details style={{ marginTop: 12 }} open={Boolean(note && (note.worked || note.not_worked || note.next_week))}>
              <summary className="small">📝 Hafta izohlari</summary>
              <form action={saveWeekAction} style={{ marginTop: 10 }}>
                <input type="hidden" name="week_start" value={w.start} />
                <div className="field"><label>Haftaning fokusi</label><input name="focus" defaultValue={note?.focus ?? ""} /></div>
                <div className="fields" style={{ marginTop: 12 }}>
                  <div><label>Nima ishladi</label><textarea name="worked" defaultValue={note?.worked ?? ""} style={{ minHeight: 80 }} /></div>
                  <div><label>Nima ishlamadi</label><textarea name="not_worked" defaultValue={note?.not_worked ?? ""} style={{ minHeight: 80 }} /></div>
                  <div><label>Keyingi haftaga</label><textarea name="next_week" defaultValue={note?.next_week ?? ""} style={{ minHeight: 80 }} /></div>
                </div>
                <div style={{ marginTop: 12 }}><SubmitButton pending="Saqlanmoqda…">Saqlash</SubmitButton></div>
              </form>
            </details>
          </div>
        );
      })}

      {undated.length ? (
        <div className="card">
          <h2>Loyiha sanalaridan tashqari vazifalar</h2>
          {undated.map((t) => (
            <div key={t.id} className="lrow small spread">
              <span>{t.title}</span>
              <span className="muted">{t.task_date ? sana(t.task_date) : "sanasiz"} · {STATUS[t.status]}</span>
            </div>
          ))}
        </div>
      ) : null}
    </Shell>
  );
}
