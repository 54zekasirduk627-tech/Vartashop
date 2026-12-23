# VartaShop — дропшипінг-магазин (React + Tailwind CSS + Lucide)

Інтернет-магазин тактичної амуніції, чоловічого й жіночого одягу та товарів для дому, зроблений для роботи за схемою дропшипінгу.
Mobile-first, українська мова. Дані зберігаються в LocalStorage (окремі таблиці) і готові до переходу на Supabase.

## Каталог з BuyMe (автосинхронізація)

Джерело — ваш експорт у кабінеті BuyMe («Мої експорти», тип **Prom ua**, ціна **«Дроп ціна товару»**):
`https://export.buymeua.shop/export-config?config_id=2664`.

`scripts/sync_buyme_feed.py` завантажує фід (близько 100 МБ, ~5 500 товарів, ~20 000 розмірів) і збирає:
- `public/data/catalog.json` — легкий список товарів у наявності (~1,8 МБ, ~290 КБ стиснутим), до 10 фото на товар;
- `public/data/d/<id>.json` — опис і характеристики; сайт підвантажує їх лише при відкритті товару.

Фото беруться з CDN BuyMe: у каталозі легкі мініатюри (`-simple-product-small`, ~20 КБ), у картці — великі (`-simple-product-large`).

**Автоматично кожні 3 години** — `.github/workflows/sync-buyme.yml` (GitHub Actions):
1. Покладіть проєкт у репозиторій GitHub.
2. Settings → Secrets and variables → Actions → New secret `BUYME_FEED_URL` = посилання на ваш експорт.
3. Підключіть репозиторій до Netlify / Vercel / Cloudflare Pages (build: `npm run build`, папка `dist`) — після кожного оновлення каталогу сайт перевикладається сам.
4. Запустити вручну: вкладка Actions → «Sync BuyMe catalog» → Run workflow. Локально: `python3 scripts/sync_buyme_feed.py`.

Що робить синхронізація: нові товари додаються (бейдж «Новинка» 14 днів), дроп-ціни, залишки й розміри оновлюються,
товари без наявності зникають з вітрини. Ваші правки (назва, опис, фото, ручна ціна) зберігаються поверх каталогу.

### Ціни (Адмінка → Налаштування → «Націнка на товари постачальника»)
Ціна = дроп-ціна + націнка, де націнка — більше з двох: відсоток або мінімум у гривнях. Округлення до …9.

| Закупка | Націнка | Мінімум |
|---|---|---|
| до 500 грн | 50% | +250 грн |
| 500–1499 грн | 40% | +500 грн |
| від 1500 грн | 30% | +500 грн |
| від 1500 грн, у попиті (мало залишилось / хіт / розкуплено половину розмірів) | 45% | +700 грн |

Якщо у BuyMe на товар знижка (`oldprice` > `price`), закреслена ціна рахується тим самим правилом від старої дроп-ціни, і товар потрапляє в «Акції».
Зміна правила в адмінці одразу перераховує ціни всіх товарів BuyMe (крім тих, де ви поставили ціну вручну).

### Прев'ю
`npm run build:single` збирає прев'ю з `preview-public/` — ~230 товарів, по 2 локальні фото (ліміт прев'ю — 512 файлів)
(у прев'ю сторонні картинки заблоковані). Оновити: `python3 scripts/sync_buyme_feed.py --preview 240`.

## Запуск

```bash
npm install
```

```bash
npm run dev
```

Збірка: `npm run build` (папка `dist/`). Якщо потрібен один файл `index.html` для швидкого хостингу: `npm run build:single` (папка `dist-single/`).

**Логотип і назва:** фірмовий логотип VartaShop лежить у `public/brand/`. Замінити його можна в Адмінці → Налаштування → Бренд.

**Адмін-панель:** іконка ▦ у шапці, демо PIN — `1234` (змінюється в «Налаштуваннях»).
**Тестові покупці:** `+380991112233` (VIP), `+380672223344` (Постійний), `+380503334455`, `+380934445566`.
**Промокод:** `ЗСУ5` (−5%).

## Структура

```
src/
  lib/
    utils.js            довідники, ціни, кошик, калькулятор розміру, CSV
    seed.js             14 товарів, 4 клієнти, 10 замовлень, відгуки, лист очікування
    db.js               LocalStorage-адаптер (opora_db_products / customers / orders / waitlist / reviews / settings)
    store.jsx           React Context: дані, кошик, улюблені, «я», тости, діалоги
    supabaseAdapter.js  готовий адаптер Supabase (не входить у демо-збірку)
  components/
    Header.jsx          шапка з живим пошуком + нижня навігація як у застосунку
    Catalog.jsx         каталог (2/4 колонки), картка з бейджами, швидкий вибір кольору й розміру
    ProductModal.jsx    галерея, калькулятор розміру, «Разом дешевше», Telegram/Viber, лист очікування, відгуки
    CartDrawer.jsx      кошик-drawer, прогрес доставки, upsell, промокод, оформлення на одному екрані, оплата, чек
    Cabinet.jsx         вхід за телефоном, історія, статус, ТТН з копіюванням, «Повторити замовлення»
  admin/
    ProductsTab.jsx     швидке додавання, дроп-ціна → прибуток і маржа, знижка → «Акції», фото з пристрою/URL
    OrdersTab.jsx       статуси, «Скопіювати для постачальника», ТТН, сповіщення в Telegram (імітація)
    CustomersTab.jsx    CRM: LTV, автотеги Новий / Постійний / VIP, пошук за телефоном, CSV
    AnalyticsTab.jsx    KPI, виручка за 14 днів, категорії, постачальники, топ-5, акції, лист очікування
supabase/schema.sql     таблиці, view, RLS, функції place_order і lookup_customer
```

## Перехід на Supabase

1. Створіть проєкт у Supabase → SQL Editor → вставте `supabase/schema.sql` → Run.
2. `npm i @supabase/supabase-js`, додайте `.env`:
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```
3. Адміну в Authentication → Users задайте `app_metadata: {"role":"admin"}`.
4. У `src/lib/store.jsx` замініть `localAdapter` на методи `supabaseAdapter` (`upsert`, `remove`, `placeOrder`…).
5. Фото товарів — у Supabase Storage (bucket `products`), в `images` зберігайте публічні URL.

### Що зробити перед продакшеном

- **Вхід за телефоном** у демо працює без коду. У продакшені вмикайте Supabase Phone Auth (SMS OTP); `lookup_customer` для гостей краще обмежити rate-limit або показувати лише після OTP, щоб не розкривати чужі адреси.
- **PIN адмінки** — лише демо-заглушка. Справжній захист дає роль `admin` у JWT і RLS у `schema.sql`.
- **Оплата:** кнопки Monobank / LiqPay зараз імітують платіж (кошти не списуються). Підключіть Monobank Acquiring (`/api/merchant/invoice/create`) або LiqPay Checkout через Supabase Edge Function і ставте статус `paid` у вебхуку.
- **Telegram-сповіщення:** Edge Function на тригер `insert on orders` → `https://api.telegram.org/bot<TOKEN>/sendMessage`.
