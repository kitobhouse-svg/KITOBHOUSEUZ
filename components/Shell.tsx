import Link from "next/link";
import { getSections, hasDb, type Section } from "@/lib/db";
import { logout } from "@/app/login/actions";
import MobileNav from "@/components/MobileNav";
import NavTree from "@/components/NavTree";
import ThemeToggle from "@/components/ThemeToggle";
import { sectionHref, sectionKey } from "@/lib/kinds";
import { currentUser } from "@/lib/staff";
import { firstPath } from "@/lib/access";
import { groupOf, navTree, type NavSec } from "@/lib/directions";
import Ico from "@/components/Ico";

export default async function Shell({ active, children }: { active?: string; children: React.ReactNode }) {
  const user = await currentUser();
  if (user?.role !== "owner") return <StaffShell active={active} name={user?.name ?? ""} sections={user?.role === "staff" ? user.sections : []}>{children}</StaffShell>;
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
  const navSecs: NavSec[] = sections.map((s) => ({ id: s.id, slug: s.slug, title: s.title, icon: s.icon, href: sectionHref(s), key: sectionKey(s), area: s.area ?? null }));
  const groups = navTree(navSecs);
  const cur = groupOf(groups, active);
  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" width={18} height={34} className="logo" />
          <span className="brand-name">Ilhom Sharif</span>
          <span className="brand-sub">Boshqaruv platformasi</span>
        </div>
        <nav className="nav">
          <NavTree groups={groups} active={active} current={cur} variant="side" />
          <div className="sep" />
          <form action={logout}>
            <button className="ghost navout" style={{ border: 0, padding: "8px 12px", fontWeight: 400, display: "flex", gap: 12, alignItems: "center", background: "transparent", color: "var(--text)" }}><Ico e="↩" size={28} /> Chiqish</button>
          </form>
        </nav>
        <ThemeToggle />
      </aside>
      <MobileNav active={active} sections={navSecs} />
      <main className="main">
        {dbError ? <div className="notice small" style={{ marginBottom: 18 }}>{dbError}</div> : null}
        {children}
      </main>
    </div>
  );
}

/** Xodim ko'radigan qobiq: faqat ruxsat berilgan bo'limlar va chiqish. */
function StaffShell({ active, name, sections, children }: { active?: string; name: string; sections: string[]; children: React.ReactNode }) {
  const home = firstPath(sections) ?? "/offline";
  const canExp = sections.includes("offline.xarajatlar");
  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" width={18} height={34} className="logo" />
          <span className="brand-name">Kitob House</span>
          <span className="brand-sub">{name ? `Xodim: ${name}` : "Xodim"}</span>
        </div>
        <nav className="nav">
          <Link href={home} className={active === "offline" ? "active" : ""}><Ico e="🏪" size={28} /> Do&apos;konlar</Link>
          {canExp ? <Link href="/offline/xarajatlar?davr=bugun"><Ico e="💸" size={28} /> Bugungi xarajatlar</Link> : null}
          <div className="sep" />
          <form action={logout}>
            <button className="ghost navout" style={{ border: 0, padding: "8px 12px", fontWeight: 400, display: "flex", gap: 12, alignItems: "center", background: "transparent", color: "var(--text)" }}><Ico e="↩" size={28} /> Chiqish</button>
          </form>
        </nav>
        <ThemeToggle />
      </aside>
      <MobileNav active={active} sections={[]} staff={{ name, home, canExp }} />
      <main className="main">{children}</main>
    </div>
  );
}
