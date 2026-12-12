import postgres from "postgres";

declare global {
  // eslint-disable-next-line no-var
  var __kh_sql: ReturnType<typeof postgres> | undefined;
}

export function hasDb() {
  return Boolean(process.env.DATABASE_URL);
}

export function db() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL o'rnatilmagan");
  }
  if (!globalThis.__kh_sql) {
    globalThis.__kh_sql = postgres(process.env.DATABASE_URL, {
      ssl: "require",
      prepare: false, // Supabase pooler (transaction mode) uchun
      max: 3,
      idle_timeout: 20,
    });
  }
  return globalThis.__kh_sql;
}

export type Section = {
  id: number;
  slug: string;
  title: string;
  icon: string;
  description: string;
  kind: "instagram" | "notes" | "sales" | "plans";
  sort: number;
};

export type Item = {
  id: number;
  section_id: number;
  title: string;
  body: string;
  status: string;
  tags: string[];
  image_urls: string[];
  amount: string | null;
  due_date: string | null;
  telegram_status: "queued" | "sent" | "failed" | null;
  telegram_error: string | null;
  sent_at: Date | null;
  created_at: Date;
  updated_at: Date;
};

export async function getSections(): Promise<Section[]> {
  const sql = db();
  const rows: Section[] = await sql<Section[]>`
    select id::int, slug, title, icon, description, kind, sort
    from sections order by sort, id`;
  return rows;
}

export async function getSection(slug: string): Promise<Section | null> {
  const sql = db();
  const rows = await sql<Section[]>`
    select id::int, slug, title, icon, description, kind, sort
    from sections where slug = ${slug}`;
  return rows[0] ?? null;
}

const itemCols = `id::int, section_id::int, title, body, status, tags, image_urls,
  amount::text, to_char(due_date, 'YYYY-MM-DD') as due_date,
  telegram_status, telegram_error, sent_at, created_at, updated_at`;

export async function getItems(sectionId: number): Promise<Item[]> {
  const sql = db();
  return await sql.unsafe<Item[]>(
    `select ${itemCols} from items where section_id = $1 order by created_at desc`,
    [sectionId],
  );
}

export async function getItem(id: number): Promise<Item | null> {
  const sql = db();
  const rows = await sql.unsafe<Item[]>(`select ${itemCols} from items where id = $1`, [id]);
  return rows[0] ?? null;
}

export type RecentItem = Item & { slug: string; section_title: string; icon: string };

export async function getRecentItems(limit = 8): Promise<RecentItem[]> {
  const sql = db();
  return sql<(Item & { slug: string; section_title: string; icon: string })[]>`
    select i.id::int, i.section_id::int, i.title, i.body, i.status, i.tags, i.image_urls,
      i.amount::text, to_char(i.due_date, 'YYYY-MM-DD') as due_date,
      i.telegram_status, i.telegram_error, i.sent_at, i.created_at, i.updated_at,
      s.slug, s.title as section_title, s.icon
    from items i join sections s on s.id = i.section_id
    order by i.updated_at desc limit ${limit}`;
}

export async function getSetting(key: string): Promise<string | null> {
  const sql = db();
  const rows = await sql<{ value: string }[]>`select value from settings where key = ${key}`;
  return rows[0]?.value ?? null;
}

export async function setSetting(key: string, value: string) {
  const sql = db();
  await sql`insert into settings (key, value) values (${key}, ${value})
            on conflict (key) do update set value = excluded.value`;
}

export type OwnerChat = { chat_id: string; username: string | null; first_name: string | null };

export async function getOwnerChat(): Promise<OwnerChat | null> {
  const sql = db();
  const rows = await sql<{ chat_id: string; username: string | null; first_name: string | null }[]>`
    select chat_id::text, username, first_name from telegram_chats where is_owner limit 1`;
  return rows[0] ?? null;
}
