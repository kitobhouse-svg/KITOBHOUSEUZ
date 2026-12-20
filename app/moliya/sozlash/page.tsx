import Shell from "@/components/Shell";
import MoliyaTabs from "@/components/fin/MoliyaTabs";
import SubmitButton from "@/components/SubmitButton";
import { catTree, fmt, getCategories, getCbuRate, NEED_LABEL, type Category } from "@/lib/finance";
import { getSetting } from "@/lib/db";
import { addCategory, setUsdRate, updateCategory } from "../actions";
import Ico from "@/components/Ico";

export const dynamic = "force-dynamic";

type SP = { ok?: string; xato?: string };
const BACK = "/moliya/sozlash";

export default async function SozlashPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  let cats: Category[] = [];
  let manual = "";
  let cbu: { rate: number; date: string } | null = null;
  let err: string | null = null;
  try {
    const r = await Promise.all([getCategories(true), getSetting("fin_usd_rate"), getCbuRate()]);
    cats = r[0];
    manual = r[1] ?? "";
    cbu = r[2];
  } catch (e) {
    err = (e as Error).message;
  }

  return (
    <Shell active="moliya">
      <h1 className="ptitle"><Ico e="⚙️" size={44} /> Sozlash</h1>
      <p className="sub">Dollar kursi va toifalar daraxti. Toifa nomini o&apos;zgartirsangiz, eski yozuvlar ham yangi nomga o&apos;tadi.</p>
      <MoliyaTabs active="sozlash" ok={sp.ok} xato={sp.xato} />
      {err ? <div className="notice small" style={{ marginBottom: 14 }}>⚠️ {err}</div> : null}

      <div className="card">
        <h2>💵 Dollar kursi</h2>
        <p className="small muted" style={{ marginTop: 0 }}>
          Dollar hisoblardagi pul umumiy boylikka shu kurs bilan qo&apos;shiladi.{" "}
          {cbu ? <>Markaziy bank kursi ({cbu.date}): <b>{fmt(cbu.rate)} so&apos;m</b>.</> : "Markaziy bank kursini hozir o'qib bo'lmadi."}
          {manual ? <> Hozir qo&apos;lda kiritilgan kurs ishlatilmoqda: <b>{fmt(Number(manual))} so&apos;m</b>.</> : null}
        </p>
        <form action={setUsdRate} className="row">
          <input type="hidden" name="back" value={BACK} />
          <input name="rate" inputMode="decimal" placeholder="Masalan 12 850 (bo'sh = Markaziy bank)" defaultValue={manual} style={{ maxWidth: 280 }} />
          <SubmitButton pending="Saqlanmoqda…">Saqlash</SubmitButton>
        </form>
      </div>

      {(["chiqim", "kirim"] as const).map((type) => (
        <div className="card" key={type} style={{ marginTop: 14, padding: 0 }}>
          <h2 style={{ padding: "14px 16px 0" }}>{type === "chiqim" ? "🔻 Chiqim toifalari" : "🔺 Kirim toifalari"}</h2>
          {type === "chiqim" ? (
            <p className="small muted" style={{ padding: "0 16px", marginTop: 0 }}>
              «Zarur» = yashash uchun shart (uy, ovqat, transport, dori). «Ixtiyoriy» = qisqartirsa bo&apos;ladigan (kafe, dam olish, xaridlar). «Biznes» = Kitob House xarajati, shaxsiy tahlilga kirmaydi.
            </p>
          ) : null}
          {catTree(cats, type).map(({ group, children }) => (
            <details key={group.id} className="brow">
              <summary>
                <b>{group.icon} {group.name}</b>
                {group.need ? <span className="badge" style={{ marginLeft: 6 }}>{NEED_LABEL[group.need]}</span> : null}
                {group.is_archived ? <span className="badge warn" style={{ marginLeft: 6 }}>yashirilgan</span> : null}
                <span className="small muted"> · {children.length} ta ichki</span>
              </summary>
              <div className="stack" style={{ marginTop: 10 }}>
                <CatForm c={group} />
                {children.map((ch) => (
                  <CatForm key={ch.id} c={ch} child />
                ))}
                <form action={addCategory} className="row small">
                  <input type="hidden" name="back" value={BACK} />
                  <input type="hidden" name="type" value={type} />
                  <input type="hidden" name="parent_id" value={group.id} />
                  <input type="hidden" name="need" value={group.need ?? ""} />
                  <input name="name" placeholder={`«${group.name}» ichiga yangi toifa`} required style={{ maxWidth: 260 }} />
                  <SubmitButton className="ghost" pending="…">＋ Qo&apos;shish</SubmitButton>
                </form>
              </div>
            </details>
          ))}
          <form action={addCategory} className="row brow small">
            <input type="hidden" name="back" value={BACK} />
            <input type="hidden" name="type" value={type} />
            <input name="icon" placeholder="🙂" style={{ width: 56 }} maxLength={8} />
            <input name="name" placeholder="Yangi guruh nomi" required style={{ maxWidth: 220 }} />
            {type === "chiqim" ? (
              <select name="need" defaultValue="zarur">
                <option value="zarur">Zarur</option>
                <option value="ixtiyoriy">Ixtiyoriy</option>
                <option value="biznes">Biznes</option>
              </select>
            ) : null}
            <SubmitButton className="ghost" pending="…">＋ Guruh</SubmitButton>
          </form>
        </div>
      ))}
    </Shell>
  );
}

function CatForm({ c, child = false }: { c: Category; child?: boolean }) {
  return (
    <form action={updateCategory} className="row small" style={{ paddingLeft: child ? 18 : 0 }}>
      <input type="hidden" name="back" value={BACK} />
      <input type="hidden" name="id" value={c.id} />
      <input type="hidden" name="type" value={c.type} />
      <input type="hidden" name="old_name" value={c.name} />
      <input name="name" defaultValue={c.name} style={{ maxWidth: 220 }} aria-label="Toifa nomi" />
      {c.type === "chiqim" ? (
        <select name="need" defaultValue={c.need ?? ""} aria-label="Turi">
          <option value="">—</option>
          <option value="zarur">Zarur</option>
          <option value="ixtiyoriy">Ixtiyoriy</option>
          <option value="biznes">Biznes</option>
        </select>
      ) : null}
      <label className="check">
        <input type="checkbox" name="is_archived" defaultChecked={c.is_archived} /> yashirish
      </label>
      <SubmitButton className="ghost" pending="…">Saqlash</SubmitButton>
    </form>
  );
}
