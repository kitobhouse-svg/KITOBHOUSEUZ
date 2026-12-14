-- Xodimlar: har biri o'z logini va paroli bilan kiradi, faqat ega ruxsat bergan bo'limlarni ko'radi.
-- Parol faqat xesh ko'rinishida saqlanadi (PBKDF2-SHA256, tuz bilan). Ega o'zi sozlamalardan qo'shadi.
-- session_version oshirilsa (o'chirib qo'yish, parolni almashtirish) xodimning barcha eski kirishlari bekor bo'ladi.

create table if not exists public.staff_users (
  id               bigint generated always as identity primary key,
  name             text not null check (length(trim(name)) > 0),
  login            text not null check (login ~ '^[a-z0-9._-]{3,32}$'),
  pass_hash        text not null,
  sections         text[] not null default '{}',
  is_active        boolean not null default true,
  session_version  int not null default 1,
  failed_count     int not null default 0,
  locked_until     timestamptz,
  last_login_at    timestamptz,
  created_at       timestamptz not null default now()
);
create unique index if not exists staff_users_login_uq on public.staff_users(lower(login));

alter table public.staff_users enable row level security;
create policy kh_app on public.staff_users for all to anon using (public.kh_key_ok()) with check (public.kh_key_ok());
grant select, insert, update, delete on public.staff_users to anon;
revoke all on public.staff_users from authenticated;

-- Kim yozdi: xodim bo'lsa uning ismi va id'si, ega (sayt yoki chat) bo'lsa bo'sh.
alter table public.shop_expenses
  add column if not exists created_by text,
  add column if not exists staff_id bigint references public.staff_users(id) on delete set null;
alter table public.shop_supplier_txns
  add column if not exists created_by text,
  add column if not exists staff_id bigint references public.staff_users(id) on delete set null;
