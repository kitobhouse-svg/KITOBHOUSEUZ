-- Shaxsiy moliya: professional tizim.
-- Hisoblar (naqd, karta, valyuta), toifalar daraxti, o'tkazmalar, oylik byudjet,
-- jamg'arma maqsadlari, qarzlar, doimiy to'lovlar/daromadlar va haftalik qoldiq tekshiruvi.
-- Faqat qo'shimcha o'zgarishlar: mavjud finance_entries yozuvlari saqlanadi.

-- 1) Hisoblar --------------------------------------------------------------
create table if not exists public.fin_accounts (
  id               bigint generated always as identity primary key,
  name             text not null unique,
  kind             text not null default 'karta' check (kind in ('naqd','karta','bank','elektron','jamgarma','boshqa')),
  currency         text not null default 'UZS' check (currency in ('UZS','USD')),
  opening_balance  numeric(16,2) not null default 0,
  opening_date     date not null default (now() at time zone 'Asia/Tashkent')::date,
  icon             text not null default '💳',
  is_archived      boolean not null default false,
  sort             int not null default 100,
  note             text not null default '',
  created_at       timestamptz not null default now()
);

-- 2) Toifalar daraxti -------------------------------------------------------
-- need: zarur (majburiy), ixtiyoriy (xohish), biznes (do'kon bilan bog'liq, shaxsiy tahlildan ajratiladi)
create table if not exists public.fin_categories (
  id          bigint generated always as identity primary key,
  type        text not null check (type in ('kirim','chiqim')),
  name        text not null,
  parent_id   bigint references public.fin_categories(id) on delete set null,
  need        text check (need in ('zarur','ixtiyoriy','biznes')),
  icon        text not null default '',
  sort        int not null default 100,
  is_archived boolean not null default false,
  created_at  timestamptz not null default now(),
  unique (type, name)
);

-- 3) Yozuvlarga hisob va manba -------------------------------------------
alter table public.finance_entries add column if not exists account_id bigint references public.fin_accounts(id) on delete set null;
alter table public.finance_entries add column if not exists source text not null default 'sayt';
alter table public.finance_entries add column if not exists recurring_id bigint;
do $$ begin
  alter table public.finance_entries add constraint finance_entries_source_chk check (source in ('sayt','chat','doimiy','tuzatish'));
exception when duplicate_object then null; end $$;
create index if not exists finance_entries_account_idx on public.finance_entries(account_id, entry_date desc);
create index if not exists finance_entries_cat_idx on public.finance_entries(category, entry_date desc);

-- 4) Hisoblar orasida o'tkazma (kirim ham, chiqim ham emas) ----------------
-- to_amount: valyuta almashtirishda boshqa hisobga tushgan summa (masalan 1 280 000 so'm -> 100 $)
create table if not exists public.fin_transfers (
  id               bigint generated always as identity primary key,
  from_account_id  bigint not null references public.fin_accounts(id),
  to_account_id    bigint not null references public.fin_accounts(id),
  amount           numeric(16,2) not null check (amount > 0),
  to_amount        numeric(16,2) check (to_amount > 0),
  transfer_date    date not null default (now() at time zone 'Asia/Tashkent')::date,
  note             text not null default '',
  source           text not null default 'sayt',
  created_at       timestamptz not null default now(),
  check (from_account_id <> to_account_id)
);

-- 5) Oylik byudjet (toifa yoki toifa guruhi nomi bo'yicha) ----------------
create table if not exists public.fin_budgets (
  id          bigint generated always as identity primary key,
  month       date not null check (extract(day from month) = 1),
  category    text not null,
  amount      numeric(16,2) not null check (amount >= 0),
  created_at  timestamptz not null default now(),
  unique (month, category)
);

-- 6) Jamg'arma maqsadlari (pul hisobda qoladi, maqsadga "ajratiladi") ------
create table if not exists public.fin_goals (
  id             bigint generated always as identity primary key,
  name           text not null,
  icon           text not null default '🎯',
  target_amount  numeric(16,2) not null check (target_amount > 0),
  currency       text not null default 'UZS' check (currency in ('UZS','USD')),
  target_date    date,
  priority       int not null default 2 check (priority between 1 and 3),
  status         text not null default 'faol' check (status in ('faol','bajarildi','toxtatildi')),
  note           text not null default '',
  created_at     timestamptz not null default now()
);
create table if not exists public.fin_goal_contributions (
  id             bigint generated always as identity primary key,
  goal_id        bigint not null references public.fin_goals(id) on delete cascade,
  amount         numeric(16,2) not null check (amount <> 0),
  contrib_date   date not null default (now() at time zone 'Asia/Tashkent')::date,
  note           text not null default '',
  created_at     timestamptz not null default now()
);

-- 7) Qarzlar ---------------------------------------------------------------
-- kind: 'oldim' = men qarzdorman, 'berdim' = menga qarzdor
-- account_id berilsa, qarz olingan/berilgan pul shu hisob qoldig'iga ta'sir qiladi.
create table if not exists public.fin_debts (
  id           bigint generated always as identity primary key,
  kind         text not null check (kind in ('oldim','berdim')),
  person       text not null,
  amount       numeric(16,2) not null check (amount > 0),
  currency     text not null default 'UZS' check (currency in ('UZS','USD')),
  account_id   bigint references public.fin_accounts(id) on delete set null,
  start_date   date not null default (now() at time zone 'Asia/Tashkent')::date,
  due_date     date,
  note         text not null default '',
  closed_at    date,
  created_at   timestamptz not null default now()
);
create table if not exists public.fin_debt_payments (
  id           bigint generated always as identity primary key,
  debt_id      bigint not null references public.fin_debts(id) on delete cascade,
  amount       numeric(16,2) not null check (amount > 0),
  pay_date     date not null default (now() at time zone 'Asia/Tashkent')::date,
  account_id   bigint references public.fin_accounts(id) on delete set null,
  note         text not null default '',
  created_at   timestamptz not null default now()
);

-- 8) Doimiy to'lovlar va daromadlar ---------------------------------------
create table if not exists public.fin_recurring (
  id           bigint generated always as identity primary key,
  name         text not null,
  type         text not null default 'chiqim' check (type in ('kirim','chiqim')),
  amount       numeric(16,2) not null check (amount > 0),
  category     text not null default 'Boshqa',
  account_id   bigint references public.fin_accounts(id) on delete set null,
  frequency    text not null default 'oylik' check (frequency in ('haftalik','oylik','choraklik','yillik')),
  next_date    date not null,
  is_active    boolean not null default true,
  note         text not null default '',
  created_at   timestamptz not null default now()
);
do $$ begin
  alter table public.finance_entries add constraint finance_entries_recurring_fk foreign key (recurring_id) references public.fin_recurring(id) on delete set null;
exception when duplicate_object then null; end $$;

-- 9) Qoldiq tekshiruvi (haftalik: hisobdagi haqiqiy pul) -------------------
create table if not exists public.fin_balance_checks (
  id               bigint generated always as identity primary key,
  account_id       bigint not null references public.fin_accounts(id) on delete cascade,
  checked_on       date not null default (now() at time zone 'Asia/Tashkent')::date,
  actual_balance   numeric(16,2) not null,
  expected_balance numeric(16,2),
  note             text not null default '',
  created_at       timestamptz not null default now()
);

-- 10) Ko'rinishlar (RLS chaqiruvchi huquqi bilan ishlaydi) ------------------
create or replace view public.fin_account_balances with (security_invoker = true) as
select a.*,
  a.opening_balance
  + coalesce((select sum(case when e.type = 'kirim' then e.amount else -e.amount end) from public.finance_entries e where e.account_id = a.id), 0)
  + coalesce((select sum(coalesce(t.to_amount, t.amount)) from public.fin_transfers t where t.to_account_id = a.id), 0)
  - coalesce((select sum(t.amount) from public.fin_transfers t where t.from_account_id = a.id), 0)
  + coalesce((select sum(case when d.kind = 'oldim' then d.amount else -d.amount end) from public.fin_debts d where d.account_id = a.id), 0)
  + coalesce((select sum(case when d.kind = 'oldim' then -p.amount else p.amount end)
              from public.fin_debt_payments p join public.fin_debts d on d.id = p.debt_id where p.account_id = a.id), 0)
  as balance,
  (select max(c.checked_on) from public.fin_balance_checks c where c.account_id = a.id) as last_checked_on
from public.fin_accounts a;

create or replace view public.fin_goal_progress with (security_invoker = true) as
select g.*,
  coalesce((select sum(c.amount) from public.fin_goal_contributions c where c.goal_id = g.id), 0) as saved
from public.fin_goals g;

create or replace view public.fin_debt_status with (security_invoker = true) as
select d.*,
  coalesce((select sum(p.amount) from public.fin_debt_payments p where p.debt_id = d.id), 0) as paid,
  d.amount - coalesce((select sum(p.amount) from public.fin_debt_payments p where p.debt_id = d.id), 0) as remaining
from public.fin_debts d;

-- 11) Ruxsatlar: boshqa jadvallar kabi faqat x-kh-key bilan ---------------
do $$
declare t text;
begin
  foreach t in array array['fin_accounts','fin_categories','fin_transfers','fin_budgets','fin_goals','fin_goal_contributions',
                           'fin_debts','fin_debt_payments','fin_recurring','fin_balance_checks']
  loop
    execute format('alter table public.%I enable row level security', t);
    begin
      execute format('create policy kh_app on public.%I for all to anon using (public.kh_key_ok()) with check (public.kh_key_ok())', t);
    exception when duplicate_object then null; end;
    execute format('grant select, insert, update, delete on public.%I to anon', t);
    execute format('revoke all on public.%I from authenticated', t);
  end loop;
end $$;
grant select on public.fin_account_balances, public.fin_goal_progress, public.fin_debt_status to anon;
revoke all on public.fin_account_balances, public.fin_goal_progress, public.fin_debt_status from authenticated;

-- 12) Boshlang'ich ma'lumotlar ----------------------------------------------
insert into public.fin_accounts (name, kind, currency, icon, sort) values
  ('Naqd pul', 'naqd', 'UZS', '💵', 10),
  ('Karta', 'karta', 'UZS', '💳', 20)
on conflict (name) do nothing;

-- Chiqim guruhlari va ichki toifalar
with g(name, need, icon, sort) as (values
  ('Uy-joy', 'zarur', '🏠', 10),
  ('Oziq-ovqat', 'zarur', '🛒', 20),
  ('Transport', 'zarur', '🚕', 30),
  ('Sog''liq', 'zarur', '💊', 40),
  ('Oila va bolalar', 'zarur', '👨‍👩‍👧', 50),
  ('Moliyaviy xarajatlar', 'zarur', '🏦', 60),
  ('Kiyim va parvarish', 'ixtiyoriy', '👕', 70),
  ('Ta''lim va rivojlanish', 'ixtiyoriy', '📚', 80),
  ('Dam olish va ko''ngilochar', 'ixtiyoriy', '🎬', 90),
  ('Marosim, sovg''a va xayriya', 'ixtiyoriy', '🎁', 100),
  ('Biznes (Kitob House)', 'biznes', '🏪', 110),
  ('Boshqa', 'ixtiyoriy', '📦', 200)
)
insert into public.fin_categories (type, name, need, icon, sort)
select 'chiqim', name, need, icon, sort from g
on conflict (type, name) do nothing;

with c(parent, name, need, sort) as (values
  ('Uy-joy', 'Ijara', 'zarur', 1),
  ('Uy-joy', 'Kommunal to''lovlar', 'zarur', 2),
  ('Uy-joy', 'Internet va aloqa', 'zarur', 3),
  ('Uy-joy', 'Uy jihozlari va ta''mir', 'ixtiyoriy', 4),
  ('Oziq-ovqat', 'Bozor va supermarket', 'zarur', 1),
  ('Oziq-ovqat', 'Tushlik', 'zarur', 2),
  ('Oziq-ovqat', 'Kafe va restoran', 'ixtiyoriy', 3),
  ('Transport', 'Taksi', 'zarur', 1),
  ('Transport', 'Yoqilg''i', 'zarur', 2),
  ('Transport', 'Jamoat transporti', 'zarur', 3),
  ('Transport', 'Avtomobil xizmati', 'zarur', 4),
  ('Sog''liq', 'Dori-darmon', 'zarur', 1),
  ('Sog''liq', 'Shifokor va tahlil', 'zarur', 2),
  ('Sog''liq', 'Sport', 'ixtiyoriy', 3),
  ('Oila va bolalar', 'Oilaga yordam', 'zarur', 1),
  ('Oila va bolalar', 'Bolalar', 'zarur', 2),
  ('Moliyaviy xarajatlar', 'Kredit foizi', 'zarur', 1),
  ('Moliyaviy xarajatlar', 'Bank komissiyasi', 'zarur', 2),
  ('Moliyaviy xarajatlar', 'Soliq va jarima', 'zarur', 3),
  ('Kiyim va parvarish', 'Kiyim-kechak', 'ixtiyoriy', 1),
  ('Kiyim va parvarish', 'Go''zallik va parvarish', 'ixtiyoriy', 2),
  ('Ta''lim va rivojlanish', 'Kitob va kurslar', 'ixtiyoriy', 1),
  ('Ta''lim va rivojlanish', 'Obunalar', 'ixtiyoriy', 2),
  ('Dam olish va ko''ngilochar', 'Ko''ngilochar', 'ixtiyoriy', 1),
  ('Dam olish va ko''ngilochar', 'Sayohat', 'ixtiyoriy', 2),
  ('Marosim, sovg''a va xayriya', 'To''y va marosimlar', 'ixtiyoriy', 1),
  ('Marosim, sovg''a va xayriya', 'Sovg''alar', 'ixtiyoriy', 2),
  ('Marosim, sovg''a va xayriya', 'Xayriya va sadaqa', 'ixtiyoriy', 3),
  ('Biznes (Kitob House)', 'Do''kon uchun xarid', 'biznes', 1),
  ('Biznes (Kitob House)', 'Do''kon boshqa xarajati', 'biznes', 2)
)
insert into public.fin_categories (type, name, parent_id, need, sort)
select 'chiqim', c.name, p.id, c.need, c.sort from c join public.fin_categories p on p.type = 'chiqim' and p.name = c.parent
on conflict (type, name) do nothing;

-- Kirim guruhlari va ichki toifalar
with g(name, icon, sort) as (values
  ('Asosiy daromad', '💼', 10),
  ('Qo''shimcha daromad', '➕', 20),
  ('Boshqa', '📦', 200)
)
insert into public.fin_categories (type, name, icon, sort)
select 'kirim', name, icon, sort from g
on conflict (type, name) do nothing;

with c(parent, name, sort) as (values
  ('Asosiy daromad', 'Do''kondan olingan pul', 1),
  ('Asosiy daromad', 'Ish haqi', 2),
  ('Asosiy daromad', 'Marketing xizmati', 3),
  ('Qo''shimcha daromad', 'Bir martalik ish', 1),
  ('Qo''shimcha daromad', 'Sovg''a va yordam', 2),
  ('Qo''shimcha daromad', 'Keshbek va foiz', 3),
  ('Qo''shimcha daromad', 'Buyum sotildi', 4)
)
insert into public.fin_categories (type, name, parent_id, sort)
select 'kirim', c.name, p.id, c.sort from c join public.fin_categories p on p.type = 'kirim' and p.name = c.parent
on conflict (type, name) do nothing;
