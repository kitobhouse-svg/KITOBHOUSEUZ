import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { dbKey, sha256Hex } from "@/lib/auth";

// Supabase'ga faqat serverdan ulanadi. Publishable kalit brauzerga chiqmaydi,
// jadvallarga esa faqat APP_PASSWORD'dan olingan x-kh-key sarlavhasi bilan ruxsat bor (RLS).

declare global {
  // eslint-disable-next-line no-var
  var __kh_db: { key: string; client: SupabaseClient } | undefined;
}

export function hasDb() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY && process.env.APP_PASSWORD);
}

export async function db(): Promise<SupabaseClient> {
  const url = process.env.SUPABASE_URL;
  const anon = process.env.SUPABASE_PUBLISHABLE_KEY;
  const key = await dbKey();
  if (!url || !anon) throw new Error("Supabase sozlanmagan (SUPABASE_URL)");
  if (!key) throw new Error("APP_PASSWORD o'rnatilmagan");
  if (globalThis.__kh_db?.key !== key) {
    globalThis.__kh_db = {
      key,
      client: createClient(url, anon, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { headers: { "x-kh-key": key } },
      }),
    };
  }
  return globalThis.__kh_db.client;
}

/** Birinchi kirishda bazaga kalit xeshini yozadi; keyin kalit mosligini tekshiradi. */
export async function ensureDbKey(): Promise<boolean> {
  const key = await dbKey();
  if (!key) return false;
  const c = await db();
  const { data, error } = await c.rpc("kh_init_key", { key_hash: await sha256Hex(key) });
  if (error) throw new Error(error.message);
  return data === true;
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export type Section = {
  id: number;
  slug: string;
  title: string;
  icon: string;
  description: string;
  kind: "instagram" | "notes" | "sales" | "plans" | "uzum";
  sort: number;
  /** Menyuda qaysi yo'nalishga tushadi (lib/directions SECTION_AREAS). */
  area?: string | null;
};

export type Item = {
  id: number;
  section_id: number;
  title: string;
  body: string;
  status: string;
  tags: string[];
  image_urls: string[];
  amount: number | null;
  due_date: string | null;
  telegram_status: "queued" | "sent" | "failed" | null;
  telegram_error: string | null;
  sent_at: string | null;
  created_at: string;
  updated_at: string;
};

export type RecentItem = Item & { slug: string; section_title: string; icon: string };
export type OwnerChat = { chat_id: string; username: string | null; first_name: string | null };

export async function getSections(): Promise<Section[]> {
  const c = await db();
  return check(await c.from("sections").select("*").order("sort").order("id")) as Section[];
}

export async function getSection(slug: string): Promise<Section | null> {
  const c = await db();
  return check(await c.from("sections").select("*").eq("slug", slug).maybeSingle()) as Section | null;
}

export async function getItems(sectionId: number): Promise<Item[]> {
  const c = await db();
  return check(
    await c.from("items").select("*").eq("section_id", sectionId).order("created_at", { ascending: false }),
  ) as Item[];
}

export async function getItem(id: number): Promise<Item | null> {
  if (!Number.isInteger(id)) return null;
  const c = await db();
  return check(await c.from("items").select("*").eq("id", id).maybeSingle()) as Item | null;
}

export async function getRecentItems(limit = 8): Promise<RecentItem[]> {
  const c = await db();
  const rows = check(
    await c
      .from("items")
      .select("*, sections(slug, title, icon)")
      .order("updated_at", { ascending: false })
      .limit(limit),
  ) as (Item & { sections: { slug: string; title: string; icon: string } })[];
  return rows.map(({ sections, ...i }) => ({ ...i, slug: sections.slug, section_title: sections.title, icon: sections.icon }));
}

export async function getItemCounts(): Promise<Record<number, number>> {
  const c = await db();
  const rows = check(await c.from("items").select("section_id")) as { section_id: number }[];
  const out: Record<number, number> = {};
  for (const r of rows) out[r.section_id] = (out[r.section_id] ?? 0) + 1;
  return out;
}

export async function getSetting(key: string): Promise<string | null> {
  const c = await db();
  const row = check(await c.from("settings").select("value").eq("key", key).maybeSingle()) as { value: string } | null;
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string) {
  const c = await db();
  check(await c.from("settings").upsert({ key, value }));
}

export async function getOwnerChat(): Promise<OwnerChat | null> {
  const c = await db();
  const row = check(
    await c.from("telegram_chats").select("chat_id, username, first_name").eq("is_owner", true).limit(1).maybeSingle(),
  ) as { chat_id: number; username: string | null; first_name: string | null } | null;
  return row ? { ...row, chat_id: String(row.chat_id) } : null;
}

export async function setOwnerChat(chatId: number, username: string | null, firstName: string | null) {
  const c = await db();
  check(await c.from("telegram_chats").update({ is_owner: false }).eq("is_owner", true));
  check(
    await c
      .from("telegram_chats")
      .upsert({ chat_id: chatId, username, first_name: firstName, is_owner: true }),
  );
}

export async function insertItem(row: Partial<Item> & { section_id: number; title: string }) {
  const c = await db();
  return check(await c.from("items").insert(row).select("id").single()) as { id: number };
}

export async function patchItem(id: number, patch: Partial<Item>) {
  const c = await db();
  check(await c.from("items").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id));
}

export async function removeItem(id: number) {
  const c = await db();
  check(await c.from("items").delete().eq("id", id));
}

export async function getQueuedItems(limit = 10): Promise<Item[]> {
  const c = await db();
  return check(
    await c.from("items").select("*").eq("telegram_status", "queued").order("created_at").limit(limit),
  ) as Item[];
}

export async function getInstagramItems(limit = 10) {
  const c = await db();
  const rows = check(
    await c
      .from("items")
      .select("id, title, status, telegram_status, sections!inner(kind)")
      .eq("sections.kind", "instagram")
      .order("created_at", { ascending: false })
      .limit(limit),
  ) as unknown as { id: number; title: string; status: string; telegram_status: string | null }[];
  return rows;
}

export async function setSectionArea(id: number, area: string | null) {
  const c = await db();
  check(await c.from("sections").update({ area }).eq("id", id));
}

export async function addSection(s: Omit<Section, "id" | "sort">) {
  const c = await db();
  const last = check(
    await c.from("sections").select("sort").order("sort", { ascending: false }).limit(1).maybeSingle(),
  ) as { sort: number } | null;
  const res = await c.from("sections").insert({ ...s, sort: (last?.sort ?? 0) + 10 });
  if (res.error && !/duplicate/i.test(res.error.message)) throw new Error(res.error.message);
}

export async function removeSection(id: number) {
  const c = await db();
  check(await c.from("sections").delete().eq("id", id));
}
