-- Offline do'kon xarajatlari (biznes). Shaxsiy moliyadan (finance_entries) alohida.
-- Ruxsat boshqa jadvallar kabi: faqat x-kh-key (APP_PASSWORD'dan) bilan.

create table if not exists public.shop_expenses (
  id            bigint generated always as identity primary key,
  shop_id       text not null default '',          -- Billz do'kon id ('' = aniq do'konga bog'lanmagan)
  shop_name     text not null default '',
  expense_date  date not null default (now() at time zone 'Asia/Tashkent')::date,
  amount        numeric(14,2) not null check (amount > 0),
  category      text not null default 'Boshqa',
  note          text not null default '',          -- nima uchun
  source        text not null default 'sayt' check (source in ('sayt','chat','telegram')),
  created_at    timestamptz not null default now()
);
create index if not exists shop_expenses_shop_date_idx on public.shop_expenses(shop_id, expense_date desc, id desc);

alter table public.shop_expenses enable row level security;
create policy kh_app on public.shop_expenses for all to anon using (public.kh_key_ok()) with check (public.kh_key_ok());
grant select, insert, update, delete on public.shop_expenses to anon;
revoke all on public.shop_expenses from authenticated;
