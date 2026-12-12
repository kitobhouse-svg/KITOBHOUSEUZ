export const KINDS = {
  instagram: {
    label: "Instagram postlar",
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
} as const;

export type Kind = keyof typeof KINDS;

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
