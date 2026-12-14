import SubmitButton from "@/components/SubmitButton";
import { catTree, type Account, type Category } from "@/lib/finance";
import { addDays, todayTashkent, type FinanceEntry } from "@/lib/personal";
import { addEntry, updateEntry } from "@/app/moliya/actions";

/** Kirim/chiqim shakli. Turi toifadan aniqlanadi (chiqim toifalari tepada). */
export default function EntryForm({
  accounts,
  cats,
  back,
  entry,
  title = "＋ Tez yozish",
}: {
  accounts: Account[];
  cats: Category[];
  back: string;
  entry?: FinanceEntry;
  title?: string;
}) {
  const today = todayTashkent();
  const exp = catTree(cats, "chiqim");
  const inc = catTree(cats, "kirim");
  const def = entry ? `${entry.type}|${entry.category}` : "chiqim|Ro'zg'or";
  const known = cats.some((c) => `${c.type}|${c.name}` === def);
  return (
    <form id={entry ? undefined : "yangi"} action={entry ? updateEntry : addEntry} className="card stack" style={{ marginBottom: 14 }}>
      <input type="hidden" name="back" value={back} />
      {entry ? <input type="hidden" name="id" value={entry.id} /> : null}
      <h2 style={{ margin: 0 }}>{title}</h2>
      <div className="fields">
        <div>
          <label>Summa</label>
          <input name="amount" inputMode="decimal" placeholder="45 000 yoki 1,5 mln" required autoComplete="off" defaultValue={entry ? String(entry.amount) : undefined} />
        </div>
        <div>
          <label>Toifa (kirim yoki chiqim)</label>
          <select name="category" defaultValue={def}>
            {!known ? <option value={def}>{entry?.category}</option> : null}
            {exp.map(({ group, children }) => (
              <optgroup key={group.id} label={`➖ ${group.icon} ${group.name}`}>
                {children.map((c) => (
                  <option key={c.id} value={`chiqim|${c.name}`}>{c.name}</option>
                ))}
                <option value={`chiqim|${group.name}`}>{group.name} (umumiy)</option>
              </optgroup>
            ))}
            {inc.map(({ group, children }) => (
              <optgroup key={group.id} label={`➕ KIRIM · ${group.name}`}>
                {children.map((c) => (
                  <option key={c.id} value={`kirim|${c.name}`}>{c.name}</option>
                ))}
                <option value={`kirim|${group.name}`}>{group.name} (kirim)</option>
              </optgroup>
            ))}
          </select>
        </div>
        <div>
          <label>Hisob</label>
          <select name="account_id" defaultValue={entry ? String(entry.account_id ?? "") : String(accounts[0]?.id ?? "")}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.icon} {a.name}{a.currency === "USD" ? " ($)" : ""}</option>
            ))}
            <option value="">— hisobsiz</option>
          </select>
        </div>
        <div>
          <label>Sana</label>
          <input name="entry_date" type="date" defaultValue={entry?.entry_date ?? today} max={addDays(today, 1)} />
        </div>
      </div>
      <div className="row" style={{ alignItems: "flex-end" }}>
        <div style={{ flex: 1, minWidth: 200 }}>
          <label>Izoh (ixtiyoriy)</label>
          <input name="note" placeholder="nima uchun, kimga" autoComplete="off" defaultValue={entry?.note} />
        </div>
        <SubmitButton pending="Saqlanmoqda…">{entry ? "Saqlash" : "Yozish"}</SubmitButton>
      </div>
    </form>
  );
}
