import Link from "next/link";
import { Suspense } from "react";
import ShopSelect from "@/components/ShopSelect";
import * as B from "@/lib/billz-cached";
import { addDays, daysBetween, hasBillz, tashkentToday, type Detalization, type Shop } from "@/lib/billz";
import { DEFAULT_SHOP_ID } from "@/lib/shop-suppliers";
import { currentUser, hasArea } from "@/lib/staff";
import { ErrorBox, MAX_TXN_DAYS, PERIODS, attempt, resolvePeriod, sana, type Ctx, type Period } from "./blocks";
import Ico, { IcoText } from "@/components/Ico";

// Offline do'kon ichki bo'limlari. Har bir bo'lim o'z sahifasida, do'kon va davr tanlovi saqlanib qoladi.
export const TABS = [
  { key: "umumiy", path: "/offline", label: "🏠 Umumiy" },
  { key: "savdo", path: "/offline/savdo", label: "📈 Savdo" },
  { key: "kitoblar", path: "/offline/kitoblar", label: "📚 Kitoblar" },
  { key: "qoldiq", path: "/offline/qoldiq", label: "📦 Tovar qoldig'i" },
  { key: "xarajatlar", path: "/offline/xarajatlar", label: "💸 Xarajatlar va sof foyda" },
  { key: "yetkazib", path: "/offline/yetkazib-beruvchilar", label: "🚚 Yetkazib beruvchilar" },
] as const;
export type TabKey = (typeof TABS)[number]["key"];

export type OfflineSearch = { dokon?: string; davr?: string; dan?: string; gacha?: string; qoldiq?: string; xarajat?: string; xok?: string; xx?: string; ok?: string; xato?: string };

export type Offline = {
  today: string;
  period: Period;
  shops: Shop[];
  shopsErr: unknown | null;
  shop: Shop | null;
  shopId: string;
  shopName: string;
  c: Ctx | null;
  /** Do'kon (+ qo'shimcha) bilan havola. */
  link: (path: string, extra?: Record<string, string>) => string;
  /** Do'kon + davr (+ qo'shimcha) bilan havola. */
  plink: (path: string, extra?: Record<string, string>) => string;
  key: string;
};

export async function loadOffline(sp: OfflineSearch, path: string): Promise<Offline> {
  const today = tashkentToday();
  const period = resolvePeriod(sp, today);
  const days = daysBetween(period.start, period.end);
  const prevEnd = addDays(period.start, -1);
  const prevStart = addDays(prevEnd, -(days - 1));
  const detal: Detalization = days <= 62 ? "day" : days <= 190 ? "week" : "month";
  const txnStart = days > MAX_TXN_DAYS ? addDays(period.end, -(MAX_TXN_DAYS - 1)) : period.start;

  const shopsRes = hasBillz() ? await attempt(() => B.shops()) : ({ ok: true, v: [] as Shop[] } as const);
  const shops = shopsRes.ok ? shopsRes.v : [];
  const shop = shops.find((s) => s.id === sp.dokon) ?? shops.find((s) => /kitob\s*house/i.test(s.name)) ?? shops[0] ?? null;
  const shopId = shop?.id ?? DEFAULT_SHOP_ID;

  const link = (p: string, extra: Record<string, string> = {}) => {
    const q = new URLSearchParams();
    if (shop && shop.id !== DEFAULT_SHOP_ID) q.set("dokon", shop.id);
    for (const [k, v] of Object.entries(extra)) q.set(k, v);
    const s = q.toString();
    return s ? `${p}?${s}` : p;
  };
  const plink = (p: string, extra: Record<string, string> = {}) =>
    link(p, period.key === "oraliq" ? { dan: period.start, gacha: period.end, ...extra } : period.key === "30" ? extra : { davr: period.key, ...extra });

  const c: Ctx | null = shop
    ? { shopId: shop.id, today, period, days, prevStart, prevEnd, detal, txnStart, qs: (extra) => plink(path, extra), showAllSlow: sp.qoldiq === "hammasi" }
    : null;

  console.log(`[billz] page path=${path} shops=${shops.length} shop=${shop?.id ?? "-"} period=${period.start}..${period.end}`);
  return {
    today,
    period,
    shops,
    shopsErr: shopsRes.ok ? null : shopsRes.e,
    shop,
    shopId,
    shopName: shop?.name ?? "Store Kitobhouse",
    c,
    link,
    plink,
    key: `${shop?.id}-${period.start}-${period.end}`,
  };
}

export async function OfflineHeader({ o, active, path, withPeriod = true, sub }: { o: Offline; active: TabKey; path: string; withPeriod?: boolean; sub?: string }) {
  const user = await currentUser();
  return (
    <>
      <div className="spread">
        <div>
          <h1 className="ptitle"><Ico e="🏪" size={44} /> Do&apos;konlar</h1>
          <p className="sub">
            {sub ?? (
              <>
                Billz kassasi{o.shop ? `: ${o.shop.name}` : ""}
                {withPeriod ? <> · {o.period.label} ({sana(o.period.start)} – {sana(o.period.end)})</> : null}
              </>
            )}
          </p>
        </div>
        {o.shops.length > 1 && o.shop ? (
          <Suspense fallback={null}>
            <ShopSelect shops={o.shops} current={o.shop.id} />
          </Suspense>
        ) : null}
      </div>

      <nav className="ftabs" aria-label="Do'kon bo'limlari">
        {TABS.filter((t) => hasArea(user, `offline.${t.key}`)).map((t) => (
          <Link key={t.key} href={t.key === "yetkazib" ? o.link(t.path) : o.plink(t.path)} className={t.key === active ? "on" : ""}>
            <IcoText text={t.label} />
          </Link>
        ))}
      </nav>

      {withPeriod ? (
        <>
          <div className="row small" style={{ marginBottom: 10 }}>
            Davr:
            {PERIODS.map(([key, l]) => (
              <Link key={key} href={o.link(path, key === "30" ? {} : { davr: key })} className={`badge${o.period.key === key ? " ok" : ""}`}>{l}</Link>
            ))}
          </div>
          <form method="get" action={path} className="row small" style={{ marginBottom: 18 }}>
            {o.shop && o.shop.id !== DEFAULT_SHOP_ID ? <input type="hidden" name="dokon" value={o.shop.id} /> : null}
            <span>Oraliq:</span>
            <input type="date" name="dan" defaultValue={o.period.key === "oraliq" ? o.period.start : ""} style={{ width: "auto" }} />
            <span>–</span>
            <input type="date" name="gacha" defaultValue={o.period.key === "oraliq" ? o.period.end : ""} style={{ width: "auto" }} />
            <button className="ghost" style={{ padding: "6px 12px" }}>Ko&apos;rsatish</button>
          </form>
        </>
      ) : null}

      {o.shopsErr ? <ErrorBox e={o.shopsErr} /> : null}
      {hasBillz() && !o.shopsErr && !o.shop ? <div className="notice small">⚠️ Kalitga bog&apos;langan do&apos;kon topilmadi.</div> : null}
    </>
  );
}
