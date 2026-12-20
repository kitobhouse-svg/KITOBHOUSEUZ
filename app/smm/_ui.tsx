import Link from "next/link";
import Ico, { IcoText } from "@/components/Ico";

export const SMM_TABS = [
  { key: "umumiy", path: "/smm", label: "🏠 Umumiy" },
  { key: "start", path: "/smm/start", label: "✅ Start" },
  { key: "vazifalar", path: "/smm/vazifalar", label: "📋 Vazifalar" },
  { key: "haftalik", path: "/smm/haftalik", label: "🗓 Haftalik" },
  { key: "kontent", path: "/smm/kontent", label: "🎬 Kontent" },
  { key: "etirozlar", path: "/smm/etirozlar", label: "💬 E'tirozlar" },
  { key: "postlar", path: "/smm/postlar", label: "📸 Instagram postlar" },
] as const;
export type SmmTab = (typeof SMM_TABS)[number]["key"];

export type SmmSearch = { ok?: string; xato?: string; tahrir?: string; f?: string; holat?: string; soha?: string };

const OK: Record<string, string> = {
  loyiha: "Loyiha saqlandi ✅",
  korsatkich: "Ko'rsatkichlar saqlandi ✅",
  qoshildi: "Qo'shildi ✅",
  saqlandi: "Saqlandi ✅",
  ochirildi: "O'chirildi",
};
const XATO: Record<string, string> = {
  sana: "Sanalarni tekshiring: tugash sanasi boshlanishdan oldin bo'lmasin.",
  matn: "Matnni yozing.",
  nomi: "Vazifa nomini yozing.",
  format: "Formatni tanlang.",
  hafta: "Hafta topilmadi.",
};

export function SmmHeader({ active, sub, sp }: { active: SmmTab; sub?: React.ReactNode; sp?: SmmSearch }) {
  return (
    <>
      <h1 className="ptitle"><Ico e="📱" size={44} /> SMM</h1>
      <p className="sub">{sub ?? "KitobHouse SMM rejasi: Instagram va Telegram"}</p>
      <nav className="ftabs" aria-label="SMM bo'limlari">
        {SMM_TABS.map((t) => (
          <Link key={t.key} href={t.path} className={t.key === active ? "on" : ""}>
            <IcoText text={t.label} />
          </Link>
        ))}
      </nav>
      {sp?.ok && OK[sp.ok] ? <div className="flash ok">{OK[sp.ok]}</div> : null}
      {sp?.xato ? <div className="flash err">{XATO[sp.xato] ?? "Saqlab bo'lmadi, qayta urinib ko'ring."}</div> : null}
    </>
  );
}

export function Bar({ value, color }: { value: number; color?: string }) {
  return (
    <div className="htrack">
      <div className="hfill" style={{ width: `${Math.max(0, Math.min(100, value * 100))}%`, background: color }} />
    </div>
  );
}

/** Nomi va soni bilan gorizontal ustunlar ro'yxati. */
export function CountBars({ rows, empty }: { rows: [string, number][]; empty: string }) {
  if (!rows.length) return <div className="muted small">{empty}</div>;
  const max = Math.max(...rows.map((r) => r[1]), 1);
  return (
    <div className="hlist">
      {rows.map(([label, v]) => (
        <div key={label} className="hrow">
          <div className="spread small">
            <span>{label}</span>
            <b>{v}</b>
          </div>
          <Bar value={v / max} />
        </div>
      ))}
    </div>
  );
}

export function countBy<T>(list: T[], key: (x: T) => string, order?: string[]): [string, number][] {
  const m = new Map<string, number>();
  for (const x of list) m.set(key(x), (m.get(key(x)) ?? 0) + 1);
  const rows = [...m.entries()];
  if (order) rows.sort((a, b) => b[1] - a[1] || order.indexOf(a[0]) - order.indexOf(b[0]));
  else rows.sort((a, b) => b[1] - a[1]);
  return rows;
}
