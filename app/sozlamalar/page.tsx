import Link from "next/link";
import Shell from "@/components/Shell";
import { getOwnerChat, getSections, hasDb } from "@/lib/db";
import { getMe, getWebhookInfo, hasBot } from "@/lib/telegram";
import { telegramLinkCode } from "@/lib/auth";
import { connectWebhook, createSection, deleteSection, moveSection } from "@/app/actions";
import { KINDS } from "@/lib/kinds";
import { SECTION_AREAS } from "@/lib/directions";
import Ico from "@/components/Ico";

export const dynamic = "force-dynamic";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ wh?: string; m?: string }>;
}) {
  const sp = await searchParams;
  const db = hasDb();
  const bot = hasBot();
  let me: Awaited<ReturnType<typeof getMe>> | null = null;
  let wh: Awaited<ReturnType<typeof getWebhookInfo>> | null = null;
  let botError: string | null = null;
  if (bot) {
    try {
      me = await getMe();
      wh = await getWebhookInfo();
    } catch (e) {
      botError = (e as Error).message;
    }
  }
  const owner = db ? await getOwnerChat().catch(() => null) : null;
  const sections = db ? await getSections().catch(() => []) : [];
  const code = await telegramLinkCode();
  const linkUrl = me && code ? `https://t.me/${me.username}?start=${code}` : null;
  const webhookOk = Boolean(wh?.url && wh.url.endsWith("/api/telegram/webhook"));

  return (
    <Shell active="settings">
      <h1 className="ptitle"><Ico e="⚙️" size={44} /> Sozlamalar</h1>
      <p className="sub">Telegram bot, xodimlar va bo&apos;limlar.</p>

      <Link href="/sozlamalar/xodimlar" className="card spread" style={{ display: "flex", marginBottom: 16 }}>
        <span><b>👥 Xodimlar</b><span className="small muted" style={{ display: "block" }}>Xodimga login berish va qaysi bo&apos;limlarni ko&apos;rishini tanlash</span></span>
        <span className="muted">›</span>
      </Link>

      <div className="card stack">
        <h2>📲 Telegram bot</h2>
        <ol className="small" style={{ margin: 0, paddingLeft: 18 }}>
          <li>
            Bot tokeni:{" "}
            {bot ? (
              botError ? <span className="badge err">xato: {botError}</span> : <span className="badge ok">@{me?.username}</span>
            ) : (
              <span className="badge warn">yo&apos;q — Vercel&apos;da TELEGRAM_BOT_TOKEN qo&apos;shing</span>
            )}
          </li>
          <li style={{ marginTop: 8 }}>
            Webhook:{" "}
            {webhookOk ? <span className="badge ok">ulangan</span> : <span className="badge warn">ulanmagan</span>}
            {wh?.last_error_message ? <span className="badge err" style={{ marginLeft: 6 }}>{wh.last_error_message}</span> : null}
            {bot && !botError ? (
              <form action={connectWebhook} style={{ display: "inline-block", marginLeft: 10 }}>
                <button type="submit" className="ghost">{webhookOk ? "Qayta ulash" : "Webhookni ulash"}</button>
              </form>
            ) : null}
          </li>
          <li style={{ marginTop: 8 }}>
            Sizning Telegramingiz:{" "}
            {owner ? (
              <span className="badge ok">{owner.first_name ?? ""} {owner.username ? `@${owner.username}` : ""}</span>
            ) : (
              <span className="badge warn">ulanmagan</span>
            )}
            {linkUrl && webhookOk ? (
              <a href={linkUrl} target="_blank" rel="noreferrer" className="btn ghost" style={{ marginLeft: 10 }}>
                {owner ? "Boshqa akkauntni ulash" : "Telegramni ulash"}
              </a>
            ) : null}
          </li>
        </ol>
        {sp.wh === "ok" ? <div className="badge ok">Webhook ulandi</div> : null}
        {sp.wh === "fail" ? <div className="badge err">Webhook ulanmadi: {sp.m}</div> : null}
        <p className="small muted" style={{ margin: 0 }}>
          «Telegramni ulash» havolasi faqat shu sahifada ko&apos;rinadi, shuning uchun botni faqat siz o&apos;zingizga ulay olasiz.
        </p>
      </div>

      <div className="card stack" id="yangi-bolim">
        <h2>＋ Yangi bo&apos;lim</h2>
        <form action={createSection} className="stack">
          <div className="fields">
            <div>
              <label>Nomi</label>
              <input name="title" required placeholder="Masalan: Yetkazib beruvchilar" />
            </div>
            <div>
              <label>Belgi (emoji)</label>
              <input name="icon" placeholder="📦" />
            </div>
            <div>
              <label>Qaysi yo&apos;nalishda</label>
              <select name="area" defaultValue="kitob_house">
                {SECTION_AREAS.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}
              </select>
            </div>
            <div>
              <label>Turi</label>
              <select name="kind" defaultValue="notes">
                {Object.entries(KINDS).map(([k, v]) => (
                  <option key={k} value={k}>{v.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label>Qisqa tavsif</label>
            <input name="description" />
          </div>
          <div><button type="submit">Bo&apos;lim qo&apos;shish</button></div>
        </form>
      </div>

      <div className="card stack">
        <h2>Bo&apos;limlar</h2>
        {sections.map((s) => (
          <div key={s.id} className="spread">
            <span>{s.icon} {s.title} <span className="small muted">· {KINDS[s.kind]?.label ?? s.kind}</span></span>
            <form action={moveSection} className="row" style={{ gap: 6 }}>
              <input type="hidden" name="id" value={s.id} />
              <select name="area" defaultValue={s.area ?? ""} aria-label="Yo'nalish" style={{ width: "auto" }}>
                <option value="">Boshqa bo&apos;limlar</option>
                {SECTION_AREAS.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}
              </select>
              <button type="submit" className="ghost" style={{ padding: "4px 10px", fontSize: 13 }}>Ko&apos;chirish</button>
            </form>
            <form action={deleteSection}>
              <input type="hidden" name="id" value={s.id} />
              <button type="submit" className="danger" style={{ padding: "4px 10px", fontSize: 13 }}>
                O&apos;chirish
              </button>
            </form>
          </div>
        ))}
        <p className="small muted" style={{ margin: 0 }}>Bo&apos;limni o&apos;chirsangiz, ichidagi yozuvlar ham o&apos;chadi.</p>
      </div>
    </Shell>
  );
}
