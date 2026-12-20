import Shell from "@/components/Shell";
import Ico from "@/components/Ico";

export default function Loading() {
  return (
    <Shell active="offline">
      <h1 className="ptitle"><Ico e="🏪" size={44} /> Do&apos;konlar</h1>
      <p className="sub">Yuklanmoqda…</p>
      <div className="kpis">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="card skeleton" style={{ height: 86 }} />
        ))}
      </div>
      <div className="card skeleton" style={{ height: 200, marginTop: 26 }} />
    </Shell>
  );
}
