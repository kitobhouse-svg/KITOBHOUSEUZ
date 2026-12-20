"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { NavGroup, NavLink } from "@/lib/directions";
import Ico from "@/components/Ico";

/** Ichma-ich ochiladigan menyu: uch katta yo'nalish yopiq turadi, bosilganda kichik bo'limlari ochiladi. */
type Item = NavLink & { kids: NavLink[] };

function itemsOf(links: NavLink[]): Item[] {
  const out: Item[] = [];
  for (const l of links) {
    if (l.depth === 2 && out.length) out[out.length - 1].kids.push(l);
    else out.push({ ...l, kids: [] });
  }
  return out;
}

const hasActive = (it: Item, active?: string) => it.key === active || it.kids.some((k) => k.key === active);

export default function NavTree({ groups, active, current, variant }: { groups: NavGroup[]; active?: string; current?: string | null; variant: "side" | "sheet" }) {
  const [openGrp, setOpenGrp] = useState<string | null>(current && current !== "top" && current !== "end" ? current : null);
  const [openSub, setOpenSub] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (current && current !== "top" && current !== "end") setOpenGrp(current);
  }, [current]);

  const on = variant === "side" ? "active" : "on";
  const cls = (depth: number, key: string) => `${variant === "side" ? "d" : "md"}${depth}${active === key ? ` ${on}` : ""}`;
  const link = (l: NavLink, depth: number) => (
    <Link key={`${l.key}-${l.href}`} href={l.href} className={cls(depth, l.key)} aria-current={active === l.key ? "page" : undefined}>
      <Ico e={l.icon} size={28} /> <span>{l.label}</span>
    </Link>
  );

  return (
    <>
      {groups.map((g) => {
        // Bosh sahifa, umumiy Rejalar va Sozlamalar doim ko'rinadi
        if (!g.title) return <div key={g.key} className="ngrp">{g.links.map((l) => link(l, 0))}</div>;
        const [hub, ...rest] = g.links;
        const head = hub && hub.depth === 0 ? hub : null;
        const items = itemsOf(head ? rest : g.links);
        const isOpen = openGrp === g.key;
        const isCur = current === g.key;
        return (
          <div key={g.key} className={`ngrp tree${isOpen ? " open" : ""}${isCur ? " cur" : ""}`}>
            <button type="button" className={`nhead${isCur && !isOpen ? ` ${on}` : ""}`} aria-expanded={isOpen} onClick={() => setOpenGrp(isOpen ? null : g.key)}>
              <Ico e={head?.icon ?? "📁"} size={30} />
              <span className="nlabel">{g.title}</span>
              <span className="chev" aria-hidden>›</span>
            </button>
            {isOpen ? (
              <div className="nkids">
                {head ? (
                  <Link href={head.href} className={cls(1, head.key)} aria-current={active === head.key ? "page" : undefined}>
                    <Ico e="🧭" size={28} /> <span>Umumiy ko&apos;rinish</span>
                  </Link>
                ) : null}
                {items.map((it) => {
                  if (!it.kids.length) return link(it, 1);
                  const subOpen = openSub[it.key] ?? hasActive(it, active);
                  return (
                    <div key={it.key} className={`nsub${subOpen ? " open" : ""}`}>
                      <div className="nsubrow">
                        {link(it, 1)}
                        <button type="button" className="nsubbtn" aria-expanded={subOpen} aria-label={`${it.label}: ichki bo'limlar`} onClick={() => setOpenSub((s) => ({ ...s, [it.key]: !subOpen }))}>
                          <span className="chev" aria-hidden>›</span>
                        </button>
                      </div>
                      {subOpen ? it.kids.map((k) => link(k, 2)) : null}
                    </div>
                  );
                })}
              </div>
            ) : null}
          </div>
        );
      })}
    </>
  );
}
