import Link from "next/link";
import Shell from "@/components/Shell";
import { hasDb } from "@/lib/db";
import { tashkentToday } from "@/lib/billz";
import { CHANNELS, getBizEntries, resolveBizPeriod, som, sumBiz, type BizEntry } from "@/lib/biz";
import { kitobHouseFinance } from "@/lib/biz-kh";
import { PeriodBar, color, periodHref, type BizSearch } from "../_ui";
import Ico from "@/components/Ico";
import { BarChart, C, Donut } from "@/components/charts";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Row = { key: string; label: string; icon: string; href: string; income: number | null; expense: number | null; profit: number | null; note: string };

export default async function Page({ searchParams }: { searchParams: Promise<BizSearch> }) {
  const sp = await searchParams;
  const today = tashkentToday();
  const p = resolveBizPeriod(sp, today);
  const [kh, entries] = await Promise.all([
    kitobHouseFinance(p.start, p.end, today),
    hasDb() ? getBizEntries(null, p.start, p.end).catch(() => null) : Promise.resolve(null),
  ]);
  const by = (ch: string) => sumBiz((entries ?? []).filter((e: BizEntry) => e.channel === ch));
  const uz = by("uzum");
  const ul = by("ulgurji");
  const ch = (k: string) => CHANNELS.find((c) => c.key === k)!;

  const rows: Row[] = [
    {
      key: "kitob_house",
      label: ch("kitob_house").label,
      icon: ch("kitob_house").icon,
      href: periodHref("/biznes/kitob-house", p),
      income: kh.net,
      expense: kh.operating,
      profit: kh.netProfit,
      note: kh.profit !== null ? `Billz yalpi foydasi ${som(kh.profit)}, undan do'kon xarajatlari ayrildi` : "Billz'dan o'qib bo'lmadi",
    },
    {
      key: "uzum",
      label: ch("uzum").label,
      icon: ch("uzum").icon,
      href: periodHref("/biznes/uzum", p),
      income: entries ? uz.income : null,
      expense: entries ? uz.expense : null,
      profit: entries ? uz.net : null,
      note: "kirim − chiqim (tovar xaridi ham chiqimda)",
    },
    {
      key: "ulgurji",
      label: ch("ulgurji").label,
      icon: ch("ulgurji").icon,
      href: periodHref("/biznes/ulgurji", p),
      income: entries ? ul.income : null,
      expense: entries ? ul.expense : null,
      profit: entries ? ul.net : null,
      note: "kirim − chiqim (tovar xaridi ham chiqimda)",
    },
  ];
  const sum = (k: "income" | "expense" | "profit") => rows.reduce((a, r) => a + (r[k] ?? 0), 0);
  const missing = rows.filter((r) => r.profit === null).map((r) => r.label);
  const total = sum("profit");
  const maxAbs = Math.max(1, ...rows.map((r) => Math.abs(r.profit ?? 0)));

  return (
    <Shell active="biznes-moliya">
      <h1 className="ptitle"><Ico e="📊" size={44} /> Biznes moliyasi</h1>
      <p className="sub">Kitob House, Uzum va ulgurji savdo puli alohida hisoblanib, shu yerda jamlanadi. Shaxsiy pul bu hisobga kirmaydi. · {p.label}</p>
      <PeriodBar path="/biznes/moliya" p={p} />

      <div className="kpis">
        <div className="card"><div className="small muted">Jami tushum</div><div className="kv">{som(sum("income"))}</div></div>
        <div className="card"><div className="small muted">Jami xarajat</div><div className="kv">{som(sum("expense"))}</div></div>
        <div className="card"><div className="small muted">Biznes sof foydasi</div><div className="kv" style={{ color: color(total) }}>{som(total)}</div><div className="small muted">{missing.length ? `${missing.join(", ")} hisobga kirmadi` : "uch yo'nalish birga"}</div></div>
      </div>

      <div className="chart-grid">
        <div className="card chart-card">
          <h2>Yo&apos;nalishlar: tushum, xarajat, foyda</h2>
          <BarChart labels={rows.map((r) => r.label)} height={200}
            series={[
              { name: "Tushum", color: C.blue, values: rows.map((r) => r.income ?? 0) },
              { name: "Xarajat", color: C.amber, values: rows.map((r) => r.expense ?? 0) },
              { name: "Sof foyda", color: C.green, values: rows.map((r) => Math.max(0, r.profit ?? 0)) },
            ]} />
        </div>
        <div className="card chart-card mt0">
          <h2>Tushum ulushi</h2>
          <Donut parts={rows.map((r, i) => ({ label: r.label, value: r.income ?? 0, color: [C.orange, C.violet, C.teal][i] }))} sub="jami tushum" size={140} />
        </div>
      </div>

      <h2 style={{ marginTop: 24 }}>Yo&apos;nalishlar bo&apos;yicha</h2>
      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        <table className="tbl">
          <thead><tr><th>Yo&apos;nalish</th><th>Tushum</th><th>Xarajat</th><th>Sof foyda</th><th>Ulushi</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td><Link href={r.href} className="kpi-row" style={{ gap: 8 }}><Ico e={r.icon} size={28} /><b>{r.label}</b></Link><div className="small muted">{r.note}</div></td>
                <td>{r.income === null ? "—" : som(r.income)}</td>
                <td>{r.expense === null ? "—" : som(r.expense)}</td>
                <td style={{ color: r.profit === null ? undefined : color(r.profit) }}><b>{r.profit === null ? "—" : som(r.profit)}</b></td>
                <td style={{ minWidth: 120 }}>
                  {r.profit !== null ? (
                    <div className="htrack"><div className="hfill" style={{ width: `${(Math.abs(r.profit) / maxAbs) * 100}%`, background: color(r.profit) }} /></div>
                  ) : null}
                </td>
              </tr>
            ))}
            <tr>
              <td><b>Jami</b></td>
              <td><b>{som(sum("income"))}</b></td>
              <td><b>{som(sum("expense"))}</b></td>
              <td style={{ color: color(total) }}><b>{som(total)}</b></td>
              <td />
            </tr>
          </tbody>
        </table>
      </div>
      {kh.errors.length ? <div className="notice small" style={{ marginTop: 10 }}>⚠️ {kh.errors.join(" · ")}</div> : null}
      {entries === null && hasDb() ? <div className="notice small" style={{ marginTop: 10 }}>⚠️ Uzum va ulgurji yozuvlarini o&apos;qib bo&apos;lmadi.</div> : null}

      <div className="card small muted" style={{ marginTop: 16 }}>
        <b>Qanday hisoblanadi.</b> Kitob House: Billz&apos;dagi Store Kitobhouse do&apos;konining yalpi foydasi (sotilgan kitob tannarxi ayrilgan) minus do&apos;kon xarajatlari; «Tovar xaridi» ikki marta ayrilmaydi. Uzum va ulgurji: shu davrda yozilgan kirim minus chiqim, ya&apos;ni pul oqimi; tovar xaridi ham chiqim bo&apos;lib kiradi, shuning uchun ko&apos;p tovar olingan oyda foyda kamroq ko&apos;rinadi.
      </div>

      <div className="grid" style={{ marginTop: 18 }}>
        <Link href="/offline/xarajatlar" className="card sec-card"><Ico e="💸" size={48} /><div className="t">Kitob House xarajati</div><div className="c">Do&apos;kon xarajatlarini yozish</div></Link>
        <Link href={periodHref("/biznes/uzum", p)} className="card sec-card"><Ico e="🛒" size={48} /><div className="t">Uzum kirim-chiqimi</div><div className="c">Yozish va ro&apos;yxat</div></Link>
        <Link href={periodHref("/biznes/ulgurji", p)} className="card sec-card"><Ico e="📦" size={48} /><div className="t">Ulgurji kirim-chiqimi</div><div className="c">Yozish va ro&apos;yxat</div></Link>
      </div>
    </Shell>
  );
}
