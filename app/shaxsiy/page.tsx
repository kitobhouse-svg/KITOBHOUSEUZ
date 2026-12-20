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
  const sum = dirSummaries(plans, today).find((s) => s.dir === "shaxsiy")!;
  return (
    <Shell active="shaxsiy">
      <h1 className="ptitle"><Ico e="👤" size={44} /> Shaxsiy hayot</h1>
      <p className="sub">Shaxsiy pul, rejalar va kitoblar. Biznes puli bu yerga aralashmaydi.</p>
      <div className="grid">
        <Link href="/moliya" className="card sec-card"><Ico e="💰" size={48} /><div className="t">Moliya</div><div className="c">Kirim-chiqim, jamg'armalar, qarzlar</div></Link>
        <Link href="/shaxsiy/rejalar" className="card sec-card"><Ico e="🗓" size={48} /><div className="t">Rejalar</div><div className="c">Yillik, oylik va haftalik shaxsiy rejalar</div></Link>
        <Link href="/kitoblar" className="card sec-card"><Ico e="📖" size={48} /><div className="t">Kitoblar</div><div className="c">O&apos;qilgan kitoblar va fikrlar</div></Link>
      </div>
      <div className="kpis kpis3" style={{ marginTop: 18 }}><DirCard s={sum} href="/shaxsiy/rejalar" /></div>
      <AreaPlans dir="shaxsiy" href="/shaxsiy/rejalar" />
    </Shell>
  );
}
