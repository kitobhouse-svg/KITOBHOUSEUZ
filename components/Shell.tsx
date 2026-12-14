import Link from "next/link";
import { getSections, hasDb, type Section } from "@/lib/db";
import { logout } from "@/app/login/actions";
import MobileNav from "@/components/MobileNav";
import { sectionHref, sectionKey } from "@/lib/kinds";
import { currentUser } from "@/lib/staff";
import { firstPath } from "@/lib/access";
import { groupOf, navTree, type NavSec } from "@/lib/directions";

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
          <div>
            Ilhom Sharif
            <small>Boshqaruv platformasi</small>
          </div>
        </div>
        <nav className="nav">
          {groups.map((g, gi) => (
            <div key={g.key} className={`ngrp${g.key === cur ? " cur" : ""}`}>
              {gi > 0 ? <div className="sep" /> : null}
              {g.links.map((l) => (
                <Link key={`${l.key}-${l.href}`} href={l.href} className={`d${l.depth}${active === l.key ? " active" : ""}`}>
                  <span>{l.icon}</span> {l.label}
                </Link>
              ))}
            </div>
          ))}
          <form action={logout}>
            <button className="ghost" style={{ border: 0, padding: "8px 10px", fontWeight: 400 }}>↩︎ Chiqish</button>
          </form>
        </nav>
      </aside>
      <MobileNav active={active} sections={navSecs} />
      <main className="main">
        {dbError ? <div className="notice small" style={{ marginBottom: 18 }}>⚠️ {dbError}</div> : null}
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
          <div>
            Kitob House
            <small>{name ? `Xodim: ${name}` : "Xodim"}</small>
          </div>
        </div>
        <nav className="nav">
          <Link href={home} className={active === "offline" ? "active" : ""}>🏪 Do&apos;konlar</Link>
          {canExp ? <Link href="/offline/xarajatlar?davr=bugun">💸 Bugungi xarajatlar</Link> : null}
          <div className="sep" />
          <form action={logout}>
            <button className="ghost" style={{ border: 0, padding: "8px 10px", fontWeight: 400 }}>↩︎ Chiqish</button>
          </form>
        </nav>
      </aside>
      <MobileNav active={active} sections={[]} staff={{ name, home, canExp }} />
      <main className="main">{children}</main>
    </div>
  );
}
