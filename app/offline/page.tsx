import { Suspense } from "react";
import Shell from "@/components/Shell";
import { hasBillz } from "@/lib/billz";
import { KpiBlock, Loading, NotConnected, TodayBlock } from "./_ui/blocks";
import { OfflineHeader, loadOffline, type OfflineSearch } from "./_ui/header";
import { OverviewBlock } from "./_ui/overview";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const PATH = "/offline";

// Umumiy ko'rinish: bugungi savdo, davr ko'rsatkichlari va moliyaviy holat qisqacha.
// Batafsil ma'lumot va kiritish formalari ichki bo'limlarda.
export default async function OfflinePage({ searchParams }: { searchParams: Promise<OfflineSearch> }) {
  const sp = await searchParams;
  if (!hasBillz()) return <NotConnected />;
  const o = await loadOffline(sp, PATH);
  const c = o.c;
  return (
    <Shell active="offline">
      <OfflineHeader o={o} active="umumiy" path={PATH} />
      {c ? (
        <div key={o.key}>
          <Suspense fallback={<Loading title="Bugungi savdo" h={220} />}>
            <TodayBlock shopId={c.shopId} shopName={o.shopName} today={c.today} expHref={o.link("/offline/xarajatlar", { davr: "bugun" })} />
          </Suspense>
          <h2 style={{ marginTop: 8 }}>{c.period.label}</h2>
          <Suspense fallback={<Loading h={190} />}><KpiBlock c={c} compact /></Suspense>
          <Suspense fallback={<Loading title="Moliyaviy holat" h={160} />}><OverviewBlock c={c} o={o} /></Suspense>
        </div>
      ) : null}
    </Shell>
  );
}
