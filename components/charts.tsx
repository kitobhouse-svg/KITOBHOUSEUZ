// Grafiklar: tashqi kutubxonasiz, oddiy SVG. Server komponentlarda ham, client komponentlarda ham ishlaydi.

export const PALETTE = ["#2563eb", "#8b5cf6", "#14b8a6", "#f59e0b", "#ec4899", "#0ea5e9", "#f97316", "#6366f1", "#22c55e", "#ef4444"];
export const C = {
  blue: "#2563eb", violet: "#8b5cf6", teal: "#14b8a6", amber: "#f59e0b", pink: "#ec4899", sky: "#0ea5e9",
  orange: "#f97316", indigo: "#6366f1", green: "#16a34a", red: "#ef4444",
};

/** Qisqa son: 1 250 000 → "1,3 mln", 12 300 → "12,3 ming". */
export function short(v: number) {
  const a = Math.abs(v);
  const s = v < 0 ? "−" : "";
  const f = (x: number) => (Math.round(x * 10) / 10).toString().replace(".", ",");
  if (a >= 1e9) return `${s}${f(a / 1e9)} mlrd`;
  if (a >= 1e6) return `${s}${f(a / 1e6)} mln`;
  if (a >= 1e4) return `${s}${f(a / 1e3)} ming`;
  return `${s}${Math.round(a).toLocaleString("ru-RU").replace(/[\s,]/g, " ")}`;
}

const W = 600;

function smooth(pts: [number, number][]) {
  if (!pts.length) return "";
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const mx = (x0 + x1) / 2;
    d += ` C${mx},${y0} ${mx},${y1} ${x1},${y1}`;
  }
  return d;
}

/** Gradient id: tarkibdan hisoblanadi (server va client bir xil chiqadi). */
function hid(p: string, key: string) {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return `${p}${(h >>> 0).toString(36)}`;
}

export type Series = { name: string; color: string; values: number[] };

/** Chiziqli + to'ldirilgan grafik. labels: x o'qi yozuvlari (har biri bitta nuqta). */
export function AreaChart({ series, labels, height = 210, unit = "so'm", highlight }: { series: Series[]; labels: string[]; height?: number; unit?: string; highlight?: number }) {
  const n = labels.length;
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const H = 200;
  const x = (i: number) => (n <= 1 ? W / 2 : (i / (n - 1)) * W);
  const y = (v: number) => H - (v / max) * (H - 12) - 2;
  const step = Math.max(1, Math.ceil(n / 7));
  const ids = series.map((s, k) => hid("g", `${k}${s.color}${s.values.join(",")}`));
  return (
    <div className="chart">
      {series.length > 1 ? (
        <div className="legend">
          {series.map((s) => (
            <span key={s.name}><i style={{ background: s.color }} />{s.name}</span>
          ))}
        </div>
      ) : null}
      <div className="chart-body" style={{ height }}>
        <div className="yax">
          <span>{short(max)}</span>
          <span>{short(max / 2)}</span>
          <span>0</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="plot" role="img" aria-label={series.map((s) => s.name).join(", ")}>
          <defs>
            {series.map((s, k) => (
              <linearGradient key={k} id={ids[k]} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={0.28} />
                <stop offset="100%" stopColor={s.color} stopOpacity={0.02} />
              </linearGradient>
            ))}
          </defs>
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1={0} x2={W} y1={H * f} y2={H * f} className="gridline" vectorEffect="non-scaling-stroke" />
          ))}
          {highlight !== undefined && n > 1 ? <line x1={x(highlight)} x2={x(highlight)} y1={0} y2={H} className="hiline" vectorEffect="non-scaling-stroke" /> : null}
          {series.map((s, k) => {
            const pts = s.values.map((v, i) => [x(i), y(v)] as [number, number]);
            const line = smooth(pts);
            return (
              <g key={s.name}>
                <path d={`${line} L${x(n - 1)},${H} L${x(0)},${H} Z`} fill={`url(#${ids[k]})`} />
                <path d={line} fill="none" stroke={s.color} strokeWidth={2.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
              </g>
            );
          })}
          {labels.map((l, i) => (
            <rect key={i} x={x(i) - W / Math.max(1, n) / 2} y={0} width={W / Math.max(1, n)} height={H} fill="transparent">
              <title>{`${l}: ${series.map((s) => `${s.name} ${short(s.values[i] ?? 0)} ${unit}`).join(", ")}`}</title>
            </rect>
          ))}
        </svg>
      </div>
      <div className="xax">
        {labels.map((l, i) => (
          <span key={i} style={{ left: `${n <= 1 ? 50 : (i / (n - 1)) * 100}%` }} className={i % step === 0 || i === n - 1 ? "" : "hid"}>{l}</span>
        ))}
      </div>
    </div>
  );
}

export type Part = { label: string; value: number; color?: string };

/** Halqa diagramma (donut) va izoh ro'yxati. */
export function Donut({ parts, center, sub, unit = "so'm", size = 150, max = 6 }: { parts: Part[]; center?: string; sub?: string; unit?: string; size?: number; max?: number }) {
  const sorted = [...parts].filter((p) => p.value > 0).sort((a, b) => b.value - a.value);
  const shown = sorted.slice(0, max);
  const rest = sorted.slice(max).reduce((s, p) => s + p.value, 0);
  if (rest > 0) shown.push({ label: "Boshqalar", value: rest, color: "#cbd5e1" });
  const total = shown.reduce((s, p) => s + p.value, 0);
  let acc = 0;
  const R = 15.915;
  return (
    <div className="donut">
      <div className="donut-ring" style={{ width: size, height: size }}>
        <svg viewBox="0 0 42 42" width={size} height={size}>
          <circle cx={21} cy={21} r={R} fill="none" style={{ stroke: "var(--track)" }} strokeWidth={5.5} />
          {total > 0
            ? shown.map((p, i) => {
                const pct = (p.value / total) * 100;
                const el = (
                  <circle key={p.label} cx={21} cy={21} r={R} fill="none" stroke={p.color ?? PALETTE[i % PALETTE.length]} strokeWidth={5.5}
                    strokeDasharray={`${Math.max(0, pct - 0.6)} ${100 - Math.max(0, pct - 0.6)}`} strokeDashoffset={25 - acc} strokeLinecap="butt">
                    <title>{`${p.label}: ${short(p.value)} ${unit} (${Math.round(pct)}%)`}</title>
                  </circle>
                );
                acc += pct;
                return el;
              })
            : null}
        </svg>
        <div className="donut-c">
          <b>{center ?? short(total)}</b>
          {sub ? <span>{sub}</span> : null}
        </div>
      </div>
      <div className="donut-leg">
        {total === 0 ? <div className="small muted">Hozircha ma&apos;lumot yo&apos;q.</div> : null}
        {shown.map((p, i) => (
          <div key={p.label} className="dl">
            <i style={{ background: p.color ?? PALETTE[i % PALETTE.length] }} />
            <span className="dl-n">{p.label}</span>
            <span className="dl-v">{short(p.value)}</span>
            <span className="dl-p">{total ? Math.round((p.value / total) * 100) : 0}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Foiz halqasi: 0..1. */
export function Ring({ value, color = C.blue, size = 64, label, thick = 5 }: { value: number; color?: string; size?: number; label?: string; thick?: number }) {
  const v = Math.max(0, Math.min(1, value || 0));
  const R = 15.915;
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg viewBox="0 0 42 42" width={size} height={size}>
        <circle cx={21} cy={21} r={R} fill="none" style={{ stroke: "var(--track)" }} strokeWidth={thick} />
        <circle cx={21} cy={21} r={R} fill="none" stroke={color} strokeWidth={thick} strokeLinecap="round"
          strokeDasharray={`${v * 100} ${100 - v * 100}`} strokeDashoffset={25} />
      </svg>
      <span style={{ fontSize: Math.max(11, size * 0.22) }}>{label ?? `${Math.round(v * 100)}%`}</span>
    </div>
  );
}

/** Kichik egri chiziq (KPI kartalar uchun). */
export function Spark({ values, color = C.blue, height = 36 }: { values: number[]; color?: string; height?: number }) {
  if (values.length < 2) return null;
  const max = Math.max(1, ...values);
  const min = Math.min(0, ...values);
  const H = 40;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, H - ((v - min) / (max - min || 1)) * (H - 4) - 2] as [number, number]);
  const line = smooth(pts);
  const id = hid("s", color + values.join(","));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" width="100%" height={height} className="spark" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.3} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={`${line} L${W},${H} L0,${H} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Ustunli grafik (bir yoki ikki qator). */
export function BarChart({ labels, series, height = 180, unit = "so'm", highlight }: { labels: string[]; series: Series[]; height?: number; unit?: string; highlight?: number }) {
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const step = Math.max(1, Math.ceil(labels.length / 10));
  return (
    <div className="chart">
      {series.length > 1 ? (
        <div className="legend">
          {series.map((s) => <span key={s.name}><i style={{ background: s.color }} />{s.name}</span>)}
        </div>
      ) : null}
      <div className="bars2" style={{ height }}>
        {labels.map((l, i) => (
          <div key={i} className={`b2${i === highlight ? " now" : ""}`} title={`${l}: ${series.map((s) => `${s.name} ${short(s.values[i] ?? 0)} ${unit}`).join(", ")}`}>
            <div className="b2p">
              {series.map((s) => (
                <div key={s.name} className="b2f" style={{ height: `${((s.values[i] ?? 0) / max) * 100}%`, background: `linear-gradient(180deg, ${s.color}, ${s.color}b3)` }} />
              ))}
            </div>
            <div className={`b2l${i % step === 0 || i === highlight ? "" : " hid"}`}>{l}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Foiz o'zgarish belgisi: ▲ 12% (yashil) yoki ▼ 5% (qizil). goodUp=false bo'lsa ranglar teskari. */
export function Trend({ now, prev, goodUp = true, suffix }: { now: number; prev: number; goodUp?: boolean; suffix?: string }) {
  if (!prev) return null;
  const ch = ((now - prev) / Math.abs(prev)) * 100;
  if (!Number.isFinite(ch)) return null;
  const up = ch >= 0;
  const good = up === goodUp;
  return (
    <span className={`trend ${good ? "up" : "down"}`}>
      {up ? "▲" : "▼"} {Math.abs(Math.round(ch))}%{suffix ? <span className="trend-s"> {suffix}</span> : null}
    </span>
  );
}
