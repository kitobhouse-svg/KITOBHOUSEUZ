"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { db, getItem, getOwnerChat, setSetting } from "@/lib/db";
import { sendItemAsFile, setWebhook } from "@/lib/telegram";
import { webhookSecret } from "@/lib/auth";
import { slugify } from "@/lib/kinds";

function lines(v: FormDataEntryValue | null) {
  return String(v ?? "")
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function readItem(fd: FormData) {
  const amountRaw = String(fd.get("amount") ?? "").replace(/\s/g, "").replace(",", ".");
  const due = String(fd.get("due_date") ?? "").trim();
  return {
    title: String(fd.get("title") ?? "").trim() || "Nomsiz",
    body: String(fd.get("body") ?? ""),
    status: String(fd.get("status") ?? "yangi"),
    tags: lines(fd.get("tags")).map((t) => t.replace(/^#/, "")),
    image_urls: lines(fd.get("image_urls")).filter((u) => /^https:\/\//.test(u)),
    amount: amountRaw && !isNaN(Number(amountRaw)) ? amountRaw : null,
    due_date: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null,
  };
}

export async function createItem(fd: FormData) {
  const sql = db();
  const sectionId = Number(fd.get("section_id"));
  const slug = String(fd.get("slug"));
  const it = readItem(fd);
  const [row] = await sql<{ id: number }[]>`
    insert into items (section_id, title, body, status, tags, image_urls, amount, due_date)
    values (${sectionId}, ${it.title}, ${it.body}, ${it.status}, ${it.tags}, ${it.image_urls}, ${it.amount}, ${it.due_date})
    returning id::int`;
  revalidatePath(`/s/${slug}`);
  revalidatePath("/");
  redirect(`/s/${slug}/${row.id}`);
}

export async function updateItem(fd: FormData) {
  const sql = db();
  const id = Number(fd.get("id"));
  const slug = String(fd.get("slug"));
  const it = readItem(fd);
  await sql`update items set title = ${it.title}, body = ${it.body}, status = ${it.status},
    tags = ${it.tags}, image_urls = ${it.image_urls}, amount = ${it.amount}, due_date = ${it.due_date},
    updated_at = now() where id = ${id}`;
  revalidatePath(`/s/${slug}`);
  revalidatePath(`/s/${slug}/${id}`);
  redirect(`/s/${slug}/${id}?saved=1`);
}

export async function deleteItem(fd: FormData) {
  const sql = db();
  const id = Number(fd.get("id"));
  const slug = String(fd.get("slug"));
  await sql`delete from items where id = ${id}`;
  revalidatePath(`/s/${slug}`);
  revalidatePath("/");
  redirect(`/s/${slug}`);
}

export async function sendItemToTelegram(fd: FormData) {
  const sql = db();
  const id = Number(fd.get("id"));
  const slug = String(fd.get("slug"));
  const item = await getItem(id);
  const owner = await getOwnerChat();
  if (!item) redirect(`/s/${slug}`);
  if (!owner) redirect(`/s/${slug}/${id}?tg=noowner`);
  try {
    await sendItemAsFile(item!, owner!.chat_id);
    await sql`update items set telegram_status = 'sent', telegram_error = null, sent_at = now(), updated_at = now() where id = ${id}`;
  } catch (e) {
    await sql`update items set telegram_status = 'failed', telegram_error = ${(e as Error).message.slice(0, 500)} where id = ${id}`;
    redirect(`/s/${slug}/${id}?tg=fail`);
  }
  revalidatePath(`/s/${slug}`);
  redirect(`/s/${slug}/${id}?tg=ok`);
}

export async function createSection(fd: FormData) {
  const sql = db();
  const title = String(fd.get("title") ?? "").trim();
  if (!title) redirect("/sozlamalar");
  const slug = slugify(String(fd.get("slug") ?? "") || title) || `bolim-${Date.now()}`;
  const icon = String(fd.get("icon") ?? "").trim() || "📁";
  const kind = String(fd.get("kind") ?? "notes");
  const description = String(fd.get("description") ?? "").trim();
  await sql`insert into sections (slug, title, icon, description, kind, sort)
    values (${slug}, ${title}, ${icon}, ${description}, ${kind},
      (select coalesce(max(sort), 0) + 10 from sections))
    on conflict (slug) do nothing`;
  revalidatePath("/", "layout");
  redirect(`/s/${slug}`);
}

export async function deleteSection(fd: FormData) {
  const sql = db();
  const id = Number(fd.get("id"));
  await sql`delete from sections where id = ${id}`;
  revalidatePath("/", "layout");
  redirect("/sozlamalar");
}

export async function connectWebhook() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const base = `https://${host}`;
  const secret = await webhookSecret();
  if (!secret) redirect("/sozlamalar?wh=notoken");
  try {
    await setWebhook(`${base}/api/telegram/webhook`, secret!);
    await setSetting("app_url", base);
  } catch (e) {
    redirect(`/sozlamalar?wh=fail&m=${encodeURIComponent((e as Error).message.slice(0, 200))}`);
  }
  redirect("/sozlamalar?wh=ok");
}
