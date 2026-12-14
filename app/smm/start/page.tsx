import Shell from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
import { getChecklist } from "@/lib/smm";
import { addCheckAction, deleteCheckAction, toggleCheckAction } from "../actions";
import { Bar, SmmHeader, type SmmSearch } from "../_ui";

export const dynamic = "force-dynamic";

export default async function SmmStart({ searchParams }: { searchParams: Promise<SmmSearch> }) {
  const sp = await searchParams;
  const checks = await getChecklist();
  const groups: string[] = [];
  for (const c of checks) if (!groups.includes(c.group_name)) groups.push(c.group_name);
  const done = checks.filter((c) => c.done).length;

  return (
    <Shell active="smm">
      <SmmHeader active="start" sp={sp} sub={<>Boshlashdan oldingi ishlar · {done} / {checks.length} bajarildi</>} />
      <div className="card" style={{ marginBottom: 14 }}>
        <Bar value={checks.length ? done / checks.length : 0} />
      </div>

      {groups.map((g) => {
        const list = checks.filter((c) => c.group_name === g);
        const d = list.filter((c) => c.done).length;
        return (
          <div key={g} className="card">
            <div className="spread">
              <h2>{g}</h2>
              <span className={`badge${d === list.length ? " ok" : ""}`}>{d} / {list.length}</span>
            </div>
            {list.map((c) => (
              <div key={c.id} id={`c${c.id}`} className="lrow spread" style={{ alignItems: "center", flexWrap: "nowrap" }}>
                <form action={toggleCheckAction} style={{ flex: 1 }}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="done" value={c.done ? "0" : "1"} />
                  <input type="hidden" name="back" value="/smm/start" />
                  <button type="submit" className="chk" aria-pressed={c.done}>
                    <span className={`box${c.done ? " on" : ""}`}>{c.done ? "✓" : ""}</span>
                    <span style={c.done ? { textDecoration: "line-through", color: "var(--muted)" } : undefined}>{c.text}</span>
                  </button>
                </form>
                <form action={deleteCheckAction}>
                  <input type="hidden" name="id" value={c.id} />
                  <button className="icon" title="O'chirish" aria-label="O'chirish">✕</button>
                </form>
              </div>
            ))}
          </div>
        );
      })}

      <form action={addCheckAction} className="card">
        <h2>＋ Yangi band</h2>
        <div className="fields">
          <div>
            <label>Guruh</label>
            <input name="group_name" list="smm-groups" defaultValue={groups[groups.length - 1] ?? ""} />
            <datalist id="smm-groups">{groups.map((g) => <option key={g} value={g} />)}</datalist>
          </div>
          <div style={{ gridColumn: "span 2" }}>
            <label>Nima qilish kerak</label>
            <input name="text" required />
          </div>
        </div>
        <div style={{ marginTop: 12 }}><SubmitButton pending="Qo'shilmoqda…">Qo&apos;shish</SubmitButton></div>
      </form>
    </Shell>
  );
}
