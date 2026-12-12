import Shell from "@/components/Shell";

export default function Loading() {
  return (
    <Shell active="offline">
      <h1>🏪 Offline do&apos;kon</h1>
      <p className="sub">Billz&apos;dan ma&apos;lumot yuklanmoqda…</p>
      <div className="kpis">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="card skeleton" style={{ height: 86 }} />
        ))}
      </div>
      <div className="card skeleton" style={{ height: 200, marginTop: 26 }} />
    </Shell>
  );
}
