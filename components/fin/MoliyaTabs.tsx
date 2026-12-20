import Link from "next/link";
import { IcoText } from "@/components/Ico";

// Soddalashtirilgan menyu. Qolgan sahifalar (yozuvlar, hisoblar, byudjet, doimiy to'lovlar, hisobot, sozlash, qo'llanma)
// o'chirilmagan, faqat menyudan yashirilgan.
const TABS = [
  { key: "umumiy", href: "/moliya", label: "🏠 Asosiy" },
  { key: "jamgarmalar", href: "/moliya/jamgarmalar", label: "🏦 Jamg'armalar" },
  { key: "qarzlar", href: "/moliya/qarzlar", label: "🤝 Qarzlar" },
];

export default function MoliyaTabs({ active, ok, xato }: { active: string; ok?: string; xato?: string }) {
  return (
    <>
      <nav className="ftabs" aria-label="Moliya bo'limlari">
        {TABS.map((t) => (
          <Link key={t.key} href={t.href} className={t.key === active ? "on" : ""}>
            <IcoText text={t.label} />
          </Link>
        ))}
      </nav>
      {ok ? <div className="flash ok">✅ {ok}</div> : null}
      {xato ? <div className="flash err">⚠️ {xato}</div> : null}
    </>
  );
}
