import Link from "next/link";
import Shell from "@/components/Shell";
import TgBadge from "@/components/TgBadge";
import { getItemCounts, getOwnerChat, getRecentItems, getSections, hasDb, type OwnerChat, type RecentItem, type Section } from "@/lib/db";
import { fmtDate, sectionHref } from "@/lib/kinds";
import { hasBot } from "@/lib/telegram";
import { sendShopReportNow } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ holat?: string }> }) {
  const sp = await searchParams;
  let sections: Section[] = [];
  let counts: Record<number, number> = {};
  let recent: RecentItem[] = [];
  let owner: OwnerChat | null = null;
  if (hasDb()) {
    try {
      sections = await getSections();
      counts = await getItemCounts();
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
      ) : (
        <form action={sendShopReportNow} className="row" style={{ marginBottom: 18, gap: 10, alignItems: "center" }}>
          <button className="btn" type="submit">📊 Do&apos;konlar holatini Telegramga yuborish</button>
          {sp.holat === "ok" ? <span className="small muted">Yuborildi ✅</span> : null}
          {sp.holat === "fail" ? <span className="small" style={{ color: "#b42318" }}>Yuborib bo&apos;lmadi, birozdan keyin qayta urinib ko&apos;ring.</span> : null}
        </form>
      )}
      {sp.holat === "noowner" ? <div className="notice small" style={{ marginBottom: 18 }}>Avval Telegramni ulang.</div> : null}

      <div className="grid">
        {sections.map((s) => (
          <Link key={s.id} href={sectionHref(s)} className="card sec-card">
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
