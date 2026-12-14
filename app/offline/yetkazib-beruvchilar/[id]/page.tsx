import Link from "next/link";
import { notFound } from "next/navigation";
import Shell from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
import { hasDb } from "@/lib/db";
import { KIND_LABEL, PAY_METHODS, getSupplier, getSupplierTxns, isDebit, summarize } from "@/lib/shop-suppliers";
import { sana, som } from "../../_ui/blocks";
import { OfflineHeader, loadOffline, type OfflineSearch } from "../../_ui/header";
import { addTxn, editSupplier, removeSupplier, removeTxn } from "../../supplier-actions";
import { authorLabel, canDelete, currentUser } from "@/lib/staff";

export const dynamic = "force-dynamic";
const BASE = "/offline/yetkazib-beruvchilar";

export default async function SupplierPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<OfflineSearch> }) {
  const [{ id: raw }, sp] = await Promise.all([params, searchParams]);
  const id = Number(raw);
  if (!hasDb() || !Number.isInteger(id)) notFound();
  const s = await getSupplier(id);
  if (!s) notFound();
  const o = await loadOffline(sp, `${BASE}/${id}`);
  const S = summarize(s, await getSupplierTxns([id]), o.today);
  const back = o.link(`${BASE}/${id}`);
  const user = await currentUser();
  const isOwner = user?.role === "owner";

  // Har bir yozuvdan keyingi qarz (eng yangisi tepada).
  let run = 0;
  const rows = S.txns.map((t) => { run += isDebit(t.kind) ? t.amount : -t.amount; return { t, bal: run }; }).reverse();

  return (
    <Shell active="offline">
      <OfflineHeader o={o} active="yetkazib" path={BASE} withPeriod={false} sub={`Yetkazib beruvchi · ${o.shopName}`} />
      <div className="small" style={{ marginBottom: 8 }}><Link href={o.link(BASE)}>‹ Barcha yetkazib beruvchilar</Link></div>
      <h2 style={{ marginTop: 0 }}>
        🚚 {s.name} {s.is_active ? null : <span className="badge">faol emas</span>}
      </h2>
      <div className="small muted" style={{ marginBottom: 12 }}>
        {[s.phone, s.pay_terms_days != null ? `odatiy muddat ${s.pay_terms_days} kun` : "", s.note].filter(Boolean).join(" · ") || "Telefon va izoh yo'q"}
      </div>
      {sp.ok ? <div className="flash ok">✅ {sp.ok}</div> : null}
      {sp.xato ? <div className="flash err">⚠️ {sp.xato}</div> : null}

      <div className="kpis">
        <div className="card"><div className="small muted">{S.debt >= 0 ? "Qarzimiz" : "Oldindan to'langan"}</div><div className="kv">{som(Math.abs(S.debt))}</div></div>
        <div className="card"><div className="small muted">Muddati o&apos;tgan</div><div className="kv" style={{ color: S.overdue ? "var(--err)" : undefined }}>{som(S.overdue)}</div><div className="small muted">{S.nextDue ? `keyingi muddat ${sana(S.nextDue)}` : " "}</div></div>
        <div className="card"><div className="small muted">Jami olindi</div><div className="kv">{som(S.purchased)}</div><div className="small muted">{S.lastPurchase ? `oxirgi ${sana(S.lastPurchase)}` : " "}</div></div>
        <div className="card"><div className="small muted">Jami to&apos;landi</div><div className="kv">{som(S.paid)}</div><div className="small muted">{S.returned ? `qaytarildi ${som(S.returned)}` : S.lastPayment ? `oxirgi ${sana(S.lastPayment)}` : " "}</div></div>
      </div>

      <div className="two">
        <form action={addTxn} className="card stack" style={{ marginTop: 14 }}>
          <b>📥 Tovar oldik</b>
          <input type="hidden" name="back" value={back} />
          <input type="hidden" name="supplier_id" value={id} />
          <input type="hidden" name="kind" value="xarid" />
          <div className="fields">
            <div><label>Summa (so&apos;m)</label><input name="amount" inputMode="decimal" required placeholder="2 mln" autoComplete="off" /></div>
            <div><label>Sana</label><input name="txn_date" type="date" defaultValue={o.today} max={o.today} /></div>
            <div><label>To&apos;lash muddati</label><input name="due_date" type="date" /></div>
          </div>
          <div><label>Nima olindi</label><input name="note" maxLength={500} placeholder="masalan: 40 ta kitob, nakladnoy №125" /></div>
          <SubmitButton pending="Saqlanmoqda…">Xaridni yozish</SubmitButton>
        </form>
        <form action={addTxn} className="card stack" style={{ marginTop: 14 }}>
          <b>📤 Pul to&apos;ladik</b>
          <input type="hidden" name="back" value={back} />
          <input type="hidden" name="supplier_id" value={id} />
          <input type="hidden" name="kind" value="tolov" />
          <div className="fields">
            <div><label>Summa (so&apos;m)</label><input name="amount" inputMode="decimal" required placeholder="1 mln" autoComplete="off" /></div>
            <div><label>Sana</label><input name="txn_date" type="date" defaultValue={o.today} max={o.today} /></div>
            <div><label>Qanday</label><select name="method" defaultValue="naqd">{PAY_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}</select></div>
          </div>
          <div><label>Izoh</label><input name="note" maxLength={500} placeholder="ixtiyoriy" /></div>
          <SubmitButton pending="Saqlanmoqda…">To&apos;lovni yozish</SubmitButton>
        </form>
      </div>

      <details className="card" style={{ marginTop: 14 }}>
        <summary>Tovar qaytarish yoki boshlang&apos;ich qarz</summary>
        <form action={addTxn} className="stack" style={{ marginTop: 12 }}>
          <input type="hidden" name="back" value={back} />
          <input type="hidden" name="supplier_id" value={id} />
          <div className="fields">
            <div><label>Turi</label><select name="kind" defaultValue="qaytarish"><option value="qaytarish">Tovar qaytardik (qarz kamayadi)</option><option value="boshlangich">Boshlang&apos;ich qarz (eski qarz)</option></select></div>
            <div><label>Summa (so&apos;m)</label><input name="amount" inputMode="decimal" required autoComplete="off" /></div>
            <div><label>Sana</label><input name="txn_date" type="date" defaultValue={o.today} max={o.today} /></div>
            <div><label>To&apos;lash muddati (qarz uchun)</label><input name="due_date" type="date" /></div>
          </div>
          <div><label>Izoh</label><input name="note" maxLength={500} /></div>
          <SubmitButton pending="Saqlanmoqda…">Yozish</SubmitButton>
        </form>
      </details>

      {S.open.length ? (
        <>
          <h2 style={{ marginTop: 22 }}>To&apos;lanmagan xaridlar</h2>
          <div className="card" style={{ padding: 0, overflowX: "auto" }}>
            <table className="tbl">
              <thead><tr><th>Sana</th><th>Nima</th><th>Summa</th><th>Qoldiq</th><th>Muddat</th></tr></thead>
              <tbody>
                {S.open.map((p) => (
                  <tr key={p.txn.id}>
                    <td className="small">{sana(p.txn.txn_date)}</td>
                    <td>{p.txn.note || KIND_LABEL[p.txn.kind]}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{som(p.txn.amount)}</td>
                    <td style={{ whiteSpace: "nowrap" }}><b>{som(p.left)}</b></td>
                    <td>{p.due ? <span className={`badge${p.due < o.today ? " err" : " warn"}`}>{sana(p.due)}</span> : <span className="muted small">belgilanmagan</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="small muted" style={{ marginTop: 6 }}>To&apos;lovlar eng eski xariddan boshlab yopiladi.</div>
        </>
      ) : null}

      <h2 style={{ marginTop: 22 }}>Barcha yozuvlar</h2>
      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        {rows.length === 0 ? <div style={{ padding: 16 }} className="muted">Hali yozuv yo&apos;q.</div> : (
          <table className="tbl">
            <thead><tr><th>Sana</th><th>Turi</th><th>Summa</th><th>Qarz qoldi</th><th></th></tr></thead>
            <tbody>
              {rows.map(({ t, bal }) => (
                <tr key={t.id}>
                  <td className="small">{sana(t.txn_date)}</td>
                  <td>
                    {KIND_LABEL[t.kind]}
                    <div className="small muted">
                      {[t.note, t.method, t.due_date ? `muddat ${sana(t.due_date)}` : "", `yozdi: ${authorLabel(t)}`].filter(Boolean).join(" · ")}
                    </div>
                  </td>
                  <td style={{ whiteSpace: "nowrap", color: isDebit(t.kind) ? undefined : "var(--ok)" }}>{isDebit(t.kind) ? "+" : "−"}{som(t.amount)}</td>
                  <td style={{ whiteSpace: "nowrap" }}>{som(bal)}</td>
                  <td>
                    {canDelete(user, t) ? (
                      <form action={removeTxn}>
                        <input type="hidden" name="id" value={t.id} />
                        <input type="hidden" name="back" value={back} />
                        <button className="ghost" type="submit" title="O'chirish" style={{ padding: "4px 8px" }}>✕</button>
                      </form>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {isOwner ? <details className="card" style={{ marginTop: 14 }}>
        <summary>✏️ Ma&apos;lumotlarini o&apos;zgartirish</summary>
        <form action={editSupplier} className="stack" style={{ marginTop: 12 }}>
          <input type="hidden" name="back" value={back} />
          <input type="hidden" name="id" value={id} />
          <div className="fields">
            <div><label>Nomi</label><input name="name" required maxLength={120} defaultValue={s.name} /></div>
            <div><label>Telefon</label><input name="phone" maxLength={60} defaultValue={s.phone} /></div>
            <div><label>Odatiy to&apos;lov muddati (kun)</label><input name="pay_terms_days" inputMode="numeric" defaultValue={s.pay_terms_days ?? ""} /></div>
          </div>
          <div><label>Izoh</label><input name="note" maxLength={500} defaultValue={s.note} /></div>
          <label className="row small" style={{ gap: 8 }}><input type="checkbox" name="is_active" defaultChecked={s.is_active} style={{ width: "auto" }} /> Faol (ro&apos;yxatda va tanlovda ko&apos;rinadi)</label>
          <SubmitButton pending="Saqlanmoqda…">Saqlash</SubmitButton>
        </form>
        {rows.length === 0 ? (
          <form action={removeSupplier} style={{ marginTop: 12 }}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="back" value={back} />
            <button className="ghost" type="submit">🗑 Yetkazib beruvchini o&apos;chirish</button>
          </form>
        ) : null}
      </details> : null}
    </Shell>
  );
}
