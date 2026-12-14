"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/staff";
import { parseAmount } from "@/lib/amount";
import { tashkentToday } from "@/lib/billz";
import { BIZ_CATS, addBizEntry, deleteBizEntry, isEntryChannel } from "@/lib/biz";

const str = (fd: FormData, k: string, max = 500) => String(fd.get(k) ?? "").trim().slice(0, max);
const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

function back(fd: FormData) {
  const b = String(fd.get("back") ?? "");
  return b.startsWith("/biznes") ? b : "/biznes/moliya";
}
function go(url: string, k: string, v: string): never {
  const u = new URL(url, "http://x");
  u.searchParams.delete("ok");
  u.searchParams.delete("xato");
  u.searchParams.set(k, v);
  revalidatePath("/biznes", "layout");
  redirect(u.pathname + u.search + "#yozuvlar");
}

export async function addBizEntryAction(fd: FormData) {
  await requireOwner();
  const b = back(fd);
  const channel = str(fd, "channel");
  const type = str(fd, "type");
  if (!isEntryChannel(channel)) go(b, "xato", "kanal");
  if (type !== "kirim" && type !== "chiqim") go(b, "xato", "tur");
  const amount = parseAmount(str(fd, "amount", 40));
  if (!Number.isFinite(amount) || amount <= 0) go(b, "xato", "summa");
  const catRaw = str(fd, "category", 80);
  const list = BIZ_CATS[channel][type];
  const category = list.includes(catRaw) ? catRaw : catRaw || (type === "kirim" ? list[0] : "Boshqa");
  const day = str(fd, "entry_date");
  await addBizEntry({
    channel,
    type,
    amount: Math.round(amount * 100) / 100,
    category,
    note: str(fd, "note", 1000),
    counterparty: str(fd, "counterparty", 120),
    entry_date: isDay(day) ? day : tashkentToday(),
    source: "sayt",
  });
  go(b, "ok", "qoshildi");
}

export async function deleteBizEntryAction(fd: FormData) {
  await requireOwner();
  const b = back(fd);
  const id = Number(fd.get("id"));
  if (Number.isInteger(id) && id > 0) await deleteBizEntry(id);
  go(b, "ok", "ochirildi");
}
