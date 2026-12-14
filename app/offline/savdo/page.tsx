import { Suspense } from "react";
import Shell from "@/components/Shell";
import { hasBillz } from "@/lib/billz";

import { NotConnected, Loading, KpiBlock, TrendBlock, TxnBlock, MonthsBlock, SellersBlock } from "../_ui/blocks";
import { OfflineHeader, loadOffline, type OfflineSearch } from "../_ui/header";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const PATH = "/offline/savdo";

export default async function Page({ searchParams }: { searchParams: Promise<OfflineSearch> }) {
  const sp = await searchParams;
  if (!hasBillz()) return <NotConnected />;
  const o = await loadOffline(sp, PATH);
  const c = o.c;
  return (
    <Shell active="offline">
      <OfflineHeader o={o} active="savdo" path={PATH} />
      {c ? (
        <div key={o.key}>
          <h2 style={{ marginTop: 8 }}>{c.period.label}</h2>
          <Suspense fallback={<Loading h={190} />}><KpiBlock c={c} /></Suspense>
          <Suspense fallback={<Loading title="Sof tushum dinamikasi" h={200} />}><TrendBlock c={c} /></Suspense>
          <Suspense fallback={<Loading title="Soatlar, to'lov turlari va kassirlar" h={260} />}><TxnBlock c={c} /></Suspense>
          <Suspense fallback={<Loading title="Oylar bo'yicha (12 oy)" h={200} />}><MonthsBlock c={c} /></Suspense>
          <Suspense fallback={<Loading title="Sotuvchilar" h={120} />}><SellersBlock c={c} /></Suspense>
        </div>
      ) : null}
    </Shell>
  );
}
