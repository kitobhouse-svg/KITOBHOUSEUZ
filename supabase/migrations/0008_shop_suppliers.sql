-- Offline do'kon: yetkazib beruvchilar (postavshiklar) va ular bilan hisob-kitob.
-- Shaxsiy moliyadan (fin_*) va do'kon xarajatlaridan (shop_expenses) alohida.
-- Qarz = boshlang'ich qarz + nasiyaga xaridlar − to'lovlar − qaytarilgan tovar.
-- Ruxsat boshqa jadvallar kabi: faqat x-kh-key (APP_PASSWORD'dan) bilan.

create table if not exists public.shop_suppliers (
  id              bigint generated always as identity primary key,
  shop_id         text not null default '5eda3e5f-1674-4fb0-8ff3-de95edb080ba', -- Store Kitobhouse (Billz)
  name            text not null check (length(trim(name)) > 0),
  phone           text not null default '',
  note            text not null default '',
  pay_terms_days  int check (pay_terms_days is null or pay_terms_days between 0 and 365), -- odatiy to'lov muddati (kun)
  is_active       boolean not null default true,
  created_at      timestamptz not null default now()
);
create unique index if not exists shop_suppliers_shop_name_uq on public.shop_suppliers(shop_id, lower(trim(name)));

create table if not exists public.shop_supplier_txns (
  id           bigint generated always as identity primary key,
  supplier_id  bigint not null references public.shop_suppliers(id) on delete cascade,
  kind         text not null check (kind in ('boshlangich','xarid','tolov','qaytarish')),
  txn_date     date not null default (now() at time zone 'Asia/Tashkent')::date,
  amount       numeric(14,2) not null check (amount > 0),
  due_date     date,                                -- faqat xarid / boshlang'ich: qachongacha to'lash kerak
  method       text not null default '',            -- to'lov: naqd | karta | bank | boshqa
  note         text not null default '',            -- nima olindi / izoh
  source       text not null default 'sayt' check (source in ('sayt','chat','telegram')),
  created_at   timestamptz not null default now()
);
create index if not exists shop_supplier_txns_sup_idx on public.shop_supplier_txns(supplier_id, txn_date, id);
create index if not exists shop_supplier_txns_date_idx on public.shop_supplier_txns(txn_date desc);

-- Har bir yetkazib beruvchi bo'yicha qoldiq qarz (chat va hisobot uchun qulay).
create or replace view public.shop_supplier_balances with (security_invoker = true) as
select s.id, s.shop_id, s.name, s.phone, s.pay_terms_days, s.is_active,
  coalesce(sum(t.amount) filter (where t.kind in ('boshlangich','xarid')), 0)
    - coalesce(sum(t.amount) filter (where t.kind in ('tolov','qaytarish')), 0) as debt,
  coalesce(sum(t.amount) filter (where t.kind = 'xarid'), 0) as purchased,
  coalesce(sum(t.amount) filter (where t.kind = 'tolov'), 0) as paid,
  max(t.txn_date) filter (where t.kind = 'xarid') as last_purchase,
  max(t.txn_date) filter (where t.kind = 'tolov') as last_payment
from public.shop_suppliers s
left join public.shop_supplier_txns t on t.supplier_id = s.id
group by s.id;

alter table public.shop_suppliers enable row level security;
alter table public.shop_supplier_txns enable row level security;
create policy kh_app on public.shop_suppliers for all to anon using (public.kh_key_ok()) with check (public.kh_key_ok());
create policy kh_app on public.shop_supplier_txns for all to anon using (public.kh_key_ok()) with check (public.kh_key_ok());
grant select, insert, update, delete on public.shop_suppliers, public.shop_supplier_txns to anon;
grant select on public.shop_supplier_balances to anon;
revoke all on public.shop_suppliers, public.shop_supplier_txns, public.shop_supplier_balances from authenticated;
