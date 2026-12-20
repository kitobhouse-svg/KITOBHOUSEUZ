import Link from "next/link";
import Shell from "@/components/Shell";
import TgBadge from "@/components/TgBadge";
import { getOwnerChat, getRecentItems, hasDb, type OwnerChat, type RecentItem } from "@/lib/db";
import { fmtDate } from "@/lib/kinds";
import { tashkentToday } from "@/lib/billz";
import { dirOf } from "@/lib/directions";
import { dirSummaries, getAllPlans, type Plan } from "@/lib/plans";
import { DirCard } from "@/app/rejalar/_ui";
import { hasBot } from "@/lib/telegram";
import { sendShopReportNow } from "@/app/actions";
import Ico from "@/components/Ico";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ holat?: string }> }) {
  const sp = await searchParams;
  let recent: RecentItem[] = [];
  let owner: OwnerChat | null = null;
  let plans: Plan[] = [];
  if (hasDb()) {
    try {
      [recent, owner, plans] = await Promise.all([getRecentItems(8), getOwnerChat(), getAllPlans().catch(() => [] as Plan[])]);
    } catch {}
  }
  const sums = dirSummaries(plans, tashkentToday());
  const late = sums.filter((x) => x.state === "orqada").map((x) => dirOf(x.dir)!.label);
  const empty = sums.filter((x) => x.state === "yoq").map((x) => dirOf(x.dir)!.label);
  const behind = late.length
    ? `Orqada qolayotgan yo'nalish: ${late.join(", ")}. Rejalar sahifasida nima qolganini ko'ring.`
    : empty.length === 3
      ? "Hali reja kiritilmagan. Rejalar sahifasida har bir yo'nalishga yillik maqsad va haftalik ish qo'shing."
      : `Rejalar vaqtga mos ketyapti${empty.length ? `; ${empty.join(" va ")} uchun hali reja yo'q` : ""}.`;
  return (
    <Shell active="home">
      <h1>Assalomu alaykum 👋</h1>
      <p className="sub">Uch yo&apos;nalish: shaxsiy hayot, biznes va blog. Har birining rejasi va puli shu yerda.</p>

      {!hasBot() || !owner ? (
        <div className="notice small" style={{ marginBottom: 18 }}>
          📲 Telegram bot hali to&apos;liq ulanmagan. <Link href="/sozlamalar"><b>Sozlamalar</b></Link> sahifasida ulang.
        </div>
      ) : (
        <form action={sendShopReportNow} className="row" style={{ marginBottom: 18, gap: 10, alignItems: "center" }}>
          <button className="btn" type="submit">📊 Do&apos;konlar holatini Telegramga yuborish</button>
          {sp.holat === "ok" ? <span className="small muted">Yuborildi ✅</span> : null}
          {sp.holat === "fail" ? <span className="small" style={{ color: "var(--err)" }}>Yuborib bo&apos;lmadi, birozdan keyin qayta urinib ko&apos;ring.</span> : null}
        </form>
      )}
      {sp.holat === "noowner" ? <div className="notice small" style={{ marginBottom: 18 }}>Avval Telegramni ulang.</div> : null}

      <div className="notice small" style={{ marginBottom: 14 }}>{behind}</div>
      <div className="kpis kpis3">
        {sums.map((x) => <DirCard key={x.dir} s={x} href={dirOf(x.dir)!.href} />)}
      </div>

      <div className="grid" style={{ marginTop: 18 }}>
        <Link href="/rejalar" className="card sec-card"><Ico e="🗓" size={48} /><div className="t">Rejalar</div><div className="c">Uch yo&apos;nalish bir joyda</div></Link>
        <Link href="/moliya" className="card sec-card"><Ico e="💰" size={48} /><div className="t">Shaxsiy moliya</div><div className="c">Shaxsiy hayot</div></Link>
        <Link href="/biznes/moliya" className="card sec-card"><Ico e="📊" size={48} /><div className="t">Biznes moliyasi</div><div className="c">Kitob House, Uzum, ulgurji</div></Link>
        <Link href="/offline" className="card sec-card"><Ico e="🏪" size={48} /><div className="t">Do&apos;konlar</div><div className="c">Billz: bugungi savdo</div></Link>
        <Link href="/blog" className="card sec-card"><Ico e="🎥" size={48} /><div className="t">Blog</div><div className="c">YouTube va Instagram</div></Link>
        <Link href="/sozlamalar#yangi-bolim" className="card sec-card" style={{ borderStyle: "dashed" }}>
          <Ico e="＋" size={48} />
          <div className="t">Yangi bo&apos;lim</div>
          <div className="c">Istalgan yo&apos;nalishga qo&apos;shish mumkin</div>
        </Link>
      </div>

      <h2 style={{ marginTop: 30 }}>Oxirgi o&apos;zgarishlar</h2>
      <div className="card item-list" style={{ padding: 0 }}>
        {recent.length === 0 ? <div style={{ padding: 16 }} className="muted">Hozircha yozuv yo&apos;q.</div> : null}
        {recent.map((i) => (
          <Link key={i.id} href={`/s/${i.slug}/${i.id}`} className="item">
            <div className="spread">
              <span className="title kpi-row" style={{ gap: 8 }}><Ico e={i.icon} size={26} /> {i.title}</span>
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
