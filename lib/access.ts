// Xodim ruxsatlari. Edge (middleware) va Node ikkalasida ishlaydi: bu faylga Node modullarini qo'shmang.

export const STAFF_COOKIE = "kh_staff";

export type Area = { key: string; label: string; path: string; exact?: boolean };

/** Xodimga ochib berish mumkin bo'lgan joylar. Shaxsiy moliya, kitoblar, SMM va sozlamalar bu yerda yo'q: ular faqat egaga. */
export const STAFF_AREAS: Area[] = [
  { key: "offline.umumiy", label: "🏠 Umumiy (bugungi savdo, moliyaviy holat)", path: "/offline", exact: true },
  { key: "offline.savdo", label: "📈 Savdo", path: "/offline/savdo" },
  { key: "offline.kitoblar", label: "📚 Kitoblar", path: "/offline/kitoblar" },
  { key: "offline.qoldiq", label: "📦 Tovar qoldig'i", path: "/offline/qoldiq" },
  { key: "offline.xarajatlar", label: "💸 Xarajatlar va sof foyda", path: "/offline/xarajatlar" },
  { key: "offline.yetkazib", label: "🚚 Yetkazib beruvchilar", path: "/offline/yetkazib-beruvchilar" },
];

const KEYS = new Set(STAFF_AREAS.map((a) => a.key));

export function cleanSections(list: unknown[]): string[] {
  return [...new Set(list.map(String).filter((k) => KEYS.has(k)))];
}

export function areaForPath(pathname: string): Area | null {
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  for (const a of STAFF_AREAS) {
    if (a.exact ? p === a.path : p === a.path || p.startsWith(a.path + "/")) return a;
  }
  return null;
}

/** Xodim shu manzilni ocha oladimi (sahifa yoki uning server amali). */
export function canOpen(sections: string[], pathname: string) {
  const a = areaForPath(pathname);
  return Boolean(a && sections.includes(a.key));
}

/** Xodim kirgandagi birinchi sahifa. */
export function firstPath(sections: string[]): string | null {
  return STAFF_AREAS.find((a) => sections.includes(a.key))?.path ?? null;
}
