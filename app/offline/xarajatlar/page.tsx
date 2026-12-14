import { Suspense } from "react";
import Shell from "@/components/Shell";
import { hasBillz } from "@/lib/billz";
import { hasDb } from "@/lib/db";
import { NotConnected, Loading, ExpenseBlock } from "../_ui/blocks";
import { OfflineHeader, loadOffline, type OfflineSearch } from "../_ui/header";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const PATH = "/offline/xarajatlar";

export default async function Page({ searchParams }: { searchParams: Promise<OfflineSearch> }) {
  const sp = await searchParams;
  if (!hasBillz()) return <NotConnected />;
  const o = await loadOffline(sp, PATH);
  const c = o.c;
  return (
    <Shell active="offline">
      <OfflineHeader o={o} active="xarajatlar" path={PATH} />
      {c ? (
        <div key={o.key}>
          {hasDb() ? (
            <Suspense fallback={<Loading title="Xarajatlar va sof foyda" h={260} />}>
              <ExpenseBlock c={c} shopName={o.shopName} ok={sp.xok} err={sp.xx} back={o.plink(PATH, sp.xarajat === "hammasi" ? { xarajat: "hammasi" } : {})} showAll={sp.xarajat === "hammasi"} />
            </Suspense>
          ) : <div className="notice small">Ma&apos;lumotlar bazasi ulanmagan.</div>}
        </div>
      ) : null}
    </Shell>
  );
}
