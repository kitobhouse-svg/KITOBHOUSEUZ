import Link from "next/link";
import { getSections, hasDb, type Section } from "@/lib/db";
import { logout } from "@/app/login/actions";
import MobileNav from "@/components/MobileNav";
import { sectionHref, sectionKey } from "@/lib/kinds";

export default async function Shell({ active, children }: { active?: string; children: React.ReactNode }) {
  let sections: Section[] = [];
  let dbError: string | null = null;
  if (hasDb()) {
    try {
      sections = await getSections();
    } catch (e) {
      dbError = (e as Error).message;
    }
  } else {
    dbError = "Ma'lumotlar bazasi hali ulanmagan.";
  }
  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" width={18} height={34} className="logo" />
          <div>
            Ilhom Sharif
            <small>Boshqaruv platformasi</small>
          </div>
        </div>
        <nav className="nav">
          <Link href="/" className={active === "home" ? "active" : ""}>🏠 Bosh sahifa</Link>
          <Link href="/analitika" className={active === "analitika" ? "active" : ""}>📊 Analitika</Link>
          <Link href="/offline" className={active === "offline" ? "active" : ""}>🏪 Do&apos;konlar</Link>
          <Link href="/moliya" className={active === "moliya" ? "active" : ""}>💰 Shaxsiy moliya</Link>
          <Link href="/kitoblar" className={active === "kitoblar" ? "active" : ""}>📖 Kitoblar haqida</Link>
          <div className="sep" />
          {sections.map((s) => (
            <Link key={s.id} href={sectionHref(s)} className={active === sectionKey(s) ? "active" : ""}>
              <span>{s.icon}</span> {s.title}
            </Link>
          ))}
          <div className="sep" />
          <Link href="/sozlamalar" className={active === "settings" ? "active" : ""}>⚙️ Sozlamalar</Link>
          <form action={logout}>
            <button className="ghost" style={{ border: 0, padding: "8px 10px", fontWeight: 400 }}>↩︎ Chiqish</button>
          </form>
        </nav>
      </aside>
      <MobileNav active={active} sections={sections.map((s) => ({ id: s.id, slug: s.slug, title: s.title, icon: s.icon, href: sectionHref(s), key: sectionKey(s) }))} />
      <main className="main">
        {dbError ? <div className="notice small" style={{ marginBottom: 18 }}>⚠️ {dbError}</div> : null}
        {children}
      </main>
    </div>
  );
}
