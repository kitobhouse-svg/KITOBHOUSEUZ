import Link from "next/link";
import Shell from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
import { hasDb } from "@/lib/db";
import { STAFF_AREAS } from "@/lib/access";
import { listStaff, requireOwner, type Staff } from "@/lib/staff";
import { addStaff, removeStaff, resetStaffPassword, saveStaffSections, toggleStaff } from "./actions";
import Ico from "@/components/Ico";

export const dynamic = "force-dynamic";

const when = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("uz-UZ", { timeZone: "Asia/Tashkent", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "hali kirmagan";

function AreaChecks({ selected }: { selected: string[] }) {
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="small muted">🏪 Do&apos;konlar bo&apos;limidan nimalarni ko&apos;radi:</div>
      {STAFF_AREAS.map((a) => (
        <label key={a.key} className="row small" style={{ gap: 8 }}>
          <input type="checkbox" name="sections" value={a.key} defaultChecked={selected.includes(a.key)} style={{ width: "auto" }} /> {a.label}
        </label>
      ))}
    </div>
  );
}

function StaffCard({ s }: { s: Staff }) {
  const locked = s.locked_until && new Date(s.locked_until).getTime() > Date.now();
  return (
    <div className="card stack">
      <div className="spread">
        <div>
          <b>{s.name}</b> <span className="small muted">· login: {s.login}</span>{" "}
          {s.is_active ? <span className="badge ok">faol</span> : <span className="badge err">o&apos;chirilgan</span>}
          {locked ? <span className="badge warn" style={{ marginLeft: 6 }}>xato parol tufayli 15 daqiqa bloklangan</span> : null}
          <div className="small muted">Oxirgi kirish: {when(s.last_login_at)}</div>
        </div>
        <form action={toggleStaff}>
          <input type="hidden" name="id" value={s.id} />
          <button type="submit" className={s.is_active ? "danger" : ""}>{s.is_active ? "⛔ Kirishni o'chirish" : "✅ Qayta yoqish"}</button>
        </form>
      </div>

      <details>
        <summary>Ruxsatlar va ism</summary>
        <form action={saveStaffSections} className="stack" style={{ marginTop: 10 }}>
          <input type="hidden" name="id" value={s.id} />
          <div><label>Ismi</label><input name="name" maxLength={60} defaultValue={s.name} /></div>
          <AreaChecks selected={s.sections} />
          <SubmitButton pending="Saqlanmoqda…">Saqlash</SubmitButton>
        </form>
      </details>

      <details>
        <summary>Yangi parol berish</summary>
        <form action={resetStaffPassword} className="stack" style={{ marginTop: 10 }}>
          <input type="hidden" name="id" value={s.id} />
          <div><label>Yangi parol (kamida 8 belgi)</label><input name="password" type="password" autoComplete="new-password" minLength={8} required /></div>
          <SubmitButton pending="Saqlanmoqda…">Parolni almashtirish</SubmitButton>
          <div className="small muted">Almashtirilgach xodim telefonida ham qaytadan kirishi kerak bo&apos;ladi.</div>
        </form>
      </details>

      <details>
        <summary>Butunlay o&apos;chirish</summary>
        <form action={removeStaff} className="stack" style={{ marginTop: 10 }}>
          <input type="hidden" name="id" value={s.id} />
          <div className="small muted">Login o&apos;chadi. U yozgan xarajatlar ro&apos;yxatda ismi bilan qoladi. Vaqtincha to&apos;xtatish uchun yuqoridagi «Kirishni o&apos;chirish» tugmasi yetarli.</div>
          <div><button type="submit" className="danger">🗑 {s.name}ni o&apos;chirish</button></div>
        </form>
      </details>
    </div>
  );
}

export default async function StaffPage({ searchParams }: { searchParams: Promise<{ ok?: string; xato?: string }> }) {
  await requireOwner();
  const sp = await searchParams;
  const staff = hasDb() ? await listStaff().catch(() => [] as Staff[]) : [];
  return (
    <Shell active="settings">
      <div className="small" style={{ marginBottom: 8 }}><Link href="/sozlamalar">‹ Sozlamalar</Link></div>
      <h1 className="ptitle"><Ico e="👥" size={44} /> Xodimlar</h1>
      <p className="sub">
        Har bir xodim o&apos;z logini va paroli bilan kiradi va faqat siz belgilagan bo&apos;limlarni ko&apos;radi. Shaxsiy moliya,
        kitoblar, SMM, analitika va sozlamalar xodimlarga yopiq.
      </p>
      {sp.ok ? <div className="flash ok">✅ {sp.ok}</div> : null}
      {sp.xato ? <div className="flash err">⚠️ {sp.xato}</div> : null}

      <details className="card" open={staff.length === 0 || Boolean(sp.xato)} style={{ marginBottom: 16 }}>
        <summary>＋ Xodim qo&apos;shish</summary>
        <form action={addStaff} className="stack" style={{ marginTop: 12 }} autoComplete="off">
          <div className="fields">
            <div><label>Ismi</label><input name="name" required maxLength={60} placeholder="masalan: Dilnoza" /></div>
            <div><label>Login</label><input name="login" required maxLength={32} placeholder="masalan: dilnoza" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" /></div>
            <div><label>Parol (kamida 8 belgi)</label><input name="password" type="password" required minLength={8} autoComplete="new-password" /></div>
          </div>
          <AreaChecks selected={STAFF_AREAS.map((a) => a.key)} />
          <SubmitButton pending="Saqlanmoqda…">Xodimni qo&apos;shish</SubmitButton>
          <div className="small muted">
            Parolni xodimga o&apos;zingiz ayting. U saytga kirib, «Login» maydoniga loginini, «Parol»ga parolni yozadi. Parol bazada
            faqat shifrlangan ko&apos;rinishda saqlanadi, uni hech kim, shu jumladan siz ham qaytadan ko&apos;ra olmaydi; unutilsa yangisini bering.
          </div>
        </form>
      </details>

      {staff.length ? staff.map((s) => <StaffCard key={s.id} s={s} />) : <div className="muted small">Hali xodim qo&apos;shilmagan.</div>}
    </Shell>
  );
}
