// VAQTINCHA: faqat sinov tarmog'ida dizaynni ko'rish uchun (asosiy saytga chiqmaydi). Soxta raqamlar.
import Ico from "@/components/Ico";
import ThemeToggle from "@/components/ThemeToggle";
import { AreaChart, BarChart, C, Donut, MaxRow, Ring, Spark, Trend } from "@/components/charts";
import { WeekCalendar } from "@/components/Calendar";

const NAV: [string, string, boolean?][] = [["🏠", "Bosh sahifa", true], ["🗓", "Rejalar"], ["👤", "Shaxsiy hayot"], ["💰", "Moliya"], ["💼", "Biznes"], ["🏪", "Kitob House"], ["🛒", "Uzum"], ["🎥", "Blog"], ["⚙️", "Sozlamalar"]];

export default function Namuna() {
  const days = Array.from({ length: 30 }, (_, i) => `${i + 1}`);
  const a = days.map((_, i) => 400 + Math.round(300 * Math.sin(i / 3) + 120 * Math.cos(i / 1.7) + i * 8));
  const b = days.map((_, i) => 350 + Math.round(250 * Math.cos(i / 2.6) + i * 10));
  return (
    <div className="shell">
      <aside className="side">
        <div className="brand"><span className="brand-name">Ilhom Sharif</span><span className="brand-sub">Boshqaruv platformasi</span></div>
        <nav className="nav">
          {NAV.map(([e, l, on]) => (
            <a key={l} href="#" className={`d0${on ? " active" : ""}`}><Ico e={e} size={28} /> <span>{l}</span></a>
          ))}
          <div className="sep" />
          <a href="#" className="d0"><Ico e="↩" size={28} /> <span>Chiqish</span></a>
        </nav>
        <ThemeToggle />
      </aside>
      <main className="main">
        <h1 className="ptitle"><Ico e="💰" size={44} /> Moliya</h1>
        <p className="sub">Kirim va chiqimni yozing. Oy holati va xarajatlar pastda.</p>
        <nav className="ftabs"><a className="on" href="#">Asosiy</a><a href="#">Jamg&apos;armalar</a><a href="#">Qarzlar</a></nav>
        <div className="kpis">
          <div className="card"><div className="spread"><span>Sof tushum</span><span className="badge">Bu hafta</span></div><div className="kv">12,4 mln</div><Trend now={88} prev={100} /><Spark values={a.slice(0, 12)} color={C.orange} /></div>
          <div className="card"><div className="spread"><span>Cheklar</span><span className="badge">Bu hafta</span></div><div className="kv">523</div><Trend now={123} prev={100} /><Spark values={b.slice(0, 12)} color={C.red} /></div>
          <div className="card kin"><div className="small">Dekabr kirimi</div><div className="kv">8 450 000 so&apos;m</div><div className="small muted">1–20-sana</div><Spark values={a.slice(0, 20)} color={C.green} /></div>
          <div className="card kout"><div className="small">Dekabr chiqimi</div><div className="kv">5 120 000 so&apos;m</div><div className="small muted">farq: +3 330 000 so&apos;m</div><Spark values={b.slice(0, 20)} color={C.red} /></div>
        </div>
        <div className="chart-grid">
          <div className="card chart-card"><h2>Sof tushum va foyda</h2><AreaChart labels={days} series={[{ name: "Sof tushum", color: C.violet, values: a }, { name: "Yalpi foyda", color: C.cyan, values: b }]} /></div>
          <div className="card chart-card mt0"><h2>Nimaga ketdi</h2><Donut parts={[{ label: "Ro'zg'or", value: 710 }, { label: "Taksi", value: 316 }, { label: "Kiyim", value: 237 }, { label: "Kommunal", value: 174 }, { label: "Sog'liq", value: 142 }]} sub="Jami" /></div>
        </div>
        <div className="chart-grid">
          <div className="card chart-card"><h2>Hafta kunlari</h2><BarChart labels={days.slice(0, 14)} series={[{ name: "Chiqim", color: C.violet, values: a.slice(0, 14) }]} highlight={8} /></div>
          <div className="card chart-card mt0"><h2>Real vaqt</h2>
            <MaxRow label="Bugungi cheklar" value={545} max={685} />
            <MaxRow label="Yangi mijozlar" value={421} max={568} />
            <MaxRow label="Sotilgan kitob" value={984} max={1256} />
          </div>
        </div>
        <div className="two" style={{ marginTop: 14 }}>
          <div className="card"><h2>Kategoriyalar</h2><div className="hlist">
            {[["Badiiy", 59085], ["Biznes", 58325], ["Bolalar", 51187], ["Diniy", 49258], ["Psixologiya", 38567]].map(([l, v]) => (
              <div key={l} className="hrow"><div className="spread small"><span>{l}</span><span>{v}</span></div><div className="htrack"><div className="hfill" style={{ width: `${(Number(v) / 59085) * 100}%` }} /></div></div>
            ))}
          </div></div>
          <div className="card mt0"><h2>Rejalar</h2><div className="dirrings">
            <div className="dirring"><Ring value={0.6} color={C.indigo} size={66} label="3/5" /><span className="small muted">Bu hafta</span></div>
            <div className="dirring"><Ring value={0.3} color={C.violet} size={66} label="1/3" /><span className="small muted">Bu oy</span></div>
            <div className="dirring"><Ring value={1} color={C.green} size={66} label="2/2" /><span className="small muted">Bu yil</span></div>
          </div></div>
        </div>
        <div className="card" style={{ marginTop: 14 }}><h2>Kalendar</h2>
          <WeekCalendar start="2026-12-14" today="2026-12-20" events={[{ key: 1, date: "2026-12-15", title: "Reels montaji", sub: "Instagram · Reels", tone: "violet" }, { key: 2, date: "2026-12-16", title: "Telegram post", tone: "teal" }, { key: 3, date: "2026-12-18", title: "Aksiya e'loni", tone: "amber", done: true }, { key: 4, date: "2026-12-20", title: "Hafta xulosasi", tone: "pink" }]} />
        </div>
        <div className="card" style={{ marginTop: 14, padding: 0 }}>
          <table className="tbl"><thead><tr><th>Sana</th><th>Turi</th><th>Summa</th><th>Toifa</th></tr></thead><tbody>
            <tr><td>20.12</td><td><span className="badge ok">kirim</span></td><td><b>1 500 000</b></td><td>Oylik</td></tr>
            <tr><td>19.12</td><td><span className="badge err">chiqim</span></td><td><b>45 000</b></td><td>Taksi</td></tr>
          </tbody></table>
        </div>
        <form className="card stack" style={{ marginTop: 14 }}>
          <div className="fields"><div><label>Summa</label><input placeholder="1 500 000" /></div><div><label>Toifa</label><select><option>Ro&apos;zg&apos;or</option></select></div></div>
          <div className="row"><button type="button">Yozish</button><button type="button" className="ghost">Bekor qilish</button><nav className="seg links"><a className="on" href="#">Kunlik</a><a href="#">Haftalik</a></nav></div>
        </form>
        <div className="notice small" style={{ marginTop: 14 }}>Hali reja kiritilmagan.</div>
      </main>
    </div>
  );
}
