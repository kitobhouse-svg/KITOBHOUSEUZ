"use server";
import { requireOwner } from "@/lib/staff";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import {
  addSection,
  getItem,
  getOwnerChat,
  insertItem,
  patchItem,
  removeItem,
  removeSection,
  setSectionArea,
  setSetting,
} from "@/lib/db";
import { sendItemAsFile, sendShopReport, setWebhook } from "@/lib/telegram";
import { webhookSecret } from "@/lib/auth";
import { slugify } from "@/lib/kinds";
import { isSectionArea } from "@/lib/directions";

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
    amount: amountRaw && !isNaN(Number(amountRaw)) ? Number(amountRaw) : null,
    due_date: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null,
  };
}

export async function createItem(fd: FormData) {
  await requireOwner();
  const sectionId = Number(fd.get("section_id"));
  const slug = String(fd.get("slug"));
  const row = await insertItem({ section_id: sectionId, ...readItem(fd) });
  revalidatePath(`/s/${slug}`);
  revalidatePath("/");
  redirect(`/s/${slug}/${row.id}`);
}

export async function updateItem(fd: FormData) {
  await requireOwner();
  const id = Number(fd.get("id"));
  const slug = String(fd.get("slug"));
  await patchItem(id, readItem(fd));
  revalidatePath(`/s/${slug}`);
  revalidatePath(`/s/${slug}/${id}`);
  redirect(`/s/${slug}/${id}?saved=1`);
}

export async function deleteItem(fd: FormData) {
  await requireOwner();
  const id = Number(fd.get("id"));
  const slug = String(fd.get("slug"));
  await removeItem(id);
  revalidatePath(`/s/${slug}`);
  revalidatePath("/");
  redirect(`/s/${slug}`);
}

export async function sendItemToTelegram(fd: FormData) {
  await requireOwner();
  const id = Number(fd.get("id"));
  const slug = String(fd.get("slug"));
  const item = await getItem(id);
  if (!item) redirect(`/s/${slug}`);
  const owner = await getOwnerChat();
  if (!owner) redirect(`/s/${slug}/${id}?tg=noowner`);
  let failed = false;
  try {
    await sendItemAsFile(item, owner.chat_id);
    await patchItem(id, { telegram_status: "sent", telegram_error: null, sent_at: new Date().toISOString() });
  } catch (e) {
    failed = true;
    await patchItem(id, { telegram_status: "failed", telegram_error: (e as Error).message.slice(0, 500) });
  }
  revalidatePath(`/s/${slug}`);
  redirect(`/s/${slug}/${id}?tg=${failed ? "fail" : "ok"}`);
}

export async function createSection(fd: FormData) {
  await requireOwner();
  const title = String(fd.get("title") ?? "").trim();
  if (!title) redirect("/sozlamalar");
  const slug = slugify(String(fd.get("slug") ?? "") || title) || `bolim-${Date.now()}`;
  const kind = String(fd.get("kind") ?? "notes");
  await addSection({
    slug,
    title,
    icon: String(fd.get("icon") ?? "").trim() || "📁",
    description: String(fd.get("description") ?? "").trim(),
    kind: (["instagram", "notes", "sales", "plans", "uzum"].includes(kind) ? kind : "notes") as "notes",
    area: isSectionArea(String(fd.get("area") ?? "")) ? String(fd.get("area")) : null,
  });
  revalidatePath("/", "layout");
  redirect(`/s/${slug}`);
}

export async function moveSection(fd: FormData) {
  await requireOwner();
  const id = Number(fd.get("id"));
  const area = String(fd.get("area") ?? "");
  if (Number.isInteger(id) && id > 0) await setSectionArea(id, isSectionArea(area) ? area : null);
  revalidatePath("/", "layout");
  redirect("/sozlamalar");
}

export async function deleteSection(fd: FormData) {
  await requireOwner();
  await removeSection(Number(fd.get("id")));
  revalidatePath("/", "layout");
  redirect("/sozlamalar");
}

export async function connectWebhook() {
  await requireOwner();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const base = `https://${host}`;
  const secret = await webhookSecret();
  if (!secret) redirect("/sozlamalar?wh=notoken");
  let err: string | null = null;
  try {
    await setWebhook(`${base}/api/telegram/webhook`, secret);
    await setSetting("app_url", base);
  } catch (e) {
    err = (e as Error).message.slice(0, 200);
  }
  redirect(err ? `/sozlamalar?wh=fail&m=${encodeURIComponent(err)}` : "/sozlamalar?wh=ok");
}

export async function sendShopReportNow() {
  await requireOwner();
  let result = "ok";
  try {
    const r = await sendShopReport();
    if (!r.sent) result = "noowner";
  } catch {
    result = "fail";
  }
  redirect(`/?holat=${result}`);
}
