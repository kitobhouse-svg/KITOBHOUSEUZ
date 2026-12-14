"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/staff";
import { addBook, todayTashkent, type BookNote } from "@/lib/personal";

/** Tez qo'shish: nomi, muallif, holat, baho, fikr. "O'qildi" bo'lsa, tugatgan sana bugun deb yoziladi. */
export async function quickAddBook(fd: FormData) {
  await requireOwner();
  const s = (k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max);
  const st = s("status", 20);
  const status = (["o'qilmoqda", "o'qildi", "tashlandi"].includes(st) ? st : "o'qildi") as BookNote["status"];
  const r = Number(fd.get("rating"));
  await addBook({
    title: s("title", 200) || "Nomsiz kitob",
    author: s("author", 200),
    genre: "",
    rating: r >= 1 && r <= 5 ? r : null,
    status,
    finished_on: status === "o'qildi" ? todayTashkent() : null,
    thoughts: String(fd.get("thoughts") ?? "").slice(0, 20000),
    quotes: "",
  });
  revalidatePath("/kitoblar");
  redirect("/kitoblar?ok=1");
}
