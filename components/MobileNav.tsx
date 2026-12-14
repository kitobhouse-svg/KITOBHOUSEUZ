"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { logout } from "@/app/login/actions";
import { groupOf, navTree, type NavSec } from "@/lib/directions";

/** Telefon uchun: tepada nom, pastda katta tugmali menyu va «Ko'proq» ro'yxati. */
type StaffNav = { name: string; home: string; canExp: boolean };

const PLAN_KEYS = ["rejalar", "shaxsiy-rejalar", "biznes-rejalar", "blog-rejalar"];

export default function MobileNav({ active, sections, staff }: { active?: string; sections: NavSec[]; staff?: StaffNav }) {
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

  const groups = navTree(sections);
  const g = groupOf(groups, active);
  const planOn = Boolean(active && PLAN_KEYS.includes(active));
  const bizOn = g === "biznes" && !planOn;
  const moreActive = Boolean(active && active !== "home" && !planOn && !bizOn);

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
          {groups.map((grp) => (
            <div key={grp.key} className="mgrp">
              {grp.title ? <div className="mgtitle">{grp.title}</div> : null}
              {grp.links.map((l) => (
                <Link key={`${l.key}-${l.href}`} href={l.href} className={`md${l.depth}${active === l.key ? " on" : ""}`}>
                  {l.icon} {l.label}
                </Link>
              ))}
            </div>
          ))}
          <form action={logout}>
            <button className="mlogout">↩︎ Chiqish</button>
          </form>
        </nav>
      </div>

      <nav className="mbar" aria-label="Asosiy menyu">
        {tab("home", "/", "🏠", "Bosh")}
        <Link href="/rejalar" className={`mtab${planOn ? " on" : ""}`} aria-current={active === "rejalar" ? "page" : undefined}>
          <span className="mi">🗓</span>
          <span className="ml">Rejalar</span>
        </Link>
        <Link href="/moliya#yangi" className="mtab madd" aria-label="Shaxsiy xarajat qo'shish">
          <span className="mplus">＋</span>
        </Link>
        <Link href="/biznes" className={`mtab${bizOn ? " on" : ""}`} aria-current={active === "biznes" ? "page" : undefined}>
          <span className="mi">💼</span>
          <span className="ml">Biznes</span>
        </Link>
        <button type="button" className={`mtab${moreActive || open ? " on" : ""}`} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          <span className="mi">☰</span>
          <span className="ml">Ko&apos;proq</span>
        </button>
      </nav>
    </>
  );
}
