import Link from "next/link";
import Shell from "@/components/Shell";
import TgBadge from "@/components/TgBadge";
import { db, getOwnerChat, getRecentItems, getSections, hasDb, type OwnerChat, type RecentItem, type Section } from "@/lib/db";
import { fmtDate } from "@/lib/kinds";
import { hasBot } from "@/lib/telegram";

export const dynamic = "force-dynamic";

export default async function Home() {
  let sections: Section[] = [];
  let counts: Record<number, number> = {};
  let recent: RecentItem[] = [];
  let owner: OwnerChat | null = null;
  if (hasDb()) {
    try {
      sections = await getSections();
      const rows = await db()<{ section_id: number; n: number }[]>`
        select section_id::int, count(*)::int as n from items group by section_id`;
      counts = Object.fromEntries(rows.map((r) => [r.section_id, r.n]));
      recent = await getRecentItems(8);
      owner = await getOwnerChat();
    } catch {}
  }
  return (
    <Shell active="home">
      <h1>Assalomu alaykum 👋</h1>
      <p className="sub">Kitob House haqidagi hamma narsa shu yerda.</p>

      {!hasBot() || !owner ? (
        <div className="notice small" style={{ marginBottom: 18 }}>
          📲 Telegram bot hali to&apos;liq ulanmagan. <Link href="/sozlamalar"><b>Sozlamalar</b></Link> sahifasida ulang.
        </div>
      ) : null}

      <div className="grid">
        {sections.map((s) => (
          <Link key={s.id} href={`/s/${s.slug}`} className="card sec-card">
            <div className="ic">{s.icon}</div>
            <div className="t">{s.title}</div>
            <div className="c">{counts[s.id] ?? 0} ta yozuv</div>
          </Link>
        ))}
        <Link href="/sozlamalar#yangi-bolim" className="card sec-card" style={{ borderStyle: "dashed" }}>
          <div className="ic">＋</div>
          <div className="t">Yangi bo&apos;lim</div>
          <div className="c">Istalgan payt qo&apos;shish mumkin</div>
        </Link>
      </div>

      <h2 style={{ marginTop: 30 }}>Oxirgi o&apos;zgarishlar</h2>
      <div className="card item-list" style={{ padding: 0 }}>
        {recent.length === 0 ? <div style={{ padding: 16 }} className="muted">Hozircha yozuv yo&apos;q.</div> : null}
        {recent.map((i) => (
          <Link key={i.id} href={`/s/${i.slug}/${i.id}`} className="item">
            <div className="spread">
              <span className="title">{i.icon} {i.title}</span>
              <span className="row small muted">
                <TgBadge s={i.telegram_status} /> {fmtDate(i.updated_at)}
              </span>
            </div>
            <div className="small muted">{i.section_title} · {i.status}</div>
          </Link>
        ))}
      </div>
    </Shell>
  );
}
