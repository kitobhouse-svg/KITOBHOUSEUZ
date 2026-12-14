import SubmitButton from "@/components/SubmitButton";
import type { Account, Category } from "@/lib/finance";
import { addDays, todayTashkent } from "@/lib/personal";
import { addEntry } from "@/app/moliya/actions";

/** Sodda kirim yoki chiqim shakli: summa, hisob, toifa, sana, izoh. */
export default function QuickEntry({ type, accounts, cats, back }: { type: "kirim" | "chiqim"; accounts: Account[]; cats: Category[]; back: string }) {
  const today = todayTashkent();
  const list = cats.filter((c) => c.type === type && !c.is_archived);
  const isIn = type === "kirim";
  return (
    <form id={isIn ? "kirim" : "yangi"} action={addEntry} className={`card stack qentry ${isIn ? "in" : "out"}`}>
      <input type="hidden" name="back" value={back} />
      <h2 style={{ margin: 0 }}>{isIn ? "➕ Kirim" : "➖ Chiqim"}</h2>
      <div className="qgrid">
        <div>
          <label>Summa</label>
          <input name="amount" inputMode="decimal" placeholder="45 000 yoki 1,5 mln" required autoComplete="off" />
        </div>
        <div>
          <label>Hisob</label>
          <select name="account_id" defaultValue={String(accounts[0]?.id ?? "")}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.icon} {a.name}
                {a.currency === "USD" ? " ($)" : ""}
              </option>
            ))}
            {accounts.length === 0 ? <option value="">— hisobsiz</option> : null}
          </select>
        </div>
        <div>
          <label>Toifa</label>
          <select name="category" defaultValue={list[0] ? `${type}|${list[0].name}` : `${type}|Boshqa`}>
            {list.map((c) => (
              <option key={c.id} value={`${type}|${c.name}`}>
                {c.icon} {c.name}
              </option>
            ))}
            {list.length === 0 ? <option value={`${type}|Boshqa`}>Boshqa</option> : null}
          </select>
        </div>
        <div>
          <label>Sana</label>
          <input name="entry_date" type="date" defaultValue={today} max={addDays(today, 1)} />
        </div>
      </div>
      <div>
        <label>Izoh</label>
        <input name="note" placeholder="ixtiyoriy" autoComplete="off" />
      </div>
      <SubmitButton className={isIn ? "btn-in" : "btn-out"} pending="Saqlanmoqda…">
        {isIn ? "Kirimni yozish" : "Chiqimni yozish"}
      </SubmitButton>
    </form>
  );
}
