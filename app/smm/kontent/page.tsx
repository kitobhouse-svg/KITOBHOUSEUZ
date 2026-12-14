import Link from "next/link";
import Shell from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
import { tashkentToday } from "@/lib/billz";
import { CMETRICS, CTEXT, CTYPES, RES, SALE, derived, fmtNum, getContent, pct, sana, type CType, type Content } from "@/lib/smm";
import { deleteRowAction, saveContentAction } from "../actions";
import { CountBars, SmmHeader, countBy, type SmmSearch } from "../_ui";

export const dynamic = "force-dynamic";

const RES_BADGE: Record<string, string> = { Uchdi: " ok", "O'rtacha": " warn", Uchmadi: " err" };

export default async function SmmContent({ searchParams }: { searchParams: Promise<SmmSearch> }) {
  const sp = await searchParams;
  const list = await getContent();
  const editing = sp.tahrir ? list.find((c) => c.id === Number(sp.tahrir)) ?? null : null;
  const format: CType = editing?.format ?? ((CTYPES as readonly string[]).includes(sp.f ?? "") ? (sp.f as CType) : "Reels");

  const ers = list.map((c) => derived(c).er).filter((x): x is number => x !== null);
  const leads = list.reduce((a, c) => a + (c.leads ?? 0), 0);
  const sales = list.reduce((a, c) => a + (c.sales_count ?? 0), 0);

  return (
    <Shell active="smm">
      <SmmHeader active="kontent" sp={sp} sub="Chiqqan kontent natijalari: har bir Reels, karusel, post, Stories va Telegram post" />

      <div className="kpis" style={{ marginBottom: 14 }}>
        <div className="card"><div className="muted small">Jami kontent</div><div className="kv">{list.length}</div></div>
        <div className="card"><div className="muted small">O&apos;rtacha ER</div><div className="kv">{ers.length ? pct(ers.reduce((a, b) => a + b, 0) / ers.length) : "—"}</div></div>
        <div className="card">
          <div className="muted small">Natija</div>
          <div className="small" style={{ marginTop: 4 }}>
            {RES.map((r) => <span key={r} className={`badge${RES_BADGE[r]}`} style={{ marginRight: 4 }}>{r}: {list.filter((c) => c.result === r).length}</span>)}
          </div>
        </div>
        <div className="card"><div className="muted small">Yozganlar / sotuvlar</div><div className="kv">{leads} / {sales}</div></div>
      </div>

      {list.length ? (
        <div className="card" style={{ marginBottom: 14 }}>
          <h2>Formatlar</h2>
          <CountBars rows={countBy(list, (c) => c.format, [...CTYPES])} empty="" />
        </div>
      ) : null}

      <div className="card" id="forma" style={{ marginBottom: 14 }}>
        <div className="spread">
          <h2>{editing ? `✏️ Tahrirlash: ${editing.format}, ${sana(editing.published_on)}` : "＋ Natija qo'shish"}</h2>
          {editing ? <Link href="/smm/kontent" className="small muted">Bekor qilish</Link> : null}
        </div>
        {!editing ? (
          <nav className="seg links" style={{ marginBottom: 12, flexWrap: "wrap" }} aria-label="Format">
            {CTYPES.map((t) => (
              <Link key={t} href={`/smm/kontent?f=${encodeURIComponent(t)}#forma`} className={t === format ? "on" : ""}>{t}</Link>
            ))}
          </nav>
        ) : null}
        <ContentForm format={format} c={editing} />
      </div>

      <div id="royxat">
        {list.length === 0 ? <div className="card muted">Hozircha natija yozilmagan. Kontent chiqqach 1–2 kun o&apos;tib raqamlarini shu yerga yozing.</div> : null}
        {list.map((c) => (
          <ContentCard key={c.id} c={c} />
        ))}
      </div>
    </Shell>
  );
}

function ContentCard({ c }: { c: Content }) {
  const d = derived(c);
  const [goodL, dropL] = CTEXT[c.format];
  return (
    <div className="card">
      <div className="spread">
        <div style={{ minWidth: 0, flex: "1 1 240px" }}>
          <div style={{ fontWeight: 600 }}>
            <span className="badge">{c.format}</span> {c.title || "Nomsiz"}
          </div>
          <div className="small muted">
            {sana(c.published_on)}.{c.published_on.slice(0, 4)}
            {c.url ? <> · <a href={c.url} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline" }}>havola</a></> : null}
            {c.source === "chat" ? " · chatdan" : ""}
          </div>
        </div>
        <div className="row small">
          {c.result ? <span className={`badge${RES_BADGE[c.result] ?? ""}`}>{c.result}</span> : null}
          <Link href={`/smm/kontent?tahrir=${c.id}#forma`} className="icon" title="Tahrirlash" aria-label="Tahrirlash">✏️</Link>
          <form action={deleteRowAction}>
            <input type="hidden" name="kind" value="kontent" />
            <input type="hidden" name="id" value={c.id} />
            <button className="icon" title="O'chirish" aria-label="O'chirish">✕</button>
          </form>
        </div>
      </div>
      <div className="row small" style={{ marginTop: 8, gap: "4px 14px" }}>
        {CMETRICS[c.format].filter(([k]) => c.metrics[k] !== undefined).map(([k, l]) => (
          <span key={k}><span className="muted">{l}:</span> <b>{fmtNum(Number(c.metrics[k]))}</b></span>
        ))}
      </div>
      <div className="row small" style={{ marginTop: 6, gap: "4px 14px" }}>
        {d.er !== null ? <span><span className="muted">ER:</span> <b>{pct(d.er)}</b></span> : null}
        {d.hold !== null ? <span><span className="muted">Ushlab qolish:</span> <b>{pct(d.hold)}</b></span> : null}
        {d.completion !== null ? <span><span className="muted">Oxirigacha ko&apos;rdi:</span> <b>{pct(d.completion)}</b></span> : null}
        {c.sale ? <span><span className="muted">Sotuv:</span> {c.sale}</span> : null}
        {c.leads !== null ? <span><span className="muted">Yozganlar:</span> <b>{c.leads}</b></span> : null}
        {c.sales_count !== null ? <span><span className="muted">Sotuvlar:</span> <b>{c.sales_count}</b></span> : null}
      </div>
      {c.good_part ? <div className="small" style={{ marginTop: 6 }}><span className="muted">{goodL}:</span> {c.good_part}</div> : null}
      {c.drop_part && dropL ? <div className="small"><span className="muted">{dropL}:</span> {c.drop_part}</div> : null}
      {c.conclusion ? <div className="small" style={{ marginTop: 6, whiteSpace: "pre-wrap" }}><span className="muted">Xulosa:</span> {c.conclusion}</div> : null}
    </div>
  );
}

function ContentForm({ format, c }: { format: CType; c: Content | null }) {
  const [goodL, dropL] = CTEXT[format];
  const m = c?.metrics ?? {};
  return (
    <form action={saveContentAction}>
      <input type="hidden" name="format" value={format} />
      {c ? <input type="hidden" name="id" value={c.id} /> : null}
      <div className="fields">
        <div><label>Sana</label><input type="date" name="published_on" defaultValue={c?.published_on ?? tashkentToday()} /></div>
        <div style={{ gridColumn: "span 2" }}><label>Nima haqida</label><input name="title" defaultValue={c?.title ?? ""} placeholder="Masalan: Yangi yil sovg'asi uchun 5 kitob" /></div>
      </div>
      <div className="field" style={{ marginTop: 12 }}><label>Havola (ixtiyoriy)</label><input name="url" type="url" defaultValue={c?.url ?? ""} placeholder="https://instagram.com/…" /></div>

      <div className="small muted" style={{ margin: "14px 0 6px", fontWeight: 600 }}>{format} raqamlari</div>
      <div className="fields mfields">
        {CMETRICS[format].map(([k, l]) => (
          <div key={k}><label>{l}</label><input name={`m_${k}`} inputMode="decimal" defaultValue={m[k] ?? ""} /></div>
        ))}
      </div>

      <div className="fields" style={{ marginTop: 12 }}>
        <div><label>{goodL}</label><input name="good_part" defaultValue={c?.good_part ?? ""} /></div>
        {dropL ? <div><label>{dropL}</label><input name="drop_part" defaultValue={c?.drop_part ?? ""} /></div> : null}
      </div>

      <div className="fields" style={{ marginTop: 12 }}>
        <div>
          <label>Natija</label>
          <select name="result" defaultValue={c?.result ?? ""}>
            <option value="">—</option>
            {RES.map((r) => <option key={r}>{r}</option>)}
          </select>
        </div>
        <div>
          <label>Sotuv bo&apos;ldimi</label>
          <select name="sale" defaultValue={c?.sale ?? ""}>
            <option value="">—</option>
            {SALE.map((r) => <option key={r}>{r}</option>)}
          </select>
        </div>
        <div><label>Yozganlar (lid)</label><input name="leads" inputMode="numeric" defaultValue={c?.leads ?? ""} /></div>
        <div><label>Sotuvlar soni</label><input name="sales_count" inputMode="numeric" defaultValue={c?.sales_count ?? ""} /></div>
      </div>
      <div className="field" style={{ marginTop: 12 }}>
        <label>Xulosa: nega uchdi yoki uchmadi</label>
        <textarea name="conclusion" defaultValue={c?.conclusion ?? ""} style={{ minHeight: 70 }} />
      </div>
      <div style={{ marginTop: 12 }}><SubmitButton pending="Saqlanmoqda…">{c ? "Saqlash" : "Qo'shish"}</SubmitButton></div>
    </form>
  );
}
