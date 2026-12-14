"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { logout } from "@/app/login/actions";

type Sec = { id: number | string; slug: string; title: string; icon: string; href: string; key: string };

/** Telefon uchun: tepada nom, pastda katta tugmali menyu va «Ko'proq» ro'yxati. */
type StaffNav = { name: string; home: string; canExp: boolean };

export default function MobileNav({ active, sections, staff }: { active?: string; sections: Sec[]; staff?: StaffNav }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Sahifa o'zgarganda ro'yxatni yopish; «＋» bosilganda summa maydoniga o'tish
  useEffect(() => {
    setOpen(false);
    if (pathname === "/moliya" && window.location.hash === "#yangi") {
      const el = document.querySelector<HTMLInputElement>('#yangi input[name="amount"]');
      el?.scrollIntoView({ block: "center" });
      el?.focus();
    }
  }, [pathname]);

  const tab = (key: string, href: string, icon: string, label: string) => (
    <Link href={href} className={`mtab${active === key ? " on" : ""}`} aria-current={active === key ? "page" : undefined}>
      <span className="mi">{icon}</span>
      <span className="ml">{label}</span>
    </Link>
  );

  const moreActive = active && !["home", "offline", "moliya"].includes(active);

  // Xodim: faqat Do'konlar, bugungi xarajat va chiqish
  if (staff) {
    return (
      <>
        <header className="mtop">
          <Link href={staff.home} className="mbrand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" width={13} height={25} className="logo" />
            Kitob House{staff.name ? ` · ${staff.name}` : ""}
          </Link>
        </header>
        <nav className="mbar mbar3" aria-label="Asosiy menyu">
          {tab("offline", staff.home, "🏪", "Do'konlar")}
          {staff.canExp ? (
            <Link href="/offline/xarajatlar?davr=bugun" className="mtab madd" aria-label="Xarajat yozish">
              <span className="mplus">＋</span>
            </Link>
          ) : null}
          <form action={logout} style={{ display: "contents" }}>
            <button type="submit" className="mtab">
              <span className="mi">↩︎</span>
              <span className="ml">Chiqish</span>
            </button>
          </form>
        </nav>
      </>
    );
  }

  return (
    <>
      <header className="mtop">
        <Link href="/" className="mbrand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" width={13} height={25} className="logo" />
          Ilhom Sharif
        </Link>
      </header>

      {open ? <div className="msheet-bg" onClick={() => setOpen(false)} /> : null}
      <div className={`msheet${open ? " open" : ""}`} role="dialog" aria-label="Barcha bo'limlar" aria-hidden={!open}>
        <div className="mgrab" />
        <nav className="mlist">
          <Link href="/analitika" className={active === "analitika" ? "on" : ""}>📊 Analitika</Link>
          <Link href="/kitoblar" className={active === "kitoblar" ? "on" : ""}>📖 Kitoblar haqida</Link>
          {sections.map((s) => (
            <Link key={s.id} href={s.href} className={active === s.key ? "on" : ""}>
              {s.icon} {s.title}
            </Link>
          ))}
          <Link href="/sozlamalar" className={active === "settings" ? "on" : ""}>⚙️ Sozlamalar</Link>
          <form action={logout}>
            <button className="mlogout">↩︎ Chiqish</button>
          </form>
        </nav>
      </div>

      <nav className="mbar" aria-label="Asosiy menyu">
        {tab("home", "/", "🏠", "Bosh")}
        {tab("offline", "/offline", "🏪", "Do'konlar")}
        <Link href="/moliya#yangi" className="mtab madd" aria-label="Xarajat qo'shish">
          <span className="mplus">＋</span>
        </Link>
        {tab("moliya", "/moliya", "💰", "Moliya")}
        <button type="button" className={`mtab${moreActive || open ? " on" : ""}`} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          <span className="mi">☰</span>
          <span className="ml">Ko&apos;proq</span>
        </button>
      </nav>
    </>
  );
}
