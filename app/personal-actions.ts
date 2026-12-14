"use server";
import { requireOwner } from "@/lib/staff";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  addBook,
  addFinance,
  deleteBook,
  deleteFinance,
  deleteSummary,
  getBooks,
  getFinance,
  getSummary,
  periodRange,
  saveSummary,
  sumBy,
  todayTashkent,
  updateBook,
  type BookNote,
  type Period,
} from "@/lib/personal";
import { askClaude } from "@/lib/ai";
import { financeContext } from "@/lib/finance";
import { getOwnerChat } from "@/lib/db";
import { sendMessage } from "@/lib/telegram";

const fmt = (n: number) => new Intl.NumberFormat("ru-RU").format(Math.round(n));
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const PERIODS = ["kun", "hafta", "oy", "yil", "hammasi"];

function back(fd: FormData, fallback: string) {
  const b = String(fd.get("back") ?? "");
  return b.startsWith("/") && !b.startsWith("//") ? b : fallback;
}
function withParam(url: string, k: string, v: string) {
  const u = new URL(url, "http://x");
  u.searchParams.set(k, v);
  return u.pathname + u.search;
}

/* ---------- Moliya ---------- */

export async function addFinanceEntry(fd: FormData) {
  await requireOwner();
  const type = String(fd.get("type")) === "kirim" ? "kirim" : "chiqim";
  const amount = Number(String(fd.get("amount") ?? "").replace(/[\s']/g, "").replace(",", "."));
  const category = String(fd.get("category") ?? "").trim().slice(0, 60) || "Boshqa";
  const note = String(fd.get("note") ?? "").trim().slice(0, 500);
  const d = String(fd.get("entry_date") ?? "");
  const to = back(fd, "/moliya");
  if (!amount || !isFinite(amount) || amount <= 0) redirect(withParam(to, "xato", "summa"));
  await addFinance({ type, amount, category, note, entry_date: isDate(d) ? d : todayTashkent() });
  revalidatePath("/moliya");
  redirect(withParam(to, "ok", type));
}

export async function deleteFinanceEntry(fd: FormData) {
  await requireOwner();
  await deleteFinance(Number(fd.get("id")));
  revalidatePath("/moliya");
  redirect(back(fd, "/moliya"));
}

const FIN_SYSTEM = `Siz tajribali shaxsiy moliya maslahatchisisiz. Foydalanuvchi — Toshkentdagi Kitob House kitob do'konining egasi Ilhom, u shaxsiy kirim-chiqimlarini yozib boradi.
Vazifa: berilgan davr ma'lumotlarini jamlab, professional, halol va amaliy xulosa yozing. Faqat berilgan raqamlarga tayaning, raqam o'ylab topmang. Ma'lumot kam bo'lsa, shuni ochiq ayting.
O'zbek tilida (lotin yozuvi), sodda va aniq yozing. Markdown ishlatmang. Sarlavhalarni alohida qatorda KATTA HARFLAR bilan, ro'yxatlarni "• " bilan yozing. Summalarni "1 250 000 so'm" ko'rinishida yozing.
Tuzilma:
UMUMIY HOLAT — kirim, chiqim, qoldiq, jamg'arma ulushi (kirimga nisbatan), oldingi davr bilan solishtirish (agar berilgan bo'lsa).
XARAJATLAR TUZILISHI — eng katta toifalar va ularning ulushi, kunlik o'rtacha xarajat.
E'TIBORGA LOYIQ NAQSHLAR — takrorlanuvchi xarajatlar, katta bir martalik to'lovlar, hafta kunlari bo'yicha odatlar, shaxsiy va biznes pullari aralashib ketish belgilari.
PROFESSIONAL FIKRIM — 3–5 ta aniq, raqamli tavsiya (masalan, qaysi toifani qancha kamaytirish, jamg'arma maqsadi, favqulodda zaxira).
HISOBLAR, BYUDJET, MAQSAD VA QARZLAR — agar berilgan bo'lsa: byudjetdan oshgan toifalar, maqsadlarga yetish sur'ati, qarz muddatlari, favqulodda zaxira necha oyga yetishi. Biznes (Kitob House) xarajatlarini shaxsiy xarajatdan alohida ko'rsating.
KEYINGI DAVR UCHUN MAQSAD — 2–3 ta o'lchanadigan maqsad.
Hajmi: 300–550 so'z.`;

export async function summarizeFinance(fd: FormData) {
  await requireOwner();
  const p = (PERIODS.includes(String(fd.get("davr"))) ? String(fd.get("davr")) : "oy") as Period;
  const anchorRaw = String(fd.get("sana") ?? "");
  const anchor = isDate(anchorRaw) ? anchorRaw : todayTashkent();
  const r = periodRange(p, anchor);
  const to = back(fd, "/moliya");
  const entries = await getFinance(r.from, r.to);
  if (entries.length === 0) redirect(withParam(to, "xato", "bosh"));
  const s = sumBy(entries);
  let prevLine = "";
  if (p !== "hammasi") {
    const pr = periodRange(p, r.prev);
    const prev = sumBy(await getFinance(pr.from, pr.to));
    if (prev.income || prev.expense) prevLine = `Oldingi davr (${pr.label}): kirim ${fmt(prev.income)}, chiqim ${fmt(prev.expense)}, qoldiq ${fmt(prev.balance)}.`;
  }
  const days = new Set(entries.map((e) => e.entry_date)).size;
  const ctx = await financeContext(r.to ?? anchor, entries);
  const lines = entries
    .slice()
    .reverse()
    .slice(-1500)
    .map((e) => `${e.entry_date} | ${e.type} | ${fmt(e.amount)} | ${e.category}${e.note ? " | " + e.note.replace(/\s+/g, " ") : ""}`);
  const user = [
    `Davr: ${r.label}${r.from ? ` (${r.from} — ${r.to})` : ""}. Bugun: ${todayTashkent()}.`,
    `Jami: kirim ${fmt(s.income)} so'm, chiqim ${fmt(s.expense)} so'm, qoldiq ${fmt(s.balance)} so'm. Yozuvlar: ${entries.length} ta, ${days} kun ichida.`,
    prevLine,
    ctx ? "Moliyaviy holat:\n" + ctx : "",
    `Chiqim toifalari: ${s.expCats.map(([k, v]) => `${k} ${fmt(v)}`).join("; ") || "yo'q"}.`,
    `Kirim toifalari: ${s.incCats.map(([k, v]) => `${k} ${fmt(v)}`).join("; ") || "yo'q"}.`,
    "",
    "Barcha yozuvlar (sana | turi | summa so'm | toifa | izoh):",
    ...lines,
  ]
    .filter((x) => x !== undefined)
    .join("\n");
  let id: number;
  try {
    const { text, model } = await askClaude(FIN_SYSTEM, user);
    if (!text) throw new Error("bo'sh javob");
    id = (await saveSummary({ scope: "moliya", period: r.label, body: text, model })).id;
  } catch (e) {
    redirect(withParam(to, "aixato", (e as Error).message.slice(0, 200)));
  }
  revalidatePath("/moliya", "layout");
  redirect(withParam(to, "xulosa", String(id)) + "#xulosa");
}

/* ---------- Kitoblar ---------- */

function readBook(fd: FormData): Omit<BookNote, "id" | "created_at" | "updated_at"> {
  const ratingN = Number(fd.get("rating"));
  const st = String(fd.get("status"));
  const fin = String(fd.get("finished_on") ?? "");
  return {
    title: String(fd.get("title") ?? "").trim().slice(0, 200) || "Nomsiz kitob",
    author: String(fd.get("author") ?? "").trim().slice(0, 200),
    genre: String(fd.get("genre") ?? "").trim().slice(0, 80),
    rating: ratingN >= 1 && ratingN <= 5 ? ratingN : null,
    status: (["o'qilmoqda", "o'qildi", "tashlandi"].includes(st) ? st : "o'qildi") as BookNote["status"],
    finished_on: isDate(fin) ? fin : null,
    thoughts: String(fd.get("thoughts") ?? "").slice(0, 20000),
    quotes: String(fd.get("quotes") ?? "").slice(0, 10000),
  };
}

export async function addBookNote(fd: FormData) {
  await requireOwner();
  await addBook(readBook(fd));
  revalidatePath("/kitoblar");
  redirect("/kitoblar?ok=1");
}

export async function updateBookNote(fd: FormData) {
  await requireOwner();
  const id = Number(fd.get("id"));
  await updateBook(id, readBook(fd));
  revalidatePath("/kitoblar");
  redirect(`/kitoblar?saqlandi=${id}#k${id}`);
}

export async function deleteBookNote(fd: FormData) {
  await requireOwner();
  await deleteBook(Number(fd.get("id")));
  revalidatePath("/kitoblar");
  redirect("/kitoblar");
}

const BOOK_SYSTEM = `Siz kitobxonlik bo'yicha tajribali murabbiy va adabiy tanqidchisiz. Foydalanuvchi — Toshkentdagi Kitob House kitob do'konining egasi Ilhom. U o'qigan kitoblari haqidagi fikrlarini yozib boradi.
Vazifa: barcha yozuvlarni jamlab, chuqur va halol xulosa hamda o'z professional fikringizni yozing. Faqat berilgan kitoblar va fikrlarga tayaning; kitob mazmuni haqida ishonchingiz komil bo'lmagan narsani da'vo qilmang.
O'zbek tilida (lotin yozuvi) yozing. Markdown ishlatmang. Sarlavhalarni alohida qatorda KATTA HARFLAR bilan, ro'yxatlarni "• " bilan yozing.
Tuzilma:
KITOBXONLIK PROFILI — qancha kitob, janrlar, baholar, o'qish sur'ati.
ASOSIY MAVZULAR VA G'OYALAR — kitoblar orasidagi umumiy iplar, Ilhomning fikrlarida takrorlanadigan qarashlar.
ENG KUCHLI XULOSALAR — u yozgan fikrlardan eng qimmatlilari, qisqa sitata bilan.
PROFESSIONAL FIKRIM — fikrlarining kuchli tomonlari, e'tibordan chetda qolgan jihatlar, ziddiyatlar, chuqurroq o'ylash uchun 2–3 savol.
KEYINGI O'QISH UCHUN — 4–5 ta kitob tavsiyasi, har biriga bir jumla sabab (nomi va muallifi bilan, faqat haqiqatda mavjud kitoblar).
KITOB HOUSE UCHUN — bu o'qishlardan do'kon yoki Instagram uchun 2–3 ta qisqa g'oya.
Hajmi: 350–600 so'z.`;

export async function summarizeBooks() {
  await requireOwner();
  const books = await getBooks();
  if (books.length === 0) redirect("/kitoblar?xato=bosh");
  const user = [
    `Bugun: ${todayTashkent()}. Jami yozuvlar: ${books.length}.`,
    "",
    ...books
      .slice()
      .reverse()
      .map((b, i) =>
        [
          `${i + 1}. "${b.title}"${b.author ? " — " + b.author : ""}${b.genre ? ` [${b.genre}]` : ""}`,
          `Holati: ${b.status}${b.finished_on ? `, tugatilgan: ${b.finished_on}` : ""}${b.rating ? `, baho: ${b.rating}/5` : ""}`,
          b.thoughts.trim() ? `Fikrlari: ${b.thoughts.trim()}` : "Fikrlari: (yozilmagan)",
          b.quotes.trim() ? `Iqtiboslar: ${b.quotes.trim()}` : "",
        ]
          .filter(Boolean)
          .join("\n"),
      ),
  ].join("\n\n");
  let id: number;
  try {
    const { text, model } = await askClaude(BOOK_SYSTEM, user.slice(0, 300000), 3500);
    if (!text) throw new Error("bo'sh javob");
    id = (await saveSummary({ scope: "kitoblar", period: `${books.length} ta kitob`, body: text, model })).id;
  } catch (e) {
    redirect(`/kitoblar?aixato=${encodeURIComponent((e as Error).message.slice(0, 200))}`);
  }
  revalidatePath("/kitoblar");
  redirect(`/kitoblar?xulosa=${id}#xulosa`);
}

/* ---------- Umumiy ---------- */

export async function sendSummaryToTelegram(fd: FormData) {
  await requireOwner();
  const id = Number(fd.get("id"));
  const to = back(fd, "/");
  const s = await getSummary(id);
  const owner = await getOwnerChat();
  if (!s || !owner) redirect(withParam(to, "tg", "noowner"));
  const head = s.scope === "moliya" ? `💰 Shaxsiy moliya xulosasi — ${s.period}` : `📖 Kitoblar haqida xulosa — ${s.period}`;
  const full = `${head}\n\n${s.body}`;
  let failed = false;
  try {
    for (let i = 0; i < full.length; i += 3900) await sendMessage(owner.chat_id, full.slice(i, i + 3900));
  } catch {
    failed = true;
  }
  redirect(withParam(to, "tg", failed ? "fail" : "ok") + "#xulosa");
}

export async function removeSummary(fd: FormData) {
  await requireOwner();
  await deleteSummary(Number(fd.get("id")));
  revalidatePath("/moliya");
  revalidatePath("/kitoblar");
  redirect(back(fd, "/"));
}
