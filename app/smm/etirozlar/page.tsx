import Link from "next/link";
import Shell from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
import { tashkentToday } from "@/lib/billz";
import { CH, OUT, REASONS, getObjections, sana, type Objection } from "@/lib/smm";
import { deleteRowAction, saveObjectionAction } from "../actions";
import { CountBars, SmmHeader, countBy, type SmmSearch } from "../_ui";

export const dynamic = "force-dynamic";

const OUT_BADGE: Record<string, string> = { "Sotib oldi": " ok", "O'ylab ko'radi": " warn", "Sotib olmadi": " err" };

export default async function SmmObjections({ searchParams }: { searchParams: Promise<SmmSearch> }) {
  const sp = await searchParams;
  const list = await getObjections();
  const editing = sp.tahrir ? list.find((o) => o.id === Number(sp.tahrir)) ?? null : null;

  return (
    <Shell active="smm">
      <SmmHeader active="etirozlar" sp={sp} sub="Mijoz nega sotib olmadi: sabab, kanal, nima dedi, nima javob berdik va nimani tuzatamiz" />

      <div className="kpis" style={{ marginBottom: 14 }}>
        <div className="card"><div className="muted small">Jami e&apos;tirozlar</div><div className="kv">{list.length}</div></div>
        {OUT.map((o) => (
          <div key={o} className="card"><div className="muted small">{o}</div><div className="kv">{list.filter((x) => x.outcome === o).length}</div></div>
        ))}
      </div>

      <div className="two" style={{ marginBottom: 14 }}>
        <div className="card mt0">
          <h2>Sabablar</h2>
          <CountBars rows={countBy(list, (o) => o.reason, REASONS)} empty="Hozircha yozilmagan." />
        </div>
        <div className="card mt0">
          <h2>Kanallar</h2>
          <CountBars rows={countBy(list, (o) => o.channel, CH)} empty="Hozircha yozilmagan." />
        </div>
      </div>

      <div className="card" id="forma" style={{ marginBottom: 14 }}>
        <div className="spread">
          <h2>{editing ? `✏️ Tahrirlash: ${sana(editing.obj_date)}` : "＋ E'tiroz qo'shish"}</h2>
          {editing ? <Link href="/smm/etirozlar" className="small muted">Bekor qilish</Link> : null}
        </div>
        <ObjectionForm o={editing} />
      </div>

      <div id="royxat">
        {list.map((o) => (
          <div key={o.id} className="card">
            <div className="spread">
              <div style={{ minWidth: 0, flex: "1 1 240px" }}>
                <div style={{ fontWeight: 600 }}>{o.reason}{o.product ? <span className="muted" style={{ fontWeight: 400 }}> · {o.product}</span> : null}</div>
                <div className="small muted">{sana(o.obj_date)} · {o.channel}{o.source === "chat" ? " · chatdan" : ""}</div>
              </div>
              <div className="row small">
                {o.outcome ? <span className={`badge${OUT_BADGE[o.outcome] ?? ""}`}>{o.outcome}</span> : null}
                <Link href={`/smm/etirozlar?tahrir=${o.id}#forma`} className="icon" title="Tahrirlash" aria-label="Tahrirlash">✏️</Link>
                <form action={deleteRowAction}>
                  <input type="hidden" name="kind" value="etiroz" />
                  <input type="hidden" name="id" value={o.id} />
                  <button className="icon" title="O'chirish" aria-label="O'chirish">✕</button>
                </form>
              </div>
            </div>
            {o.quote ? <div className="small" style={{ marginTop: 6 }}><span className="muted">Mijoz:</span> «{o.quote}»</div> : null}
            {o.answer ? <div className="small"><span className="muted">Biz:</span> {o.answer}</div> : null}
            {o.fix ? <div className="small"><span className="muted">Tuzatamiz:</span> {o.fix}</div> : null}
          </div>
        ))}
      </div>
    </Shell>
  );
}

function ObjectionForm({ o }: { o: Objection | null }) {
  return (
    <form action={saveObjectionAction}>
      {o ? <input type="hidden" name="id" value={o.id} /> : null}
      <div className="fields">
        <div><label>Sana</label><input type="date" name="obj_date" defaultValue={o?.obj_date ?? tashkentToday()} /></div>
        <div>
          <label>Kanal</label>
          <select name="channel" defaultValue={o?.channel ?? CH[0]}>{CH.map((c) => <option key={c}>{c}</option>)}</select>
        </div>
        <div><label>Mahsulot / kitob</label><input name="product" defaultValue={o?.product ?? ""} /></div>
        <div>
          <label>Sabab</label>
          <select name="reason" defaultValue={o?.reason ?? REASONS[0]}>{REASONS.map((r) => <option key={r}>{r}</option>)}</select>
        </div>
      </div>
      <div className="fields" style={{ marginTop: 12 }}>
        <div><label>Mijoz nima dedi</label><textarea name="quote" defaultValue={o?.quote ?? ""} style={{ minHeight: 60 }} /></div>
        <div><label>Biz nima javob berdik</label><textarea name="answer" defaultValue={o?.answer ?? ""} style={{ minHeight: 60 }} /></div>
      </div>
      <div className="fields" style={{ marginTop: 12 }}>
        <div>
          <label>Natija</label>
          <select name="outcome" defaultValue={o?.outcome ?? ""}>
            <option value="">—</option>
            {OUT.map((r) => <option key={r}>{r}</option>)}
          </select>
        </div>
        <div style={{ gridColumn: "span 2" }}><label>Nimani tuzatamiz</label><input name="fix" defaultValue={o?.fix ?? ""} /></div>
      </div>
      <div style={{ marginTop: 12 }}><SubmitButton pending="Saqlanmoqda…">{o ? "Saqlash" : "Qo'shish"}</SubmitButton></div>
    </form>
  );
}
