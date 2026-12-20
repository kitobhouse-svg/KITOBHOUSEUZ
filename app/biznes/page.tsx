import Link from "next/link";
import Shell from "@/components/Shell";
import { hasDb } from "@/lib/db";
import { tashkentToday } from "@/lib/billz";
import { getBizEntries, resolveBizPeriod, som, sumBiz } from "@/lib/biz";
import { kitobHouseFinance } from "@/lib/biz-kh";
import { dirSummaries, getAllPlans } from "@/lib/plans";
import { DirCard } from "@/app/rejalar/_ui";
import { color } from "./_ui";
import Ico from "@/components/Ico";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function Page() {
  const today = tashkentToday();
  const p = resolveBizPeriod({}, today);
  const [kh, entries, plans] = await Promise.all([
    kitobHouseFinance(p.start, p.end, today),
    hasDb() ? getBizEntries(null, p.start, p.end).catch(() => null) : Promise.resolve(null),
    hasDb() ? getAllPlans().catch(() => []) : Promise.resolve([]),
  ]);
  const uz = sumBiz((entries ?? []).filter((e) => e.channel === "uzum"));
  const ul = sumBiz((entries ?? []).filter((e) => e.channel === "ulgurji"));
  const total = (kh.netProfit ?? 0) + (entries ? uz.net + ul.net : 0);
  const sum = dirSummaries(plans, today).find((s) => s.dir === "biznes")!;
  const card = (href: string, icon: string, t: string, v: number | null, c: string) => (
    <Link href={href} className="card" style={{ display: "block" }}>
      <div className="spread"><b>{icon} {t}</b><span className="small muted">›</span></div>
      <div className="kv" style={{ color: v === null ? undefined : color(v) }}>{v === null ? "—" : som(v)}</div>
      <div className="small muted">{c}</div>
    </Link>
  );
  return (
    <Shell active="biznes">
      <h1 className="ptitle"><Ico e="💼" size={44} /> Biznes</h1>
      <p className="sub">Kitob House, Uzum va ulgurji savdo hozircha alohida yuritiladi. Har birining puli biznes moliyasida jamlanadi.</p>

      <h2>{p.label}: sof foyda</h2>
      <div className="kpis">
        {card("/biznes/moliya", "📊", "Biznes jami", total, kh.netProfit === null ? "Kitob House hisobga kirmadi" : "uch yo'nalish birga")}
        {card("/biznes/kitob-house", "🏪", "Kitob House", kh.netProfit, kh.net !== null ? `tushum ${som(kh.net)}` : "Billz'dan o'qib bo'lmadi")}
        {card("/biznes/uzum", "🛒", "Uzum", entries ? uz.net : null, entries ? `kirim ${som(uz.income)}` : "")}
        {card("/biznes/ulgurji", "📦", "Ulgurji savdo", entries ? ul.net : null, entries ? `kirim ${som(ul.income)}` : "")}
      </div>

      <div className="spread" style={{ marginTop: 26 }}>
        <h2>🗓 Biznes rejalari</h2>
        <Link href="/biznes/rejalar" className="small">Rejalarni ochish ›</Link>
      </div>
      <div className="kpis kpis3"><DirCard s={sum} href="/biznes/rejalar" /></div>

      <h2 style={{ marginTop: 26 }}>Bo&apos;limlar</h2>
      <div className="grid">
        <Link href="/biznes/kitob-house" className="card sec-card"><Ico e="🏪" size={48} /><div className="t">Kitob House</div><div className="c">Do&apos;kon, SMM, marketing, sotuv</div></Link>
        <Link href="/biznes/uzum" className="card sec-card"><Ico e="🛒" size={48} /><div className="t">Uzum</div><div className="c">Kirim-chiqim, analitika, e&apos;lonlar</div></Link>
        <Link href="/biznes/ulgurji" className="card sec-card"><Ico e="📦" size={48} /><div className="t">Ulgurji savdo</div><div className="c">Kirim-chiqim va foyda</div></Link>
        <Link href="/biznes/moliya" className="card sec-card"><Ico e="📊" size={48} /><div className="t">Biznes moliyasi</div><div className="c">Jamlanma hisobot</div></Link>
      </div>
    </Shell>
  );
}
