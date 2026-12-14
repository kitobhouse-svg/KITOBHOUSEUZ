-- SMM rejasi (KitobHouse SMM, 15–30 dekabr 2026): loyiha, ko'rsatkichlar (A → Hozir → B),
-- start checklist, vazifalar, haftalik izohlar, kontent natijalari, e'tirozlar.
-- Ruxsat boshqa jadvallar kabi: faqat x-kh-key (APP_PASSWORD'dan) bilan.

create table if not exists public.smm_project (
  id          smallint primary key default 1 check (id = 1),
  name        text not null default 'KitobHouse SMM',
  start_date  date not null,
  end_date    date not null,
  goal        text not null default '',
  updated_at  timestamptz not null default now()
);

create table if not exists public.smm_metrics (
  id          bigint generated always as identity primary key,
  name        text not null,
  a_value     numeric(16,2),          -- A nuqta (boshlanish)
  now_value   numeric(16,2),          -- Hozir
  b_value     numeric(16,2),          -- B nuqta (maqsad)
  sort        int not null default 0,
  updated_at  timestamptz not null default now()
);

create table if not exists public.smm_checklist (
  id          bigint generated always as identity primary key,
  group_name  text not null,
  text        text not null,
  done        boolean not null default false,
  sort        int not null default 0,
  updated_at  timestamptz not null default now()
);

create table if not exists public.smm_tasks (
  id          bigint generated always as identity primary key,
  title       text not null,
  area        text not null default 'Boshqa',
  task_date   date,
  status      text not null default 'todo' check (status in ('todo','doing','done')),
  note        text not null default '',
  sort        int not null default 0,
  source      text not null default 'sayt' check (source in ('sayt','chat','reja')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists smm_tasks_date_idx on public.smm_tasks(task_date, sort, id);

create table if not exists public.smm_week_notes (
  week_start  date primary key,       -- haftaning birinchi kuni (loyiha boshidan 7 kunlik bo'laklar)
  focus       text not null default '',
  worked      text not null default '',   -- Nima ishladi
  not_worked  text not null default '',   -- Nima ishlamadi
  next_week   text not null default '',   -- Keyingi haftaga
  updated_at  timestamptz not null default now()
);

create table if not exists public.smm_content (
  id            bigint generated always as identity primary key,
  published_on  date not null default (now() at time zone 'Asia/Tashkent')::date,
  format        text not null check (format in ('Reels','Karusel','Post','Stories','Telegram post')),
  title         text not null default '',   -- nima haqida
  url           text not null default '',
  metrics       jsonb not null default '{}'::jsonb,  -- formatga qarab: views, reach, likes ...
  good_part     text not null default '',   -- yaxshi joyi (soniya / slayd)
  drop_part     text not null default '',   -- tashlab ketgan joyi (soniya / slayd)
  result        text check (result in ('Uchdi','O''rtacha','Uchmadi')),
  sale          text check (sale in ('Ha, sotuv keldi','Yozishdi, sotuv yo''q','Yo''q')),
  leads         int,
  sales_count   int,
  conclusion    text not null default '',   -- nega shunday bo'ldi / xulosa
  source        text not null default 'sayt' check (source in ('sayt','chat')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists smm_content_date_idx on public.smm_content(published_on desc, id desc);

create table if not exists public.smm_objections (
  id          bigint generated always as identity primary key,
  obj_date    date not null default (now() at time zone 'Asia/Tashkent')::date,
  channel     text not null default 'Boshqa',
  product     text not null default '',
  reason      text not null default 'Boshqa',
  quote       text not null default '',   -- mijoz nima dedi
  answer      text not null default '',   -- biz nima dedik
  outcome     text check (outcome in ('Sotib olmadi','O''ylab ko''radi','Sotib oldi')),
  fix         text not null default '',   -- nimani tuzatamiz
  source      text not null default 'sayt' check (source in ('sayt','chat')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists smm_objections_date_idx on public.smm_objections(obj_date desc, id desc);

do $$
declare t text;
begin
  foreach t in array array['smm_project','smm_metrics','smm_checklist','smm_tasks','smm_week_notes','smm_content','smm_objections'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists kh_app on public.%I', t);
    execute format('create policy kh_app on public.%I for all to anon using (public.kh_key_ok()) with check (public.kh_key_ok())', t);
    execute format('grant select, insert, update, delete on public.%I to anon', t);
    execute format('revoke all on public.%I from authenticated', t);
  end loop;
end $$;

-- Instagram postlar bo'limi endi SMM ichida (slug o'zgarmaydi, eski havolalar /smm ga yo'naltiriladi)
update public.sections set title = 'SMM', icon = '📱',
  description = 'SMM rejasi: ko''rsatkichlar, start checklist, vazifalar, haftalik reja, kontent natijalari, e''tirozlar va Instagram postlar.'
  where slug = 'instagram';
