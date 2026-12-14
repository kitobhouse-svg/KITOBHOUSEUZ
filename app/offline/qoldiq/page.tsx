import { Suspense } from "react";
import Shell from "@/components/Shell";
import { hasBillz } from "@/lib/billz";

import { NotConnected, Loading, StockBlock } from "../_ui/blocks";
import { OfflineHeader, loadOffline, type OfflineSearch } from "../_ui/header";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const PATH = "/offline/qoldiq";

export default async function Page({ searchParams }: { searchParams: Promise<OfflineSearch> }) {
  const sp = await searchParams;
  if (!hasBillz()) return <NotConnected />;
  const o = await loadOffline(sp, PATH);
  const c = o.c;
  return (
    <Shell active="offline">
      <OfflineHeader o={o} active="qoldiq" path={PATH} />
      {c ? (
        <div key={o.key}>
          <Suspense fallback={<Loading title="Qoldiq" h={260} />}><StockBlock c={c} /></Suspense>
        </div>
      ) : null}
    </Shell>
  );
}
