import { money } from "@/lib/finance";

export default function Progress({
  label,
  value,
  max,
  currency = "UZS",
  good = false,
  sub,
}: {
  label: React.ReactNode;
  value: number;
  max: number;
  currency?: "UZS" | "USD";
  good?: boolean;
  sub?: React.ReactNode;
}) {
  const pct = max > 0 ? value / max : value > 0 ? 1 : 0;
  const color = good ? (pct >= 1 ? "var(--ok)" : "var(--accent)") : pct >= 1 ? "var(--err)" : pct >= 0.8 ? "var(--warn)" : "var(--ok)";
  return (
    <div className="hrow" style={{ marginTop: 10 }}>
      <div className="spread small">
        <span>{label}</span>
        <span>
          <b>{money(value, currency)}</b> <span className="muted">/ {money(max, currency)} · {Math.round(pct * 100)}%</span>
        </span>
      </div>
      <div className="htrack"><div className="hfill" style={{ width: `${Math.min(100, pct * 100)}%`, background: color }} /></div>
      {sub ? <div className="small muted" style={{ marginTop: 3 }}>{sub}</div> : null}
    </div>
  );
}
