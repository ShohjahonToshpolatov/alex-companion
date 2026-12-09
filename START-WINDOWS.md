# Alex Companion — Windows

1. Node.js 22 yoki 24 LTS va Docker Desktop o‘rnating. Docker Desktop ishga tushgan bo‘lsin.
2. ZIP’ni Extract All orqali, masalan, `C:\Projects` papkasiga oching.
3. PowerShell’da `alex-companion` papkasiga kiring va quyidagilarni bajaring.

```powershell
docker compose up -d --wait
cd backend
Copy-Item .env.example .env
notepad .env
```

`backend/.env` ichida `AI_PROVIDER=gemini` qatorini qoldiring. Google AI Studio’dan olgan yangi kalitingizni `GEMINI_API_KEY=` dan keyin yozing. Yangiliklar uchun `NEWS_API_KEY=` qiymatini NewsAPI’dan oling. Kalitlarni GitHub’ga qo‘ymang.

- Gemini kaliti: https://aistudio.google.com/apikey
- NewsAPI kaliti: https://newsapi.org/register

Birinchi PowerShell oynasida, `backend` ichida:

```powershell
npm.cmd ci
npm.cmd run db:deploy
npm.cmd run db:seed
npm.cmd test
npm.cmd run dev
```

Ikkinchi PowerShell oynasini `alex-companion` papkasida oching:

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Ikkala oynani ochiq qoldiring. Brauzerda http://localhost:3000 ni oching.

## Tekshirish va topshirish

- Chatga “My dog is called Rex” deb yozing. Javob kelgach sahifani yangilang va “What’s my dog’s name?” deb so‘rang.
- “Great, thanks!” deb yozing. Kayfiyat sababi, hikoya tugmasi va yangilik manbasini tekshiring.
- Preferences’da uslub, feedback va Reset adaptation ishlashini tekshiring.
- To‘liq ssenariy `docs/REVIEW.md` da. Ishlayotgan ilovadan skrinshotlar oling.
- So‘ng kodni GitHub’ga joylang. `.env`, kalitlar, `node_modules` va `dist` yuklanmasin. Topshirishdan oldin shaxsiy ma’lumotlardan tozalangan AI tarixini `docs/ai-history/` ga qo‘shing.
