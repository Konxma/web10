# Web10 — одяг та взуття

Практичні роботи №10 і №11. **№23 у журналі · варіант №3 «Одяг та взуття».** Проєкт продовжує [lab9WEB](https://github.com/Konxma/lab9WEB) та використовує його каталог, PostgreSQL, міграції, JWT і ролі ADMIN, STYLIST, BUYER.

| Робота | Код |
| --- | --- |
| Т10 · Комунікація в реальному часі та нотифікації | [Модуль сповіщень](src/notifications), [вебклієнт](public/client.html) |
| Т11 · Тестування та документування API | [Каталог](src/clothes), [тести Jest і Supertest](test), [Swagger](src/swagger.ts) |

## Запуск

Потрібні Node.js 22+, npm, PostgreSQL і Docker Compose для Mailpit. Перший запуск у PowerShell або Bash:

```sh
npm ci
npm run setup
docker compose up -d --wait
npm run build
npm run migration:run
npm start
```

`npm run setup` створює локальний `.env` із різними JWT-секретами. Якщо продовжуєте на базі Т9, задайте її реквізити в `.env`. Нова міграція додає лише `collections.drop_started_at` і зберігає попередні дані. Налаштування облікових записів, ролей, міграцій і seed описані також у [README Т9](https://github.com/Konxma/lab9WEB#readme).

| Адреса | Призначення |
| --- | --- |
| [Вебклієнт](http://localhost:3000/client.html) | Кімнати, broadcast і SSE |
| [Swagger UI](http://localhost:3000/api/docs) | Тестування REST і JWT |
| [OpenAPI JSON](http://localhost:3000/api/docs-json) | Машинозчитувана специфікація |
| [Mailpit](http://localhost:8025) | Приймання та перегляд тестового листа |

## Т10 · Старт продажу

1. Зареєструйте користувача через `POST /auth/register` і локально надайте `npm run user:role -- stylist@example.com STYLIST`.
2. Увійдіть через `POST /auth/login`, скопіюйте Access JWT і створіть колекцію через `POST /collections`. Запит потребує Bearer JWT ролі STYLIST або ADMIN.
3. Відкрийте вебклієнт у двох вкладках. У першій оберіть колекцію й натисніть **Приєднатися**. У другій залиштеся поза кімнатою. Надішліть широкомовне повідомлення й перевірте його в обох вкладках.
4. У першій вкладці заповніть форму старту. Подія `dropStarted` з’явиться тільки у `drop_<collectionId>`. Лист «Старт продажу сезонної колекції» з’явиться у Mailpit.
5. Натисніть **Вийти**, щоб припинити отримання подій цієї кімнати. SSE продовжить показувати кількість відкритих сокетів кожні п’ять секунд.

`POST /collections/:id/drop` зберігає час першого старту, надсилає групову подію та лист. Повторний виклик повторює сповіщення з початковим часом. Якщо SMTP відмовляє, сервер повертає 502 зі статусом доставки, а час старту і WebSocket-подія вже опубліковані.

## Т11 · Swagger і тести

1. У Swagger виконайте `POST /auth/login` і вставте `accessToken` у **Authorize** без префікса Bearer.
2. Виконайте `POST /clothes` зі справжнім UUID колекції. Розмір `M` повертає 201, `XXXL` повертає 400. Запит без JWT повертає 401, а покупець отримує 403.
3. Відкрийте `GET /clothes/{id}`, щоб перевірити збережений товар разом із матеріалами, колекцією й доглядом.

```powershell
npm run test:unit
$env:TEST_DB_NAME = 'web10_test'
npm run test:e2e
npm run test:cov
npm run test:lab9
```

Заздалегідь створіть порожню PostgreSQL-базу `web10_test`. У Bash використайте `export TEST_DB_NAME=web10_test`. Тест Т9 скидає міграції в спеціальній тестовій базі. E2E Т10–Т11 використовує PostgreSQL з міграціями, HTTP Supertest і два Socket.IO-клієнти. Для Jest SMTP замінено тестовим провайдером, а для живої демонстрації використовується Mailpit. HTML-звіт тестового покриття розташований у `coverage/lcov-report/index.html`. Звіт вимірює лише сервіс і контролер каталогу.

Для контейнерної збірки передбачено `Dockerfile`. Міграції слід застосувати до PostgreSQL перед стартом сервера. Виробничий режим Т9 вимагає HTTPS для захищеної refresh-cookie.

[Контрольні питання](docs/defense.md)

## Результати перевірки

![Старт продажу колекції та SSE](docs/screenshots/t10-client.png)

![Лист про старт сезонної колекції у Mailpit](docs/screenshots/t10-mailpit.png)

![Авторизоване створення товару в Swagger](docs/screenshots/t11-swagger.png)

![Покриття каталогу тестами](docs/screenshots/t11-coverage.png)
