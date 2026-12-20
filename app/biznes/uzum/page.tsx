import Link from "next/link";
import Shell from "@/components/Shell";
import { tashkentToday } from "@/lib/billz";
import { resolveBizPeriod } from "@/lib/biz";
import { AreaPlans, ChannelFinance, Flash, PeriodBar, type BizSearch } from "../_ui";
import Ico, { IcoText } from "@/components/Ico";

export const dynamic = "force-dynamic";
const PATH = "/biznes/uzum";

export default async function Page({ searchParams }: { searchParams: Promise<BizSearch> }) {
  const sp = await searchParams;
  const p = resolveBizPeriod(sp, tashkentToday());
  return (
    <Shell active="uzum">
      <h1 className="ptitle"><Ico e="🛒" size={44} /> Uzum</h1>
      <p className="sub">Uzum Market do'koni: kirim-chiqim, analitika va e'lonlar. · {p.label}</p>
      <nav className="ftabs" aria-label="Uzum">
        <Link href="/biznes/uzum/kalkulyator"><IcoText text="🧮 Narx kalkulyatori" /></Link>
        <Link href="/analitika"><IcoText text="📈 Uzum analitika" /></Link>
        <Link href="/s/uzum"><IcoText text="🛒 Uzum e'lonlari" /></Link>
        <Link href="/biznes/moliya"><IcoText text="📊 Biznes moliyasi" /></Link>
      </nav>
      <Flash sp={sp} />
      <PeriodBar path={PATH} p={p} />
      <ChannelFinance channel="uzum" p={p} path={PATH} />
      <AreaPlans dir="biznes" area="uzum" href="/biznes/rejalar?soha=uzum" />
    </Shell>
  );
}
