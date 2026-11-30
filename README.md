# Web10 — зоотовари

Практичні роботи №10 і №11 з розробки вебзастосунків. Предметна область — варіант №10, «Зоотовари».

| Робота | Реалізація | Код |
| --- | --- | --- |
| Т10 | Socket.IO, широкомовлення, кімнати, SSE, email через Nodemailer та Mailpit | [Сповіщення](src/notifications), [вебклієнт](public/client.html) |
| Т11 | Каталог на TypeORM, Jest, Supertest, покриття, OpenAPI та Bearer JWT | [Каталог](src/pet-products), [E2E-тести](test) |

## Запуск

Потрібні Node.js 22+ і npm. Docker Compose потрібен для Mailpit або запуску всього проєкту в контейнерах. 

```powershell
npm install
$env:ADMIN_KEY = 'local-demo-key'
docker compose up -d mailpit
npm run build
npm start
```

У Bash замість присвоєння PowerShell використайте `export ADMIN_KEY=local-demo-key`. Для звичайного запуску TypeORM зберігає дані у файлі `web10.sqlite`. Контейнерний запуск використовує PostgreSQL.

```powershell
$env:ADMIN_KEY = 'local-demo-key'
docker compose --profile full up --build -d
```

| Адреса | Призначення |
| --- | --- |
| [client.html](http://localhost:3000/client.html) | Демонстрація Socket.IO, SSE та надсилання сповіщення |
| [api/docs](http://localhost:3000/api/docs) | Swagger UI |
| [api/docs-json](http://localhost:3000/api/docs-json) | OpenAPI JSON |
| [Mailpit](http://localhost:8025) | Перехоплені HTML-листи |

## Т10 — демонстрація

1. Відкрийте клієнт у двох вкладках. Натисніть **Ping** і перевірте відповідь `pong` з часом сервера.
2. Натисніть **Надіслати всім**. `globalAlert` з’явиться в обох вкладках.
3. Приєднайте першу вкладку до `reminder_101`, а другу до `reminder_202`. У формі введіть ключ адміністратора, залиште ID `101` і надішліть сповіщення.
4. Подія `feedingPlanUpdated` з’явиться у першій вкладці. Відкрийте Mailpit і перевірте HTML-лист із раціоном та графіком ліків.
5. Натисніть **Вийти** і повторіть надсилання. Перша вкладка більше не отримає подію кімнати. Потік SSE продовжить показувати час сервера та кількість сокетів раз на п’ять секунд.

Кімнати клієнта у цьому навчальному проєкті відкриті для підписки. Подія кімнати передає лише ID, час і факт оновлення. Деталі графіка доступні у тестовому листі.

## Т11 — демонстрація

1. У Swagger UI виконайте `POST /auth/token` з тілом `{"adminKey":"local-demo-key"}`.
2. Скопіюйте `accessToken` у поле **Authorize** без префікса `Bearer`.
3. Виконайте `POST /pet-products` з тілом `{"title":"Корм для котів","price":249.9,"animalType":"cat"}`. Очікується HTTP 201. Скопіюйте `id` для GET і PATCH.
4. Спробуйте `animalType: "dragon"` з токеном. Очікується HTTP 400. Після **Logout** у діалозі авторизації повторіть створення, щоб перевірити HTTP 401.

```sh
npm run test:unit
npm run test:e2e
npm run test:cov
```

Jest виводить покриття інструкцій, гілок, функцій і рядків. HTML-звіт знаходиться у `coverage/lcov-report/index.html`. Звіт охоплює модуль каталогу, який є предметом Т11. E2E каталогу використовує ізольовану базу SQL.js у пам’яті. Тест сповіщень відкриває два справжні Socket.IO-з’єднання, а SMTP замінює тестовим провайдером. Для перевірки доставки SMTP використовуйте Mailpit за сценарієм Т10.

[Відповіді для захисту](docs/defense.md)

## Результати перевірки

![Клієнт Socket.IO і SSE](docs/screenshots/t10-client.png)

![Лист у Mailpit](docs/screenshots/t10-mailpit.png)

![Авторизований запит у Swagger](docs/screenshots/t11-swagger.png)

![Покриття тестами](docs/screenshots/t11-coverage.png)
