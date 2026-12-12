-- Uzum Market e'lonlari (kartochkalari) uchun bo'lim turi va bo'lim
alter table public.sections drop constraint if exists sections_kind_check;
alter table public.sections add constraint sections_kind_check
  check (kind in ('instagram','notes','sales','plans','uzum'));

insert into public.sections (slug, title, icon, description, kind, sort) values
  ('uzum', 'Uzum e''lonlari', '🛒', 'Uzum Market uchun tayyor kitob kartochkalari: nomi, xususiyatlari, tavsifi va rasmlari. Tayyor kartochka Telegramga fayl qilib yuboriladi.', 'uzum', 50)
on conflict (slug) do nothing;
