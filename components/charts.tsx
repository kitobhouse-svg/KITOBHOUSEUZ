// Grafiklar ("Value Analytics" uslubida): tashqi kutubxonasiz, oddiy SVG va CSS.
// Server va client komponentlarda ishlaydi. Ranglar namunadagidek: binafsha, havorang, to'q sariq, qizil.

export const C = {
  violet: "#8b2cf5", cyan: "#1fb6ef", orange: "#f7931e", red: "#e8344e", indigo: "#5b4cf0", pink: "#e94a9b",
  green: "#22c55e",
  // eski nomlar (sahifalarda ishlatilgan)
  blue: "#5b4cf0", teal: "#1fb6ef", amber: "#f7931e", sky: "#1fb6ef",
};
/** Donut va ro'yxatlar uchun tartib: namunadagidek qizil → to'q sariq → binafsha → indigo → havorang. */
export const PALETTE = ["#e8344e", "#f7931e", "#8b2cf5", "#5b4cf0", "#1fb6ef", "#e94a9b", "#a855f7", "#f9b44a"];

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

/** Silliq egri chiziqli grafik, ostida yumshoq gradient. Tanlangan nuqtada qiymat pufakchasi. */
export function AreaChart({ series, labels, height = 210, unit = "so'm", highlight }: { series: Series[]; labels: string[]; height?: number; unit?: string; highlight?: number }) {
  const n = labels.length;
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const H = 200;
  const x = (i: number) => (n <= 1 ? W / 2 : (i / (n - 1)) * W);
  const y = (v: number) => H - (v / max) * (H - 14) - 2;
  const step = Math.max(1, Math.ceil(n / 8));
  const ids = series.map((s, k) => hid("g", `${k}${s.color}${s.values.join(",")}`));
  const s0 = series[0];
  let hi = highlight ?? -1;
  if (s0 && (hi < 0 || hi >= n)) hi = s0.values.reduce((bi, v, i, a) => (v > a[bi] ? i : bi), 0);
  const hv = s0 && hi >= 0 ? s0.values[hi] ?? 0 : 0;
  const pctX = (i: number) => (n <= 1 ? 50 : (i / (n - 1)) * 100);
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
          <span>{short((max * 3) / 4)}</span>
          <span>{short(max / 2)}</span>
          <span>{short(max / 4)}</span>
          <span>0</span>
        </div>
        <div style={{ position: "relative", height: "100%" }}>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="plot" role="img" aria-label={series.map((s) => s.name).join(", ")}>
            <defs>
              {series.map((s, k) => (
                <linearGradient key={k} id={ids[k]} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={s.color} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={s.color} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            {[0.25, 0.5, 0.75].map((f) => (
              <line key={f} x1={0} x2={W} y1={H * f} y2={H * f} className="gridline" vectorEffect="non-scaling-stroke" />
            ))}
            {hi >= 0 && n > 1 && hv > 0 ? <line x1={x(hi)} x2={x(hi)} y1={y(hv)} y2={H} className="hiline" vectorEffect="non-scaling-stroke" /> : null}
            {series.map((s, k) => {
              const pts = s.values.map((v, i) => [x(i), y(v)] as [number, number]);
              const line = smooth(pts);
              return (
                <g key={s.name}>
                  <path d={`${line} L${x(n - 1)},${H} L${x(0)},${H} Z`} fill={`url(#${ids[k]})`} />
                  <path d={line} fill="none" stroke={s.color} strokeWidth={2.4} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
                </g>
              );
            })}
            {labels.map((l, i) => (
              <rect key={i} x={x(i) - W / Math.max(1, n) / 2} y={0} width={W / Math.max(1, n)} height={H} fill="transparent">
                <title>{`${l}: ${series.map((s) => `${s.name} ${short(s.values[i] ?? 0)} ${unit}`).join(", ")}`}</title>
              </rect>
            ))}
          </svg>
          {s0 && hi >= 0 && hv > 0 ? (
            <>
              <span className="cdot" style={{ left: `${pctX(hi)}%`, top: `${(y(hv) / H) * 100}%`, borderColor: s0.color }} />
              <span className="tip" style={{ left: `${Math.min(92, Math.max(8, pctX(hi)))}%`, top: `${(y(hv) / H) * 100}%` }}>
                {short(hv)}
                <small>{labels[hi]}</small>
              </span>
            </>
          ) : null}
        </div>
      </div>
      <div className="xax">
        {labels.map((l, i) => (
          <span key={i} style={{ left: `${pctX(i)}%` }} className={(i % step === 0 && n - 1 - i >= step / 2) || i === n - 1 ? "" : "hid"}>{l}</span>
        ))}
      </div>
    </div>
  );
}

export type Part = { label: string; value: number; color?: string };

/** Halqa diagramma: ranglar bir-biriga silliq o'tadi (namunadagidek), yonida "qiymat / foiz" ro'yxati. */
export function Donut({ parts, center, sub = "Jami", unit = "so'm", size = 150, max = 6, count }: { parts: Part[]; center?: string; sub?: string; unit?: string; size?: number; max?: number; count?: boolean }) {
  const sorted = [...parts].filter((p) => p.value > 0).sort((a, b) => b.value - a.value);
  const shown = sorted.slice(0, max).map((p, i) => ({ ...p, color: p.color ?? PALETTE[i % PALETTE.length] }));
  const rest = sorted.slice(max).reduce((s, p) => s + p.value, 0);
  if (rest > 0) shown.push({ label: "Boshqalar", value: rest, color: "#9b9bb8" });
  const total = shown.reduce((s, p) => s + p.value, 0);
  let acc = 0;
  const stops: string[] = [];
  for (const p of shown) {
    const pct = (p.value / total) * 100;
    stops.push(`${p.color} ${(acc + pct / 2).toFixed(2)}%`);
    acc += pct;
  }
  const bg =
    total <= 0
      ? "var(--track)"
      : shown.length === 1
        ? shown[0].color
        : `conic-gradient(from 0deg, ${shown[shown.length - 1].color} 0%, ${stops.join(", ")}, ${shown[shown.length - 1].color} 100%)`;
  const thick = Math.max(10, Math.round(size * 0.09));
  const mask = `radial-gradient(farthest-side, transparent calc(100% - ${thick + 1}px), #000 calc(100% - ${thick}px))`;
  const fmtV = (v: number) => (count ? String(Math.round(v)) : short(v));
  return (
    <div className="donut">
      <div className="donut-ring" style={{ width: size, height: size }} title={shown.map((p) => `${p.label}: ${fmtV(p.value)}${count ? "" : ` ${unit}`}`).join("\n")}>
        <div style={{ position: "absolute", inset: 0, borderRadius: "50%", background: bg, WebkitMaskImage: mask, maskImage: mask }} />
        <div className="donut-c">
          <b>{center ?? fmtV(total)}</b>
          {sub ? <span>{sub}</span> : null}
        </div>
      </div>
      <div className="donut-leg">
        {total === 0 ? <div className="small muted">Hozircha ma&apos;lumot yo&apos;q.</div> : null}
        {shown.map((p) => (
          <div key={p.label} className="dl">
            <i style={{ background: p.color }} />
            <span className="dl-n">{p.label}</span>
            <span className="dl-v">{fmtV(p.value)} <span>/</span> {String(total ? Math.round((p.value / total) * 100) : 0).padStart(2, "0")}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Foiz halqasi: 0..1. */
export function Ring({ value, color = C.violet, size = 64, label, thick = 4.5 }: { value: number; color?: string; size?: number; label?: string; thick?: number }) {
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

/** Kichik egri chiziq (KPI kartalar uchun), ostida rangli gradient. */
export function Spark({ values, color = C.orange, height = 44 }: { values: number[]; color?: string; height?: number }) {
  if (values.length < 2) return null;
  const hiV = Math.max(...values);
  const loV = Math.min(...values);
  const pad = (hiV - loV) * 0.15 || 1;
  const max = hiV + pad;
  const min = Math.max(0, loV - pad * 2);
  const H = 40;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, H - ((v - min) / (max - min || 1)) * (H - 4) - 2] as [number, number]);
  const line = smooth(pts);
  const id = hid("s", color + values.join(","));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" width="100%" height={height} className="spark" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.45} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={`${line} L${W},${H} L0,${H} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

const VIOLET_BAR = "linear-gradient(180deg, #b25cff 0%, #8b2cf5 55%, #6d1fd6 100%)";

/** Ustunli grafik: kulrang yo'lak ichida yumaloq, gradientli ustunlar. */
export function BarChart({ labels, series, height = 180, unit = "so'm", highlight }: { labels: string[]; series: Series[]; height?: number; unit?: string; highlight?: number }) {
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const step = Math.max(1, Math.ceil(labels.length / 12));
  const fill = (c: string) => (c.toLowerCase() === C.violet ? VIOLET_BAR : `linear-gradient(180deg, ${c} 0%, ${c}cc 100%)`);
  const last = series[series.length - 1];
  const hv = highlight !== undefined && highlight >= 0 && last ? last.values[highlight] ?? 0 : 0;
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
                <div key={s.name} className="b2t">
                  <div className="b2f" style={{ height: `${((s.values[i] ?? 0) / max) * 100}%`, background: fill(s.color) }} />
                </div>
              ))}
              {i === highlight && hv > 0 ? (
                <span className="tip" style={{ left: "50%", top: `${100 - (hv / max) * 100}%` }}>
                  {short(hv)}
                  {unit !== "so'm" ? <small>{unit}</small> : null}
                </span>
              ) : null}
            </div>
            <div className={`b2l${i % step === 0 || i === highlight ? "" : " hid"}`}>{l}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Foiz o'zgarish: ↑ +12% yoki ↓ −5%. goodUp=false bo'lsa ranglar teskari. */
export function Trend({ now, prev, goodUp = true, suffix }: { now: number; prev: number; goodUp?: boolean; suffix?: string }) {
  if (!prev) return null;
  const ch = ((now - prev) / Math.abs(prev)) * 100;
  if (!Number.isFinite(ch)) return null;
  const up = ch >= 0;
  const good = up === goodUp;
  return (
    <span className={`trend ${good ? "up" : "down"}`}>
      {up ? "↑" : "↓"} {up ? "+" : "−"}{Math.abs(Math.round(ch))}%{suffix ? <span className="trend-s"> {suffix}</span> : null}
    </span>
  );
}

/** "Real-time Data" kabi qator: nomi, katta qiymat, o'ngda "max N", ostida binafsha chiziq. */
export function MaxRow({ label, value, max, fmt = short }: { label: string; value: number; max: number; fmt?: (v: number) => string }) {
  const w = max > 0 ? Math.max(2, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="mrow2">
      <div className="mrow2-h">
        <span className="small">{label}</span>
        <b>{fmt(value)}</b>
        <span className="small muted" style={{ marginLeft: "auto" }}>max {fmt(max)}</span>
      </div>
      <div className="mrow2-t"><div style={{ width: `${w}%` }} /></div>
    </div>
  );
}
