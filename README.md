# نواچت

## ساختار
server.js (API و سوکت) | auth.js (ورود) | bot.js (ربات، Polling) | db.js | public/ (index.html, style.css, app.js)

## ساخت ZIP
    zip -r nova-chat.zip nova-chat -x "*/node_modules/*" "*/data/*"

## متغیرهای Railway
| نام | لازم | مقدار |
|---|---|---|
| TELEGRAM_BOT_TOKEN | بله | توکن BotFather |
| OWNER_TELEGRAM_ID | بله | آیدی عددی مالک |
| DATA_DIR | بله | /data |
| OWNER_PHONE | خیر | پیش‌فرض +2480975 |
| PORT | خیر | خود Railway تنظیم می‌کند |

## دیپلوی
1. محتوای پوشه را در یک مخزن GitHub بگذارید و در Railway از آن پروژه بسازید.
2. یک Volume با مسیر /data به سرویس وصل کنید.
3. متغیرها را وارد و از Networking یک دامنه بسازید. فقط یک Replica اجرا کنید.
4. با حساب مالک به ربات /start بدهید، سپس در سایت «راه‌اندازی مالک» را با شماره و کد انجام دهید. بعد از آن مالک با «ورود عادی» وارد می‌شود.

پرداخت خودکار وجود ندارد؛ پول را خودتان دریافت و درخواست را در ربات تایید کنید.
