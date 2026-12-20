import Link from "next/link";
import Shell from "@/components/Shell";
import { hasDb } from "@/lib/db";
import { tashkentToday } from "@/lib/billz";
import { dirSummaries, getAllPlans } from "@/lib/plans";
import { DirCard } from "@/app/rejalar/_ui";
import { AreaPlans } from "@/app/biznes/_ui";
import Ico from "@/components/Ico";

export const dynamic = "force-dynamic";

export default async function Page() {
  const today = tashkentToday();
  const plans = hasDb() ? await getAllPlans().catch(() => []) : [];
  const sum = dirSummaries(plans, today).find((s) => s.dir === "blog")!;
  return (
    <Shell active="blog">
      <h1 className="ptitle"><Ico e="🎥" size={44} /> Blog</h1>
      <p className="sub">Shaxsiy brend: YouTube va Instagram. Kitob House&apos;ning SMM&apos;i Biznes ichida alohida yuritiladi.</p>
      <div className="grid">
        <Link href="/blog/youtube" className="card sec-card"><Ico e="▶️" size={48} /><div className="t">YouTube</div><div className="c">Video rejalari va maqsadlar</div></Link>
        <Link href="/blog/instagram" className="card sec-card"><Ico e="📸" size={48} /><div className="t">Instagram</div><div className="c">Shaxsiy sahifa rejalari</div></Link>
        <Link href="/blog/rejalar" className="card sec-card"><Ico e="🗓" size={48} /><div className="t">Rejalar</div><div className="c">Blogning barcha rejalari</div></Link>
      </div>
      <div className="kpis kpis3" style={{ marginTop: 18 }}><DirCard s={sum} href="/blog/rejalar" /></div>
      <AreaPlans dir="blog" href="/blog/rejalar" />
    </Shell>
  );
}
