-- Moliya: sodda toifalar (Ilhom so'rovi, 2026-12-14). Faqat ma'lumot o'zgarishi, hech narsa o'chirilmaydi.
-- Eski toifalar is_archived = true bo'ladi (qaytarish: update fin_categories set is_archived = false).
update fin_categories set is_archived = true;
update fin_categories set parent_id = null, is_archived = false, sort = 4, icon = '🚕' where type = 'chiqim' and name = 'Taksi';
insert into fin_categories (type, name, parent_id, need, icon, sort, is_archived) values
 ('chiqim', 'Ro''zg''or', null, 'zarur', '🛒', 1, false),
 ('chiqim', 'Kiyim', null, 'ixtiyoriy', '👕', 2, false),
 ('chiqim', 'Sog''liq va dam olish', null, 'zarur', '🩺', 3, false),
 ('kirim', 'Oylik', null, null, '💼', 1, false),
 ('kirim', 'Biznesdan', null, null, '🏪', 2, false),
 ('kirim', 'Qarz', null, null, '🤝', 3, false)
on conflict (type, name) do update set parent_id = null, is_archived = false, sort = excluded.sort, icon = excluded.icon;
