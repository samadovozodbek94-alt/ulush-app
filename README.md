# Ulush 16.0

Uy sheriklari uchun umumiy va shaxsiy hisob. 15-dekabr 2026.

## Ulush 15 dan yangilash

1. Avval ulush-main-db uchun Cloudflare D1 Console oynasida `/bookmark` buyrug‘ini bajaring va chiqqan belgini o‘zingizda saqlang. Bu vaqtinchalik tiklash nuqtasi. Alohida SQL nusxa ham oling. 15-versiyaning JSON fayliga ishonmang. Mavjud ikki Worker versiya raqamini yozib oling.
2. Sayt va bot bir xil GitHub loyihasiga ulangan bo‘lishi kerak. GitHub’da joriy main nusxasini saqlang. Bu kod Ulush 15 tarqatmasiga asoslangan. Keyingi mustaqil tahrirlaringiz bo‘lsa, farqlarni birlashtiring.
3. Yangilash ZIP faylini oching. GitHub’da ulush-app loyihasining asosiy oynasida Add file → Upload files orqali ichidagi fayllar va bot papkasini birgalikda yuklang. ZIP faylining o‘zini yuklamang. O‘zgarishlarni ko‘rib, main ga bitta commit qiling. Yangilash paytida xarajat kiritishni to‘xtatib turing.
4. Cloudflare’da ulush va aged-term-fe78ulush-telegram-bot uchun Deployments oynasida shu commit bo‘yicha Build → Ready ko‘ring. Bittasi yangilanmasa, Settings → Builds ichida main va fayl yo‘llari filtrini tekshiring. Sozlamalar, maxfiy qiymatlar, webhook va D1 bog‘lanishlarini o‘chirmang.
5. Telefonlarda ilovani qayta oching. Kirish va sozlamalar sahifasida Ulush 16.0 ko‘rinadi. Bot serverining bosh sahifasi ham Ulush 16.0 deb javob beradi. Telegramda /balans va /hisobot ni eski summalar bilan solishtiring.
6. Sozlamalar → Tiklash kodini olish orqali bir martalik kodni saqlang. PIN o‘zgarsa yoki kod ishlatilsa, yana yangi kod kerak. Kodni faqat o‘zingizda saqlang.
7. Sozlamalardan umumiy, Shaxsiy bo‘limidan shaxsiy JSON faylini yuklang. Fayllarni o‘zingizda tekshiring. Tiklash sinovi uchun haqiqiy uydan foydalanmang. Umumiy import hisob, to‘lovlar, mahsulotlar va arxivni almashtiradi.

Xato yuz bersa, yozuv kiritishni vaqtincha to‘xtating. Oldingi Git commitni qaytaring yoki ikkala Worker uchun oldingi versiyani tanlang. Baza o‘zgarishsiz qoladi. D1 vaqtini ortga qaytarish keyingi barcha uy yozuvlarini bekor qilishi mumkin. Buni kodni qaytarish uchun ishlatmang.

## Texnik tuzilma

Node.js 24. Loyiha ildizida `npm ci`, keyin `npm test`. Testlar vaqtinchalik SQLite bazasi va sun’iy Telegram javoblari bilan ishlaydi. Yetkazishdagi uzilish tekshirilganda ikkita «Hisobot qayta yuboriladi» xabari kutiladi.

| Worker | Build | D1 va xizmat |
|---|---|---|
| ulush | npm run build | DB → ulush-main-db, BOT → aged-term-fe78ulush-telegram-bot |
| aged-term-fe78ulush-telegram-bot | bot ichidan npm --prefix .. ci && npm --prefix .. run build | MAIN → ulush-main-db |

Deploy buyrug‘i `npx wrangler deploy`. Har bir Worker o‘z wrangler.jsonc faylidan foydalanadi. Bot uchun TG_BRIDGE_SECRET, ULUSH_RELAY_KEY, BOT_TOKEN yoki UlushHisobBot saqlanadi. Cron har 5 daqiqada ishlaydi. Eski bot15.mjs fayli va /api/v14 yo‘li avvalgi loyihaga moslik uchun saqlangan.

Mavjud 15 bazasi uchun qo‘lda SQL migratsiya kerak emas. Faqat yangi bo‘sh baza uchun drizzle/0000_shared.sql va drizzle/0001_homes.sql bir martadan ketma-ket qo‘llanadi. Avvaldan ishlayotgan bazada bu fayllarni qayta bajarmang. Mavjud D1 jadval va yozuvlari saqlanadi. Yangi holatlar members, routes va deliveries ichida saqlanadi.

## Audit bo‘yicha o‘zgarishlar

1. JSON to‘g‘ri kodlanadi. Umumiy va shaxsiy fayllar nomlari ajratildi. Eski [object Object] ichidan ma’lumot tiklab bo‘lmaydi.
2. Admin Telegramdan uzilsa, uy guruhi ham uziladi. Oldingi navbatda uzilgan qabul qiluvchilarga yuborish bekor qilinadi. Telegramga allaqachon yuborilgan xabar qaytarilmaydi.
3. Oddiy xarajat matni 10 daqiqalik tasdiq kutadi. Oxirgi so‘rov amal qiladi. /bekor bekor qiladi. «shaxsiy taksi 25000» darhol shaxsiyga, «/xarajat Non 12000» darhol umumiyga yoziladi.
4. To‘lov qolganda xarid o‘chirish, tahrirlash va shaxsiyga ko‘chirishda balanslar ko‘rsatiladi. Haqiqiy to‘lov avtomatik o‘chmaydi. Xaridsiz, faqat to‘lovli davrni ham yopish mumkin.
5. Chiqarilgan sherikning hisobida yangi qoldiq paydo qiladigan o‘zgarish rad etiladi.
6. Umumiy nusxa bir uy ichida doimiy profil identifikatori bilan moslanadi. Yangi sheriklar saqlanadi. Shaxsiy import faqat o‘sha profilning yetishmagan yozuvlarini qo‘shadi.
7. Davr va sheriklar o‘zgarmaganda parallel qo‘shish uch urinishgacha takrorlanadi. Zid tahrirda foydalanuvchi formasi saqlanadi. Eski davr xaridi yangi davrga avtomatik o‘tmaydi.
8. Sherik chiqarilganda to‘xtatilgan taklif o‘chiq qoladi.
9. Joriy hisob davri va dushanba–yakshanba bo‘yicha hisobot farqlanadi.
10. Katalogdagi mahsulot yangi oddiy xarid va botda ham mahsulot sifatida saqlanadi. Eski erkin izohlar o‘zgarmaydi.
11. Jadvallari bor bo‘sh bazada birinchi uy yaratish ishlaydi.
12. Faol oynada har 6 soniyada versiya tekshiriladi. O‘zgarmagan ma’lumot, arxiv va shaxsiy hisob qayta yuborilmaydi.
13. Oldindan olingan bir martalik tiklash kodi va mavjud PIN orqali yangi kalit olinadi. Avvalgi sayt kaliti va sessiyalar bekor qilinadi. Kirish kaliti ham, tiklash kodi ham yo‘qolsa, avtomatik kirish yo‘q.
14. Telegram yetkazish holati admin sozlamalarida ko‘rinadi. Navbat 24 soat qayta urinadi. Yakuniy holat 30 kun saqlanadi, oxirgi 24 tasi ko‘rsatiladi. Telegram xabarni qabul qilgani o‘qilganini bildirmaydi. Tarmoq uzilishida xabar ikki marta yetishi ehtimoli qoladi.
