# Kitobhouse

Kitob House do'konining ichki boshqaruv platformasi.

- **Bo'limlar:** Instagram postlar, Marketing, Sotuv, Rejalar. Yangi bo'limni Sozlamalar sahifasidan istalgan payt qo'shish mumkin.
- **Telegram bot:** tayyor post (rasm + matn) egasiga bitta fayl qilib yuboriladi.
- **Stack:** Next.js 15 (Vercel), Supabase (supabase-js, faqat serverda), Telegram Bot API (webhook).

## Muhit o'zgaruvchilari (Vercel)

| Nomi | Nima |
|---|---|
| `SUPABASE_URL` | Supabase loyiha manzili |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase publishable kaliti (faqat serverda ishlatiladi) |
| `APP_PASSWORD` | Platformaga kirish paroli |
| `TELEGRAM_BOT_TOKEN` | BotFather bergan token |

## Post qanday yuboriladi

1. `items` jadvaliga yozuv qo'shiladi (Instagram bo'limiga), `telegram_status = 'queued'`.
2. Bazadagi trigger `/api/telegram/flush` manzilini chaqiradi.
3. Bot postni egaga yuboradi: rasm bo'lsa rasm fayl (matn bilan), bo'lmasa `.txt` fayl.

Platformadagi «Telegramga yuborish» tugmasi va botdagi `/yubor <raqam>` buyrug'i ham shu ishni qiladi.

## Bot buyruqlari

- `/start` — ulash (Sozlamalar sahifasidagi havola orqali)
- `/postlar` — oxirgi postlar
- `/yubor 12` — 12-postni fayl qilib yuborish

## Xavfsizlik

Jadvallarda RLS yoqilgan. Publishable kalit bilan hech narsa o'qib bo'lmaydi: server har so'rovga
`APP_PASSWORD`'dan hosil qilingan `x-kh-key` sarlavhasini qo'shadi, baza esa uning xeshini tekshiradi.
Kalit birinchi kirishda bog'lanadi. Parolni o'zgartirsangiz, bazada `delete from private.app_key;` qiling va qayta kiring.
