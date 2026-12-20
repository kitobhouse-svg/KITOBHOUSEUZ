import Link from "next/link";
import Shell from "@/components/Shell";
import { getSections, hasDb, type Section } from "@/lib/db";
import { tashkentToday } from "@/lib/billz";
import { resolveBizPeriod, som } from "@/lib/biz";
import { kitobHouseFinance } from "@/lib/biz-kh";
import { sectionHref } from "@/lib/kinds";
import { AreaPlans, PeriodBar, color, type BizSearch } from "../_ui";
import Ico from "@/components/Ico";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const PATH = "/biznes/kitob-house";

const SHOP = [
  { href: "/offline", icon: "🏠", t: "Do'kon: umumiy", c: "Bugungi savdo va moliyaviy holat" },
  { href: "/offline/savdo", icon: "📈", t: "Savdo", c: "Kunlar, soatlar, to'lov turlari" },
  { href: "/offline/kitoblar", icon: "📚", t: "Kitoblar", c: "Eng ko'p sotilganlar" },
  { href: "/offline/qoldiq", icon: "📦", t: "Tovar qoldig'i", c: "Ombordagi kitoblar" },
  { href: "/offline/xarajatlar", icon: "💸", t: "Xarajatlar va sof foyda", c: "Kunlik do'kon xarajatlari" },
  { href: "/offline/yetkazib-beruvchilar", icon: "🚚", t: "Yetkazib beruvchilar", c: "Qarzlar va to'lovlar" },
];

export default async function Page({ searchParams }: { searchParams: Promise<BizSearch> }) {
  const sp = await searchParams;
  const today = tashkentToday();
  const p = resolveBizPeriod(sp, today);
  const [kh, sections] = await Promise.all([
    kitobHouseFinance(p.start, p.end, today),
    hasDb() ? getSections().catch(() => [] as Section[]) : Promise.resolve([] as Section[]),
  ]);
  const mine = sections.filter((s) => s.area === "kitob_house");
  return (
    <Shell active="kitob-house">
      <h1 className="ptitle"><Ico e="🏪" size={44} /> Kitob House</h1>
      <p className="sub">Do&apos;kon, marketing va sotuv bir joyda. Pul Billz kassasi va do&apos;kon xarajatlaridan olinadi · {p.label}</p>
      <PeriodBar path={PATH} p={p} />

      <div className="kpis">
        <div className="card"><div className="small muted">Sof tushum (Billz)</div><div className="kv">{kh.net === null ? "—" : som(kh.net)}</div><div className="small muted">{kh.orders !== null ? `${Math.round(kh.orders)} ta chek` : ""}</div></div>
        <div className="card"><div className="small muted">Yalpi foyda</div><div className="kv">{kh.profit === null ? "—" : som(kh.profit)}</div><div className="small muted">tannarx ayrilgandan keyin</div></div>
        <div className="card"><div className="small muted">Do&apos;kon xarajati</div><div className="kv">{kh.operating === null ? "—" : som(kh.operating)}</div><div className="small muted">{kh.goods ? `+ tovar xaridi ${som(kh.goods)}` : "tovar xaridisiz"}</div></div>
        <div className="card"><div className="small muted">Sof foyda</div><div className="kv" style={{ color: kh.netProfit === null ? undefined : color(kh.netProfit) }}>{kh.netProfit === null ? "—" : som(kh.netProfit)}</div><div className="small muted">biznes moliyasiga shu summa boradi</div></div>
      </div>
      {kh.errors.length ? <div className="notice small" style={{ marginTop: 10 }}>⚠️ {kh.errors.join(" · ")}</div> : null}

      <h2 style={{ marginTop: 24 }}>Do&apos;kon (Billz)</h2>
      <div className="grid">
        {SHOP.map((x) => (
          <Link key={x.href} href={x.href} className="card sec-card"><Ico e="{x.icon}" size={48} /><div className="t">{x.t}</div><div className="c">{x.c}</div></Link>
        ))}
      </div>

      <h2 style={{ marginTop: 24 }}>Marketing va sotuv</h2>
      <div className="grid">
        {mine.map((s) => (
          <Link key={s.id} href={sectionHref(s)} className="card sec-card"><Ico e="{s.icon}" size={48} /><div className="t">{s.title}</div><div className="c">{s.kind === "instagram" ? "Kitob House SMM rejasi" : s.description || "Bo'lim"}</div></Link>
        ))}
        <Link href="/biznes/moliya" className="card sec-card"><Ico e="📊" size={48} /><div className="t">Biznes moliyasi</div><div className="c">Uch yo&apos;nalish jamlanmasi</div></Link>
      </div>

      <AreaPlans dir="biznes" area="kitob_house" href="/biznes/rejalar?soha=kitob_house" />
    </Shell>
  );
}
