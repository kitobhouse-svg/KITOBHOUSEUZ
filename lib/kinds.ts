export const KINDS = {
  instagram: {
    label: "SMM (Instagram postlar)",
    statuses: ["g'oya", "qoralama", "tayyor", "joylandi"],
    bodyLabel: "Post matni (caption)",
  },
  notes: {
    label: "Eslatmalar / g'oyalar",
    statuses: ["yangi", "jarayonda", "bajarildi"],
    bodyLabel: "Tavsif",
  },
  sales: {
    label: "Sotuv (summa bilan)",
    statuses: ["kutilmoqda", "to'landi", "bekor qilindi"],
    bodyLabel: "Izoh",
  },
  plans: {
    label: "Rejalar (muddat bilan)",
    statuses: ["rejada", "jarayonda", "bajarildi"],
    bodyLabel: "Reja tafsiloti",
  },
  uzum: {
    label: "Uzum e'lonlari (kartochka)",
    statuses: ["qoralama", "tayyor", "joylandi"],
    bodyLabel: "Kartochka ma'lumotlari (Uzum shaklida)",
  },
} as const;

/** Uzum Market kartochkasi uchun bo'sh shablon: kabinetdagi maydonlar tartibida. */
export const UZUM_TEMPLATE = `Nomi (o'zbekcha):
Nomi (ruscha):
Kategoriya: Kitoblar →
Narxi (so'm):
Chegirmali narxi (so'm):
Soni (dona):

XUSUSIYATLAR
Muallif:
Nashriyot:
Nashr yili:
Tili:
Sahifalar soni:
Muqova: qattiq / yumshoq
O'lchami (sm):
Og'irligi (g):
ISBN / shtrix-kod:
Yosh chegarasi:

QISQA TAVSIF (o'zbekcha):

QISQA TAVSIF (ruscha):

TO'LIQ TAVSIF (o'zbekcha):

TO'LIQ TAVSIF (ruscha):
`;

export type Kind = keyof typeof KINDS;

/** Bo'lim havolasi: Instagram postlar bo'limi SMM sahifasida ochiladi. */
export function sectionHref(s: { kind: string; slug: string }) {
  return s.kind === "instagram" ? "/smm" : `/s/${s.slug}`;
}
/** Menyuda faol bo'limni aniqlash uchun kalit. */
export function sectionKey(s: { kind: string; slug: string }) {
  return s.kind === "instagram" ? "smm" : s.slug;
}

export function kindOf(k: string): (typeof KINDS)[Kind] {
  return (KINDS as Record<string, (typeof KINDS)[Kind]>)[k] ?? KINDS.notes;
}

export function fmtMoney(v: string | number | null) {
  if (v === null || v === undefined || v === "") return "";
  const n = Number(v);
  return new Intl.NumberFormat("ru-RU").format(n) + " so'm";
}

export function fmtDate(d: Date | string | null) {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Asia/Tashkent",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function slugify(s: string) {
  const map: Record<string, string> = { "ʻ": "", "'": "", "`": "", "ʼ": "" };
  return s
    .toLowerCase()
    .replace(/[ʻ'`ʼ]/g, (c) => map[c] ?? "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}
