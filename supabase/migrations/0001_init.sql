-- Kitobhouse platformasi: asosiy jadvallar

create table if not exists public.sections (
  id          bigint generated always as identity primary key,
  slug        text not null unique,
  title       text not null,
  icon        text not null default '📁',
  description text not null default '',
  kind        text not null default 'notes' check (kind in ('instagram','notes','sales','plans')),
  sort        int  not null default 100,
  created_at  timestamptz not null default now()
);

create table if not exists public.items (
  id              bigint generated always as identity primary key,
  section_id      bigint not null references public.sections(id) on delete cascade,
  title           text not null,
  body            text not null default '',
  status          text not null default 'yangi',
  tags            text[] not null default '{}',
  image_urls      text[] not null default '{}',
  amount          numeric(14,2),
  due_date        date,
  telegram_status text check (telegram_status in ('queued','sent','failed')),
  telegram_error  text,
  sent_at         timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists items_section_idx on public.items(section_id, created_at desc);
create index if not exists items_queue_idx on public.items(telegram_status) where telegram_status = 'queued';

create table if not exists public.telegram_chats (
  chat_id    bigint primary key,
  username   text,
  first_name text,
  is_owner   boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.settings (
  key   text primary key,
  value text not null
);

-- Hech kim publishable kalit orqali o'qiy olmasin: RLS yoqilgan, anon uchun siyosat yo'q.
alter table public.sections       enable row level security;
alter table public.items          enable row level security;
alter table public.telegram_chats enable row level security;
alter table public.settings       enable row level security;

insert into public.sections (slug, title, icon, description, kind, sort) values
  ('instagram', 'Instagram postlar', '📸', 'Post g''oyalari, matnlar va rasmlar. Tayyor postni Telegramga fayl qilib yuborish mumkin.', 'instagram', 10),
  ('marketing', 'Marketing',         '📣', 'Kampaniyalar, aksiyalar, hamkorliklar va g''oyalar.', 'notes', 20),
  ('sotuv',     'Sotuv',             '💰', 'Sotuvlar, buyurtmalar va tushum.', 'sales', 30),
  ('rejalar',   'Rejalar',           '🗓', 'Maqsadlar va muddatli vazifalar.', 'plans', 40)
on conflict (slug) do nothing;
