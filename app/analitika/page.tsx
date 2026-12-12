import Link from "next/link";
import Shell from "@/components/Shell";
import {
  UzumError,
  dayKey,
  getSales,
  getShops,
  getStock,
  hasUzum,
  monthKey,
  startOfMonthTashkent,
  startOfTodayTashkent,
  type Sale,
  type Shop,
  type StockRow,
} from "@/lib/uzum";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const DAY = 24 * 3600 * 1000;
const OY_NOMLARI = ["yan", "fev", "mar", "apr", "may", "iyun", "iyul", "avg", "sen", "okt", "noy", "dek"];

function som(v: number) {
  return Math.round(v).toLocaleString("ru-RU").replace(/,/g, " ") + " so'm";
}

function errMessage(e: unknown) {
  if (e instanceof UzumError) {
    const hint =
      e.status === 401
        ? " Kalit noto'g'ri yoki o'chirilgan. Uzum'da yangi kalit yarating."
        : e.status === 403
          ? " Kalitda bu ma'lumot uchun ruxsat yo'q. Uzum'dagi kalit ruxsatlarini tekshiring."
          : e.status === 429
            ? " Uzum so'rovlar limitiga yetdik, birozdan keyin sahifani yangilang."
            : "";
    return `${e.where}: ${e.message}${e.status ? ` (kod ${e.status})` : ""}.${hint}`;
  }
  return (e as Error).message;
}

function Bars({ data }: { data: { label: string; value: number; sub?: string }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="bars">
      {data.map((d) => (
        <div key={d.label} className="bar" title={`${d.label}: ${som(d.value)}${d.sub ? ` · ${d.sub}` : ""}`}>
          <div className="fill" style={{ height: `${Math.max(2, (d.value / max) * 100)}%`, opacity: d.value ? 1 : 0.25 }} />
          <div className="lbl">{d.label}</div>
        </div>
      ))}
    </div>
  );
}

export default async function AnalitikaPage({
  searchParams,
}: {
  searchParams: Promise<{ oy?: string; qoldiq?: string; dokon?: string }>;
}) {
  const sp = await searchParams;
  const months = [3, 6, 12].includes(Number(sp.oy)) ? Number(sp.oy) : 6;
  const allStock = sp.qoldiq === "hammasi";

  if (!hasUzum()) {
    return (
      <Shell active="analitika">
        <h1>📊 Analitika</h1>
        <p className="sub">Uzum Market do&apos;koningiz sotuvlari, eng ko&apos;p sotilgan kitoblar va qoldiqlar.</p>
        <div className="card stack">
          <b>Uzum hali ulanmagan</b>
          <ol className="small" style={{ margin: 0, paddingLeft: 18 }}>
            <li>seller.uzum.uz → <b>API kalitlari</b> sahifasida <b>Kalitni yaratish</b> tugmasini bosing.</li>
            <li>Ruxsatlardan faqat ko&apos;rish (o&apos;qish) ruxsatlarini belgilang: mahsulotlar, buyurtmalar va moliya.</li>
            <li>Kalitni nusxalang.</li>
            <li>Vercel → kitobhouse → Settings → Environment Variables: nomi <code>UZUM_API_KEY</code>, qiymati kalit.</li>
            <li>Deployments → oxirgi deploy → Redeploy.</li>
          </ol>
          <div className="small muted">Kalitni hech kimga, jumladan chatga ham yubormang.</div>
        </div>
      </Shell>
    );
  }

  const now = Date.now();
  const today = startOfTodayTashkent(now);
  const from = Math.min(startOfMonthTashkent(months - 1, now), today - 29 * DAY);

  let shops: Shop[] = [];
  let sales: (Sale & { shopId?: number })[] = [];
  let stock: (StockRow & { shopId?: number })[] = [];
  const errors: string[] = [];

  try {
    shops = await getShops();
    if (shops.length === 0) errors.push("Do'konlar: kalitga bog'langan do'kon topilmadi.");
  } catch (e) {
    errors.push(errMessage(e));
  }
  // Har bir do'konni alohida so'raymiz: kalit ko'rmaydigan do'kon boshqalarini to'xtatmasin.
  const okShops: Shop[] = [];
  const closedShops: Shop[] = [];
  const shopLog: string[] = [];
  await Promise.all(
    shops.map(async (shop) => {
      const [salesRes, stockRes] = await Promise.allSettled([getSales([shop.id], from, now), getStock([shop.id])]);
      const closed = [salesRes, stockRes].every(
        (r) => r.status === "rejected" && r.reason instanceof UzumError && [403, 500].includes(r.reason.status),
      );
      shopLog.push(`${shop.id}:${salesRes.status === "fulfilled" ? salesRes.value.length : "x"}/${stockRes.status === "fulfilled" ? stockRes.value.length : "x"}`);
      if (closed) {
        closedShops.push(shop);
        return;
      }
      okShops.push(shop);
      if (salesRes.status === "fulfilled") sales.push(...salesRes.value.map((s) => ({ ...s, shopId: shop.id })));
      else errors.push(`${shop.name}: ${errMessage(salesRes.reason)}`);
      if (stockRes.status === "fulfilled") stock.push(...stockRes.value.map((r) => ({ ...r, shopId: shop.id })));
      else errors.push(`${shop.name}: ${errMessage(stockRes.reason)}`);
    }),
  );
  okShops.sort((a, b) => a.name.localeCompare(b.name));
  if (shops.length && okShops.length === 0) {
    errors.push("Kalit birorta do'konning sotuv va mahsulotlarini ochmadi (Uzum: Shop is not available). Kalit qaysi do'konlarga ruxsat berilgan holda yaratilganini tekshiring.");
  }

  // Do'kon tanlovi
  const picked = okShops.find((s) => String(s.id) === sp.dokon) ?? null;
  if (picked) {
    sales = sales.filter((s) => s.shopId === picked.id);
    stock = stock.filter((r) => r.shopId === picked.id);
  }

  // Tekshirish uchun qisqa jurnal (kalit yoki shaxsiy ma'lumot yozilmaydi)
  console.log(
    `[analitika] shops=${shops.length} perShop=${shopLog.join(",")} sales=${sales.length} stock=${stock.length} errors=${JSON.stringify(errors)}`,
  );

  // Kunlik (oxirgi 30 kun)
  const byDay = new Map<string, { rev: number; qty: number }>();
  const byMonth = new Map<string, { rev: number; qty: number; profit: number }>();
  for (const s of sales) {
    if (!s.date) continue;
    const d = byDay.get(dayKey(s.date)) ?? { rev: 0, qty: 0 };
    d.rev += s.revenue;
    d.qty += s.qty;
    byDay.set(dayKey(s.date), d);
    const m = byMonth.get(monthKey(s.date)) ?? { rev: 0, qty: 0, profit: 0 };
    m.rev += s.revenue;
    m.qty += s.qty;
    m.profit += s.profit;
    byMonth.set(monthKey(s.date), m);
  }
  const days = Array.from({ length: 30 }, (_, i) => {
    const t = today - (29 - i) * DAY;
    const k = dayKey(t);
    const v = byDay.get(k) ?? { rev: 0, qty: 0 };
    return { key: k, label: k.slice(8), value: v.rev, sub: `${v.qty} dona` };
  });
  const monthRows = Array.from({ length: months }, (_, i) => {
    const t = startOfMonthTashkent(months - 1 - i, now);
    const k = monthKey(t + DAY);
    const v = byMonth.get(k) ?? { rev: 0, qty: 0, profit: 0 };
    return { key: k, label: `${OY_NOMLARI[Number(k.slice(5)) - 1]} ${k.slice(2, 4)}`, ...v };
  });

  const todayV = byDay.get(dayKey(today)) ?? { rev: 0, qty: 0 };
  const yestV = byDay.get(dayKey(today - DAY)) ?? { rev: 0, qty: 0 };
  const thisMonth = monthRows[monthRows.length - 1];
  const prevMonth = monthRows[monthRows.length - 2];

  // Eng ko'p sotilgan kitoblar (tanlangan davr)
  const top = new Map<string, { title: string; qty: number; rev: number }>();
  for (const s of sales) {
    const k = String(s.productId || s.title);
    const t = top.get(k) ?? { title: s.title, qty: 0, rev: 0 };
    t.qty += s.qty;
    t.rev += s.revenue;
    top.set(k, t);
  }
  const topList = [...top.values()].filter((t) => t.qty > 0).sort((a, b) => b.qty - a.qty || b.rev - a.rev).slice(0, 15);

  // Qoldiqlar
  const stockSorted = [...stock].sort((a, b) => a.total - b.total || a.title.localeCompare(b.title));
  const zero = stock.filter((r) => r.total === 0).length;
  const low = stock.filter((r) => r.total > 0 && r.total <= 2).length;
  const units = stock.reduce((a, r) => a + r.total, 0);
  const stockShown = allStock ? stockSorted : stockSorted.slice(0, 40);

  return (
    <Shell active="analitika">
      <div className="spread">
        <div>
          <h1>📊 Analitika</h1>
          <p className="sub">
            Uzum Market{picked ? `: ${picked.name}` : okShops.length ? `: ${okShops.map((s) => s.name).join(", ")}` : ""}. Ma&apos;lumot har 10 daqiqada yangilanadi.
          </p>
          {okShops.length > 1 ? (
            <div className="row small" style={{ marginTop: -12, marginBottom: 16 }}>
              Do&apos;kon:
              <Link href={`/analitika?oy=${months}`} className={`badge${!picked ? " ok" : ""}`}>Hammasi</Link>
              {okShops.map((s) => (
                <Link key={s.id} href={`/analitika?oy=${months}&dokon=${s.id}`} className={`badge${picked?.id === s.id ? " ok" : ""}`}>{s.name}</Link>
              ))}
            </div>
          ) : null}
        </div>
        <div className="row small">
          Davr:
          {[3, 6, 12].map((m) => (
            <Link key={m} href={`/analitika?oy=${m}${picked ? `&dokon=${picked.id}` : ""}`} className={`badge${m === months ? " ok" : ""}`}>{m} oy</Link>
          ))}
        </div>
      </div>

      {closedShops.length && okShops.length ? (
        <div className="notice small" style={{ marginBottom: 12 }}>
          ℹ️ Bu kalit {closedShops.map((s) => s.name).join(", ")} do&apos;konlarining ma&apos;lumotini ochmaydi, ular hisobga kirmadi.
        </div>
      ) : null}
      {errors.map((e) => (
        <div key={e} className="notice small" style={{ marginBottom: 12 }}>⚠️ {e}</div>
      ))}

      <div className="kpis">
        <div className="card"><div className="small muted">Bugun</div><div className="kv">{som(todayV.rev)}</div><div className="small muted">{todayV.qty} dona</div></div>
        <div className="card"><div className="small muted">Kecha</div><div className="kv">{som(yestV.rev)}</div><div className="small muted">{yestV.qty} dona</div></div>
        <div className="card"><div className="small muted">Shu oy</div><div className="kv">{som(thisMonth?.rev ?? 0)}</div><div className="small muted">{thisMonth?.qty ?? 0} dona</div></div>
        <div className="card"><div className="small muted">O&apos;tgan oy</div><div className="kv">{som(prevMonth?.rev ?? 0)}</div><div className="small muted">{prevMonth?.qty ?? 0} dona</div></div>
      </div>

      <h2 style={{ marginTop: 26 }}>Kunlik sotuv (oxirgi 30 kun)</h2>
      <div className="card"><Bars data={days} /></div>

      <h2 style={{ marginTop: 26 }}>Oylik sotuv</h2>
      <div className="card" style={{ padding: 0 }}>
        <table className="tbl">
          <thead><tr><th>Oy</th><th>Sotildi</th><th>Tushum</th><th>Sotuvchi foydasi</th></tr></thead>
          <tbody>
            {[...monthRows].reverse().map((m) => (
              <tr key={m.key}><td>{m.label}</td><td>{m.qty} dona</td><td>{som(m.rev)}</td><td>{som(m.profit)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 style={{ marginTop: 26 }}>Eng ko&apos;p sotilgan kitoblar ({months} oy)</h2>
      <div className="card" style={{ padding: 0 }}>
        {topList.length === 0 ? <div style={{ padding: 16 }} className="muted">Bu davrda sotuv topilmadi.</div> : (
          <table className="tbl">
            <thead><tr><th>#</th><th>Kitob</th><th>Sotildi</th><th>Tushum</th></tr></thead>
            <tbody>
              {topList.map((t, i) => (
                <tr key={t.title + i}><td>{i + 1}</td><td>{t.title}</td><td>{t.qty} dona</td><td>{som(t.rev)}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <h2 style={{ marginTop: 26 }}>Qoldiqlar</h2>
      <div className="kpis">
        <div className="card"><div className="small muted">Mahsulot turlari</div><div className="kv">{stock.length}</div></div>
        <div className="card"><div className="small muted">Jami qoldiq</div><div className="kv">{units} dona</div></div>
        <div className="card"><div className="small muted">Tugagan</div><div className="kv" style={{ color: "var(--err)" }}>{zero}</div></div>
        <div className="card"><div className="small muted">Kam qolgan (1–2)</div><div className="kv" style={{ color: "var(--warn)" }}>{low}</div></div>
      </div>
      <div className="card" style={{ padding: 0, marginTop: 14 }}>
        {stock.length === 0 ? <div style={{ padding: 16 }} className="muted">Mahsulotlar topilmadi.</div> : (
          <table className="tbl">
            <thead><tr><th>Kitob</th><th>Uzum omborida</th><th>O&apos;zimizda (FBS)</th><th>Jami</th></tr></thead>
            <tbody>
              {stockShown.map((r, i) => (
                <tr key={`${r.productId}-${r.sku}-${i}`}>
                  <td>{r.title}{r.sku ? <span className="muted small"> · {r.sku}</span> : null}</td>
                  <td>{r.fbo}</td>
                  <td>{r.fbs}</td>
                  <td><span className={`badge${r.total === 0 ? " err" : r.total <= 2 ? " warn" : " ok"}`}>{r.total}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {stock.length > 40 ? (
        <div className="small" style={{ marginTop: 8 }}>
          {allStock ? <Link href={`/analitika?oy=${months}${picked ? `&dokon=${picked.id}` : ""}`}>Faqat kam qolganlarni ko&apos;rsatish</Link> : <Link href={`/analitika?oy=${months}${picked ? `&dokon=${picked.id}` : ""}&qoldiq=hammasi`}>Hammasini ko&apos;rsatish ({stock.length})</Link>}
        </div>
      ) : null}
    </Shell>
  );
}
