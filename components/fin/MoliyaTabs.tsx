import Link from "next/link";

const TABS = [
  { key: "umumiy", href: "/moliya", label: "🏠 Umumiy" },
  { key: "yozuvlar", href: "/moliya/yozuvlar", label: "📝 Yozuvlar" },
  { key: "hisoblar", href: "/moliya/hisoblar", label: "💳 Hisoblar" },
  { key: "byudjet", href: "/moliya/byudjet", label: "📊 Byudjet" },
  { key: "maqsadlar", href: "/moliya/maqsadlar", label: "🎯 Maqsadlar" },
  { key: "qarzlar", href: "/moliya/qarzlar", label: "🤝 Qarzlar" },
  { key: "doimiy", href: "/moliya/doimiy", label: "🔁 Doimiy to'lovlar" },
  { key: "hisobot", href: "/moliya/hisobot", label: "📈 Oylik hisobot" },
  { key: "sozlash", href: "/moliya/sozlash", label: "⚙️ Sozlash" },
  { key: "qollanma", href: "/moliya/qollanma", label: "❓ Qo'llanma" },
];

export default function MoliyaTabs({ active, ok, xato }: { active: string; ok?: string; xato?: string }) {
  return (
    <>
      <nav className="ftabs" aria-label="Moliya bo'limlari">
        {TABS.map((t) => (
          <Link key={t.key} href={t.href} className={t.key === active ? "on" : ""}>
            {t.label}
          </Link>
        ))}
      </nav>
      {ok ? <div className="flash ok">✅ {ok}</div> : null}
      {xato ? <div className="flash err">⚠️ {xato}</div> : null}
    </>
  );
}
