import Link from "next/link";
import Shell from "@/components/Shell";
import { tashkentToday } from "@/lib/billz";
import { resolveBizPeriod } from "@/lib/biz";
import { AreaPlans, ChannelFinance, Flash, PeriodBar, type BizSearch } from "../_ui";

export const dynamic = "force-dynamic";
const PATH = "/biznes/ulgurji";

export default async function Page({ searchParams }: { searchParams: Promise<BizSearch> }) {
  const sp = await searchParams;
  const p = resolveBizPeriod(sp, tashkentToday());
  return (
    <Shell active="ulgurji">
      <h1>📦 Ulgurji savdo</h1>
      <p className="sub">Ulgurji savdo: kirim-chiqim va foyda. Kitob House va Uzum'dan alohida hisoblanadi. · {p.label}</p>
      <nav className="ftabs" aria-label="Ulgurji">
        <Link href="/biznes/moliya">📊 Biznes moliyasi</Link>
      </nav>
      <Flash sp={sp} />
      <PeriodBar path={PATH} p={p} />
      <ChannelFinance channel="ulgurji" p={p} path={PATH} />
      <AreaPlans dir="biznes" area="ulgurji" href="/biznes/rejalar?soha=ulgurji" />
    </Shell>
  );
}
