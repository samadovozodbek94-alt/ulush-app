# Ulush 15

Uy sheriklarining umumiy va shaxsiy xarajatlari uchun React ilovasi va Telegram boti.

## Ishga tayyorlash

Node.js 24 bilan loyiha papkasida `npm ci`, so‘ng `npm test` buyrug‘ini bajaring. Sinovlar vaqtinchalik SQLite bazasidan foydalanadi.

`npm run build` ikkala Worker kodini yig‘adi.

| Worker | Kirish fayli | Yig‘ilgan fayl | Bog‘lanishlar |
|---|---|---|---|
| ulush | worker.mjs | dist/server/index.js | DB → ulush-main-db, BOT → aged-term-fe78ulush-telegram-bot |
| aged-term-fe78ulush-telegram-bot | bot15.mjs | dist/bot.js | MAIN → ulush-main-db |

Bot uchun Cloudflare Secrets ichida TG_BRIDGE_SECRET, ULUSH_RELAY_KEY va BOT_TOKEN yoki UlushHisobBot ishlatiladi. Cron jadvali `*/5 * * * *`.

## Kod tuzilishi

- main.jsx, app.jsx, art.jsx, install.jsx va app.css — interfeys
- core.mjs, homes.mjs, stats.mjs — hisob-kitoblar va D1 amallari
- bot.mjs, bot15.mjs — Telegram
- pwa — telefon uchun belgilar va ilova sozlamalari
- drizzle — jadval tuzilmasi. Ishlayotgan bazada qayta bajarmang.

Bu manba kodi nusxasi. Haqiqiy ma’lumotlar, tokenlar va avtomatik deploy sozlamalari kiritilmagan. Cloudflare bilan ulashda avval mavjud bog‘lanishlar va jadvalni tekshiring.
Ulush 15 — GitHub va Cloudflare integratsiyasi.
