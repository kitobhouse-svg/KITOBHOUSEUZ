// Hayotning uch yo'nalishi: Shaxsiy hayot, Biznes, Blog. Menyu va rejalar shu tuzilishdan olinadi.
// Bu faylda server modullari yo'q: menyu komponentlari (client) ham ishlatadi.

export type DirKey = "shaxsiy" | "biznes" | "blog";
export type AreaDef = { key: string; label: string; icon: string };
export type DirDef = { key: DirKey; label: string; icon: string; href: string; plansHref: string; plansKey: string; areas: AreaDef[] };

export const DIRS: DirDef[] = [
  {
    key: "shaxsiy",
    label: "Shaxsiy hayot",
    icon: "👤",
    href: "/shaxsiy",
    plansHref: "/shaxsiy/rejalar",
    plansKey: "shaxsiy-rejalar",
    areas: [
      { key: "umumiy", label: "Umumiy", icon: "⭐" },
      { key: "moliya", label: "Moliya", icon: "💰" },
      { key: "kitoblar", label: "Kitoblar", icon: "📖" },
    ],
  },
  {
    key: "biznes",
    label: "Biznes",
    icon: "💼",
    href: "/biznes",
    plansHref: "/biznes/rejalar",
    plansKey: "biznes-rejalar",
    areas: [
      { key: "umumiy", label: "Umumiy", icon: "⭐" },
      { key: "kitob_house", label: "Kitob House", icon: "🏪" },
      { key: "uzum", label: "Uzum", icon: "🛒" },
      { key: "ulgurji", label: "Ulgurji savdo", icon: "📦" },
    ],
  },
  {
    key: "blog",
    label: "Blog",
    icon: "🎥",
    href: "/blog",
    plansHref: "/blog/rejalar",
    plansKey: "blog-rejalar",
    areas: [
      { key: "umumiy", label: "Umumiy", icon: "⭐" },
      { key: "youtube", label: "YouTube", icon: "▶️" },
      { key: "instagram", label: "Instagram", icon: "📸" },
    ],
  },
];

export const dirOf = (k: string | null | undefined) => DIRS.find((d) => d.key === k) ?? null;
export const isDir = (k: unknown): k is DirKey => DIRS.some((d) => d.key === k);
export function areaOf(dir: DirKey, area: string): AreaDef {
  return dirOf(dir)?.areas.find((a) => a.key === area) ?? { key: area, label: area, icon: "•" };
}

/** Qo'shimcha bo'lim (Sozlamalar'da yaratilgan) menyuda qaysi joyga tushadi. */
export const SECTION_AREAS = [
  { key: "kitob_house", label: "Biznes › Kitob House" },
  { key: "uzum", label: "Biznes › Uzum" },
  { key: "ulgurji", label: "Biznes › Ulgurji savdo" },
  { key: "shaxsiy", label: "Shaxsiy hayot" },
  { key: "blog", label: "Blog" },
] as const;
export type SectionArea = (typeof SECTION_AREAS)[number]["key"];
export const isSectionArea = (k: unknown): k is SectionArea => SECTION_AREAS.some((a) => a.key === k);

// ───────── Menyu ─────────

export type NavSec = { id: number | string; slug: string; title: string; icon: string; href: string; key: string; area: string | null };
export type NavLink = { key: string; href: string; label: string; icon: string; depth: 0 | 1 | 2 };
export type NavGroup = { key: DirKey | "top" | "boshqa" | "end"; title?: string; links: NavLink[] };

/** Eski «Rejalar» bo'limi (items) yangi Rejalar sahifasiga almashdi. */
export const OLD_PLANS_SLUG = "rejalar";

export function navTree(sections: NavSec[]): NavGroup[] {
  const sec = (area: string, depth: 1 | 2): NavLink[] =>
    sections.filter((s) => s.area === area).map((s) => ({ key: s.key, href: s.href, label: s.title, icon: s.icon, depth }));
  const other = sections
    .filter((s) => !s.area && s.slug !== OLD_PLANS_SLUG)
    .map((s) => ({ key: s.key, href: s.href, label: s.title, icon: s.icon, depth: 1 as const }));

  const groups: NavGroup[] = [
    {
      key: "top",
      links: [
        { key: "home", href: "/", label: "Bosh sahifa", icon: "🏠", depth: 0 },
        { key: "rejalar", href: "/rejalar", label: "Rejalar (umumiy)", icon: "🗓", depth: 0 },
      ],
    },
    {
      key: "shaxsiy",
      title: "Shaxsiy hayot",
      links: [
        { key: "shaxsiy", href: "/shaxsiy", label: "Shaxsiy hayot", icon: "👤", depth: 0 },
        { key: "moliya", href: "/moliya", label: "Moliya", icon: "💰", depth: 1 },
        { key: "shaxsiy-rejalar", href: "/shaxsiy/rejalar", label: "Rejalar", icon: "🗓", depth: 1 },
        { key: "kitoblar", href: "/kitoblar", label: "Kitoblar", icon: "📖", depth: 1 },
        ...sec("shaxsiy", 1),
      ],
    },
    {
      key: "biznes",
      title: "Biznes",
      links: [
        { key: "biznes", href: "/biznes", label: "Biznes", icon: "💼", depth: 0 },
        { key: "biznes-moliya", href: "/biznes/moliya", label: "Biznes moliyasi", icon: "📊", depth: 1 },
        { key: "biznes-rejalar", href: "/biznes/rejalar", label: "Rejalar", icon: "🗓", depth: 1 },
        { key: "kitob-house", href: "/biznes/kitob-house", label: "Kitob House", icon: "🏪", depth: 1 },
        { key: "offline", href: "/offline", label: "Do'konlar", icon: "🧾", depth: 2 },
        ...sec("kitob_house", 2),
        { key: "uzum", href: "/biznes/uzum", label: "Uzum", icon: "🛒", depth: 1 },
        { key: "analitika", href: "/analitika", label: "Uzum analitika", icon: "📈", depth: 2 },
        ...sec("uzum", 2),
        { key: "ulgurji", href: "/biznes/ulgurji", label: "Ulgurji savdo", icon: "📦", depth: 1 },
        ...sec("ulgurji", 2),
      ],
    },
    {
      key: "blog",
      title: "Blog",
      links: [
        { key: "blog", href: "/blog", label: "Blog", icon: "🎥", depth: 0 },
        { key: "blog-rejalar", href: "/blog/rejalar", label: "Rejalar", icon: "🗓", depth: 1 },
        { key: "youtube", href: "/blog/youtube", label: "YouTube", icon: "▶️", depth: 1 },
        { key: "blog-instagram", href: "/blog/instagram", label: "Instagram", icon: "📸", depth: 1 },
        ...sec("blog", 1),
      ],
    },
  ];
  if (other.length) groups.push({ key: "boshqa", title: "Boshqa bo'limlar", links: other });
  groups.push({ key: "end", links: [{ key: "settings", href: "/sozlamalar", label: "Sozlamalar", icon: "⚙️", depth: 0 }] });
  return groups;
}

/** Faol sahifa qaysi yo'nalishga tegishli. */
export function groupOf(groups: NavGroup[], active?: string) {
  if (!active) return null;
  return groups.find((g) => g.links.some((l) => l.key === active))?.key ?? null;
}
