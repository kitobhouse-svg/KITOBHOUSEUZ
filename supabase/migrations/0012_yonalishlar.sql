-- Uch yo'nalish: Shaxsiy hayot, Biznes, Blog.
-- 1) plans: yillik / oylik / haftalik rejalar, har biri yo'nalish va ichki soha bilan.
-- 2) biz_entries: biznes kanallari (Uzum, Ulgurji savdo, keyin Kitob House qo'shimchasi) kirim-chiqimi.
--    Kitob House do'koni pulini Billz + shop_expenses'dan oladi, bu jadvalda takrorlanmaydi.
-- 3) sections.area: qo'shimcha bo'limlar menyuda qaysi yo'nalishga tushishi.
-- Faqat qo'shimcha: hech narsa o'chirilmaydi. Ruxsat boshqa jadvallar kabi: x-kh-key bilan.

create table if not exists public.plans (
  id           bigint generated always as identity primary key,
  direction    text not null check (direction in ('shaxsiy','biznes','blog')),
  area         text not null default 'umumiy',
  level        text not null check (level in ('yil','oy','hafta')),
  period_start date not null,                -- yil: 1-yanvar, oy: oyning 1-kuni, hafta: dushanba
  title        text not null,
  note         text not null default '',
  target       numeric(16,2),                -- raqamli maqsad (ixtiyoriy)
  current      numeric(16,2),                -- hozirgi qiymat
  unit         text not null default '',
  status       text not null default 'rejada' check (status in ('rejada','jarayonda','bajarildi','toxtatildi')),
  priority     smallint not null default 2 check (priority between 1 and 3),
  due_date     date,
  parent_id    bigint references public.plans(id) on delete set null,
  source       text not null default 'sayt' check (source in ('sayt','chat')),
  done_at      timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists plans_period_idx on public.plans(level, period_start, direction);
create index if not exists plans_parent_idx on public.plans(parent_id);

create table if not exists public.biz_entries (
  id           bigint generated always as identity primary key,
  channel      text not null check (channel in ('kitob_house','uzum','ulgurji')),
  type         text not null check (type in ('kirim','chiqim')),
  amount       numeric(16,2) not null check (amount > 0),
  category     text not null default 'Boshqa',
  note         text not null default '',
  counterparty text not null default '',     -- mijoz yoki yetkazib beruvchi (ixtiyoriy)
  entry_date   date not null default (now() at time zone 'Asia/Tashkent')::date,
  source       text not null default 'sayt' check (source in ('sayt','chat')),
  created_at   timestamptz not null default now()
);
create index if not exists biz_entries_idx on public.biz_entries(channel, entry_date);

alter table public.plans enable row level security;
alter table public.biz_entries enable row level security;
drop policy if exists kh_app on public.plans;
drop policy if exists kh_app on public.biz_entries;
create policy kh_app on public.plans for all to anon using (public.kh_key_ok()) with check (public.kh_key_ok());
create policy kh_app on public.biz_entries for all to anon using (public.kh_key_ok()) with check (public.kh_key_ok());
grant select, insert, update, delete on public.plans, public.biz_entries to anon;
revoke all on public.plans, public.biz_entries from authenticated;

alter table public.sections add column if not exists area text
  check (area is null or area in ('shaxsiy','kitob_house','uzum','ulgurji','blog'));
update public.sections set area = 'kitob_house' where area is null and slug in ('instagram','marketing','sotuv');
update public.sections set area = 'uzum' where area is null and slug = 'uzum';
