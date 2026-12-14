import Link from "next/link";
import Shell from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
import { hasDb } from "@/lib/db";
import { KIND_LABEL, PAY_METHODS, getSupplierSummaries, totals } from "@/lib/shop-suppliers";
import { sana, som } from "../_ui/blocks";
import { OfflineHeader, loadOffline, type OfflineSearch } from "../_ui/header";
import { addTxn, createSupplier } from "../supplier-actions";

export const dynamic = "force-dynamic";
const PATH = "/offline/yetkazib-beruvchilar";

export default async function SuppliersPage({ searchParams }: { searchParams: Promise<OfflineSearch> }) {
  const sp = await searchParams;
  const o = await loadOffline(sp, PATH);
  const head = <OfflineHeader o={o} active="yetkazib" path={PATH} withPeriod={false} sub={`${o.shopName}: kimdan nasiyaga tovar olindi, qachon qancha to'landi va qancha qarz qoldi.`} />;
  if (!hasDb()) return <Shell active="offline">{head}<div className="notice small">Ma&apos;lumotlar bazasi ulanmagan.</div></Shell>;

  let list: Awaited<ReturnType<typeof getSupplierSummaries>> = [];
  let err: string | null = null;
  try {
    list = await getSupplierSummaries(o.shopId, o.today);
  } catch (e) {
    err = (e as Error).message;
  }
  const T = totals(list, o.today);
  const active = list.filter((s) => s.is_active || Math.abs(s.debt) > 0.005).sort((a, b) => b.overdue - a.overdue || b.debt - a.debt || a.name.localeCompare(b.name));
  const archived = list.filter((s) => !active.includes(s));
  const back = o.link(PATH);
  const detail = (id: number) => o.link(`${PATH}/${id}`);

  return (
    <Shell active="offline">
      {head}
      {sp.ok ? <div className="flash ok">✅ {sp.ok}</div> : null}
      {sp.xato ? <div className="flash err">⚠️ {sp.xato}</div> : null}
      {err ? <div className="flash err">⚠️ {err}</div> : null}

      <div className="kpis">
        <div className="card"><div className="small muted">Jami qarzimiz</div><div className="kv">{som(T.debt)}</div><div className="small muted">{active.filter((s) => s.debt > 0.005).length} ta yetkazib beruvchiga</div></div>
        <div className="card"><div className="small muted">Muddati o&apos;tgan</div><div className="kv" style={{ color: T.overdue ? "var(--err)" : undefined }}>{som(T.overdue)}</div></div>
        <div className="card"><div className="small muted">14 kun ichida to&apos;lanadi</div><div className="kv" style={{ color: T.dueSoon ? "var(--warn)" : undefined }}>{som(T.dueSoon)}</div></div>
        {T.advance ? <div className="card"><div className="small muted">Oldindan to&apos;langan</div><div className="kv">{som(T.advance)}</div><div className="small muted">ular bizdan qarzdor</div></div> : null}
      </div>

      {list.length ? (
        <details className="card" style={{ marginTop: 14 }} open={Boolean(sp.xato)}>
          <summary>＋ Xarid yoki to&apos;lov yozish</summary>
          <form action={addTxn} className="stack" style={{ marginTop: 12 }}>
            <input type="hidden" name="back" value={back} />
            <div className="fields">
              <div>
                <label>Yetkazib beruvchi</label>
                <select name="supplier_id" required defaultValue="">
                  <option value="" disabled>Tanlang…</option>
                  {active.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label>Nima bo&apos;ldi</label>
                <select name="kind" defaultValue="xarid">
                  <option value="xarid">Tovar oldik (nasiyaga)</option>
                  <option value="tolov">Pul to&apos;ladik</option>
                  <option value="qaytarish">Tovar qaytardik</option>
                  <option value="boshlangich">Boshlang&apos;ich qarz</option>
                </select>
              </div>
              <div><label>Summa (so&apos;m)</label><input name="amount" inputMode="decimal" required placeholder="2000000 yoki 2 mln" autoComplete="off" /></div>
            </div>
            <div className="fields">
              <div><label>Sana</label><input name="txn_date" type="date" defaultValue={o.today} max={o.today} /></div>
              <div><label>To&apos;lash muddati (xarid uchun)</label><input name="due_date" type="date" /></div>
              <div>
                <label>Qanday to&apos;landi (to&apos;lov uchun)</label>
                <select name="method" defaultValue="naqd">{PAY_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}</select>
              </div>
            </div>
            <div><label>Izoh</label><input name="note" maxLength={500} placeholder="masalan: 40 ta Atomic Habits, nakladnoy №125" /></div>
            <SubmitButton pending="Saqlanmoqda…">Yozish</SubmitButton>
            <div className="small muted">Muddat yozilmasa, yetkazib beruvchi kartasidagi odatiy muddat (kun) olinadi.</div>
          </form>
        </details>
      ) : null}

      {T.upcoming.length ? (
        <>
          <h2 style={{ marginTop: 22 }}>To&apos;lov muddatlari</h2>
          <div className="card" style={{ padding: 0, overflowX: "auto" }}>
            <table className="tbl">
              <thead><tr><th>Kimga</th><th>Nima uchun</th><th>Qoldiq</th><th>Muddat</th></tr></thead>
              <tbody>
                {T.upcoming.map(({ s, o: p }) => (
                  <tr key={p.txn.id}>
                    <td><Link href={detail(s.id)}>{s.name}</Link></td>
                    <td className="small">{sana(p.txn.txn_date)} · {p.txn.note || KIND_LABEL[p.txn.kind]}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{som(p.left)}</td>
                    <td><span className={`badge${p.due! < o.today ? " err" : " warn"}`}>{p.due! < o.today ? "o'tgan: " : ""}{sana(p.due!)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      <h2 style={{ marginTop: 22 }}>Yetkazib beruvchilar</h2>
      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        {active.length === 0 ? (
          <div style={{ padding: 16 }} className="muted">Hali hech kim yo&apos;q. Pastdagi forma orqali birinchi yetkazib beruvchini qo&apos;shing yoki chatda yozing.</div>
        ) : (
          <table className="tbl">
            <thead><tr><th>Nomi</th><th>Qarz</th><th>Muddati o&apos;tgan</th><th>Keyingi muddat</th><th>Oxirgi xarid</th><th>Oxirgi to&apos;lov</th></tr></thead>
            <tbody>
              {active.map((s) => (
                <tr key={s.id}>
                  <td><Link href={detail(s.id)}><b>{s.name}</b></Link>{s.phone ? <div className="small muted">{s.phone}</div> : null}</td>
                  <td style={{ whiteSpace: "nowrap" }}><b>{som(s.debt)}</b></td>
                  <td style={{ whiteSpace: "nowrap", color: s.overdue ? "var(--err)" : undefined }}>{s.overdue ? som(s.overdue) : "—"}</td>
                  <td className="small">{s.nextDue ? sana(s.nextDue) : "—"}</td>
                  <td className="small">{s.lastPurchase ? sana(s.lastPurchase) : "—"}</td>
                  <td className="small">{s.lastPayment ? sana(s.lastPayment) : "—"}</td>
                </tr>
              ))}
              <tr>
                <td><b>Jami</b></td>
                <td><b>{som(T.debt - T.advance)}</b></td>
                <td style={{ color: T.overdue ? "var(--err)" : undefined }}><b>{T.overdue ? som(T.overdue) : "—"}</b></td>
                <td colSpan={3}></td>
              </tr>
            </tbody>
          </table>
        )}
      </div>
      {archived.length ? (
        <div className="small muted" style={{ marginTop: 8 }}>
          Faol emas: {archived.map((s, i) => <span key={s.id}>{i ? ", " : ""}<Link href={detail(s.id)}>{s.name}</Link></span>)}
        </div>
      ) : null}

      <details className="card" style={{ marginTop: 14 }} open={list.length === 0}>
        <summary>＋ Yangi yetkazib beruvchi</summary>
        <form action={createSupplier} className="stack" style={{ marginTop: 12 }}>
          <input type="hidden" name="back" value={back} />
          <input type="hidden" name="shop_id" value={o.shopId} />
          <div className="fields">
            <div><label>Nomi</label><input name="name" required maxLength={120} placeholder="masalan: Akademnashr" /></div>
            <div><label>Telefon</label><input name="phone" maxLength={60} placeholder="+998 …" /></div>
            <div><label>Odatiy to&apos;lov muddati (kun)</label><input name="pay_terms_days" inputMode="numeric" placeholder="masalan: 30" /></div>
          </div>
          <div className="fields">
            <div><label>Hozirgi qarzimiz (bo&apos;lsa)</label><input name="opening" inputMode="decimal" placeholder="masalan: 5 mln" autoComplete="off" /></div>
            <div><label>Qaysi sanadagi holat</label><input name="opening_date" type="date" defaultValue={o.today} max={o.today} /></div>
            <div><label>Shu qarzni to&apos;lash muddati</label><input name="opening_due" type="date" /></div>
          </div>
          <div><label>Izoh</label><input name="note" maxLength={500} placeholder="masalan: faqat bolalar kitoblari, menejer Aziz" /></div>
          <SubmitButton pending="Saqlanmoqda…">Qo&apos;shish</SubmitButton>
        </form>
      </details>

      <h2 style={{ marginTop: 22 }}>Chatda yozish</h2>
      <div className="card small stack">
        <div>Claude&apos;ga oddiy so&apos;z bilan yozsangiz, shu yerga tushadi:</div>
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          <li>&quot;Akademnashrdan 2 mln ga kitob oldik, 30 kunda to&apos;laymiz&quot; — xarid (nasiyaga)</li>
          <li>&quot;Akademnashrga 1 mln to&apos;ladim, karta&quot; — to&apos;lov</li>
          <li>&quot;Akademnashrga 300 ming lik kitob qaytardik&quot; — qaytarish</li>
          <li>&quot;Asaxiy Books'dan qarzimiz 4,5 mln, 25-dekabrgacha&quot; — boshlang&apos;ich qarz</li>
        </ul>
        <div className="muted">Sana aytilmasa bugungi kun yoziladi. Yangi nom bo&apos;lsa, Claude avval qo&apos;shishni so&apos;raydi.</div>
        <div className="muted">Yetkazib beruvchiga to&apos;lovni &quot;Xarajatlar&quot;ga yozmang: u shu yerda hisoblanadi va sof foydadan ayrilmaydi (kitob tannarxi Billz&apos;da allaqachon hisoblangan).</div>
      </div>
    </Shell>
  );
}
