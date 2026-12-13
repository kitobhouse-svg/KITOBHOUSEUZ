-- Shaxsiy moliya, Kitoblar haqida va Claude xulosalari.
-- Ruxsat boshqa jadvallar kabi: faqat x-kh-key (APP_PASSWORD'dan) bilan.

create table if not exists public.finance_entries (
  id          bigint generated always as identity primary key,
  type        text not null check (type in ('kirim','chiqim')),
  amount      numeric(14,2) not null check (amount > 0),
  category    text not null default 'Boshqa',
  note        text not null default '',
  entry_date  date not null default (now() at time zone 'Asia/Tashkent')::date,
  created_at  timestamptz not null default now()
);
create index if not exists finance_entries_date_idx on public.finance_entries(entry_date desc, id desc);

create table if not exists public.book_notes (
  id           bigint generated always as identity primary key,
  title        text not null,
  author       text not null default '',
  genre        text not null default '',
  rating       int check (rating between 1 and 5),
  status       text not null default 'o''qildi' check (status in ('o''qilmoqda','o''qildi','tashlandi')),
  finished_on  date,
  thoughts     text not null default '',
  quotes       text not null default '',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists book_notes_created_idx on public.book_notes(created_at desc);

create table if not exists public.ai_summaries (
  id          bigint generated always as identity primary key,
  scope       text not null check (scope in ('moliya','kitoblar')),
  period      text not null default '',
  body        text not null,
  model       text not null default '',
  created_at  timestamptz not null default now()
);
create index if not exists ai_summaries_scope_idx on public.ai_summaries(scope, created_at desc);

alter table public.finance_entries enable row level security;
alter table public.book_notes      enable row level security;
alter table public.ai_summaries    enable row level security;

create policy kh_app on public.finance_entries for all to anon using (public.kh_key_ok()) with check (public.kh_key_ok());
create policy kh_app on public.book_notes      for all to anon using (public.kh_key_ok()) with check (public.kh_key_ok());
create policy kh_app on public.ai_summaries    for all to anon using (public.kh_key_ok()) with check (public.kh_key_ok());

grant select, insert, update, delete on public.finance_entries, public.book_notes, public.ai_summaries to anon;
revoke all on public.finance_entries, public.book_notes, public.ai_summaries from authenticated;
