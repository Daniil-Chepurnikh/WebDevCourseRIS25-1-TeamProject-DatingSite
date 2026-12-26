# Близко — backend

Серверная часть учебного сайта знакомств: Node.js + TypeScript (strict), Express 5, PostgreSQL, без ORM.

## Стек

- Node.js `^20.19.0 || >=22.12.0` (требование из `engines` в `package.json`), TypeScript strict
- Express 5
- PostgreSQL 16 (локально может быть новее), драйвер `pg` с пулом
- `argon2` (argon2id) для паролей, `jsonwebtoken` (HS256, 7 дней)
- `zod` для валидации, `date-fns` для расчёта возраста
- Тесты: `vitest` 4 + `supertest`; в dev-зависимостях также `vite` 8 (используется Vitest).

## Запуск

```bash
cd server
cp .env.example .env
# отредактируйте DATABASE_URL / TEST_DATABASE_URL / JWT_SECRET

docker compose up -d db      # PostgreSQL 16, если есть Docker
yarn install
yarn migrate                # migrations/*.sql, учёт в schema_migrations
yarn seed                   # идемпотентные демо-данные
yarn dev                    # http://localhost:3000
```

`server/docker-compose.yml` публикует порт БД только на loopback (`127.0.0.1:5432`), чтобы не открывать PostgreSQL в локальную сеть.

Если Docker недоступен, подойдёт любой локальный PostgreSQL 16+: создайте БД `blizko` и `blizko_test` и укажите их в `.env`.

### Демо-аккаунты

Сид `yarn seed` создаёт вымышленные профили для показа приложения. Пароли демо-аккаунтов берутся из переменной окружения `SEED_DEMO_PASSWORD` (см. `server/.env.example`), а при локальном запуске без переменной генерируются случайно. Чтобы заранее знать пароль, задайте `SEED_DEMO_PASSWORD` (минимум 8 символов) перед первым запуском `yarn seed`. Если переменная не задана, сгенерированный пароль не выводится и не может использоваться как заранее известный учётный допуск. Повторный запуск сида идемпотентен: существующие демо-аккаунты обновляются (цель, флаг `is_demo`), но их пароли не перезаписываются. Новый пароль применяется только при создании новых демо-аккаунтов.

Основной аккаунт: `demo@example.com` (3 взаимных матча с перепиской, 3 входящие Стрелы Купидона, анкеты в выдаче). Второй аккаунт для проверки чата с двух браузеров: `yulia@example.com` (уже лайкнула демо-аккаунт). Остальные аккаунты — в `seeds/001_demo.ts`. Автовхода и подмены пользователя нет: имя берётся из `/api/me` по cookie `blizko_session`. Не применяйте сгенерированные пароли к production-базе.

### Переменные окружения

| Переменная | Назначение |
| --- | --- |
| `DATABASE_URL` | Основная БД |
| `TEST_DATABASE_URL` | Тестовая БД (создаётся автоматически при `yarn test`, если её нет); читается тестами, а не `src/config.ts` |
| `JWT_SECRET` | Секрет подписи JWT (минимум 16 символов, не коммитить); используется и как ключ HMAC для хеширования email/IP в лимитах |
| `PORT` | Порт API (по умолчанию 3000) |
| `CORS_ORIGIN` | Origin фронтенда (по умолчанию `http://localhost:5173`) |
| `NODE_ENV` | Режим Node.js; в `production` cookie получает флаг `Secure` |
| `AUTH_RATE_LIMIT_ENABLED` | `true`/`false` (по умолчанию `true`): включает лимит регистрации и блокировку входа по email |
| `SEED_DEMO_PASSWORD` | Пароль для демо-аккаунтов при `yarn seed` (минимум 8 символов); если не задан — генерируется случайный, значение не выводится |

### Скрипты

| Команда | Что делает |
| --- | --- |
| `yarn dev` | Запуск с `tsx watch` |
| `yarn build` / `yarn start` | Сборка в `dist/` и запуск |
| `yarn typecheck` | `tsc --noEmit` |
| `yarn migrate` | Накатить миграции |
| `yarn seed` | Заполнить демо-данными |
| `yarn test` | Весь набор тестов |
| `yarn test:coverage` | Тесты с отчётом покрытия в `coverage/` |

## Тесты

```bash
yarn test
```

`tests/globalSetup.ts` создаёт тестовую БД при необходимости и накатывает миграции; перед каждым тестом выполняется `TRUNCATE ... RESTART IDENTITY CASCADE`. Нужен запущенный PostgreSQL и корректный `TEST_DATABASE_URL` (по умолчанию `postgres://blizko:blizko@127.0.0.1:5432/blizko_test`).

Для расчёта покрытия запустите `yarn test:coverage`. Отчёт отображается в терминале и сохраняется в форматах HTML и JSON Summary в каталоге `coverage/`.

## API

Защищённые маршруты принимают `Authorization: Bearer <JWT>` или httpOnly-cookie `blizko_session`, которую ставят логин и регистрация. Браузерный клиент использует cookie.

Ограничения авторизации (два уровня):

- **DB-based (PostgreSQL, управляется `AUTH_RATE_LIMIT_ENABLED`):** до 5 регистраций в час на IP; IP-лимит входа — 20 запросов за 15 минут на IP; блокировка email на 15 минут после 5 неудачных попыток входа (шестая попытка получает `429` с `Retry-After`, успешный вход сбрасывает счётчик). Счётчики email-хешей хранятся в PostgreSQL. При `AUTH_RATE_LIMIT_ENABLED=false` эти механизмы отключаются.
- **express-rate-limit (MemoryStore, в памяти процесса):** регистрация — 20 запросов в час; вход — 20 запросов за 15 минут; общий лимит `/api` — 1000 запросов в минуту; `/api/reports` — 30 запросов в минуту; `/api/photos` — 120 запросов в минуту. Работают независимо от `AUTH_RATE_LIMIT_ENABLED`.

Лимиты размера запросов: JSON-тело — до 100 КБ, загрузка фото WebP — до 2 МБ. Превышение возвращает `413` в общем формате ошибок.

| Метод | Путь | Auth | Описание |
| --- | --- | --- | --- |
| GET | `/api/health` | — | Проверка доступности (`{ "ok": true }`) |
| POST | `/api/auth/register` | — | Регистрация (транзакция) |
| POST | `/api/auth/login` | — | Логин, возвращает JWT и cookie |
| POST | `/api/auth/logout` | — | Сброс cookie |
| GET | `/api/reference` | — | Справочники городов и интересов |
| GET | `/api/me` | Bearer/cookie | Профиль, город, интересы |
| PATCH | `/api/me` | Bearer/cookie | Изменение профиля / скрытие анкеты |
| POST | `/api/me/photo` | Bearer/cookie | Загрузка фото WebP (`Content-Type: image/webp`, до 2 МБ) |
| POST | `/api/me/heartbeat` | Bearer/cookie | Обновить `last_seen_at` |
| GET | `/api/photos/:userId` | Bearer/cookie | Отдача фото пользователя в WebP (ETag + `304`; проверяется `is_hidden` и блокировки) |
| GET | `/api/discover?city_id=&min_age=&max_age=&any_age=&gender=&interest_id=&goal=&limit=&cursor=` | Bearer/cookie | Фильтрованные анкеты и keyset-пагинация; точная дата рождения не выдаётся |
| POST | `/api/likes` | Bearer/cookie | Лайк/дизлайк (транзакция) |
| GET | `/api/matches` | Bearer/cookie | Матчи, анкета партнёра, флаг «Новые» и online-статус |
| GET | `/api/matches/:id` | Bearer/cookie | Шапка чата + online |
| POST | `/api/matches/:id/seen` | Bearer/cookie | Отметить матч просмотренным (снять «Новые») |
| POST | `/api/matches/:id/read` | Bearer/cookie | Отметить сообщения матча прочитанными |
| GET | `/api/matches/:id/messages` | Bearer/cookie | История сообщений (серверный поиск `search`, пагинация `limit`, `before`) |
| POST | `/api/matches/:id/messages` | Bearer/cookie | Отправка сообщения (транзакция) |
| GET | `/api/messages/unread` | Bearer/cookie | Сводка непрочитанных сообщений и чатов |
| POST | `/api/reports` | Bearer/cookie | Подача жалобы на пользователя (контекст, причина) |
| GET | `/api/cupid` | Bearer/cookie | Остаток стрел + входящие заявки |
| POST | `/api/cupid` | Bearer/cookie | Отправить стрелу (транзакция) |
| POST | `/api/cupid/:id/accept` | Bearer/cookie | Принять заявку, открыть чат (транзакция) |
| POST | `/api/cupid/:id/decline` | Bearer/cookie | Отклонить заявку (транзакция) |
| POST | `/api/blocks` | Bearer/cookie | Блокировка (транзакция) |
| DELETE | `/api/blocks/:blocked_id` | Bearer/cookie | Снять блок |
| GET | `/api/blind-date` | Bearer/cookie | Текущее состояние «Свидания вслепую» |
| POST | `/api/blind-date/start` | Bearer/cookie | Начать свидание / встать в очередь |
| DELETE | `/api/blind-date` | Bearer/cookie | Покинуть очередь и закрыть свидание |
| POST | `/api/blind-date/messages` | Bearer/cookie | Анонимное сообщение в текущем свидании |
| POST | `/api/blind-date/rate` | Bearer/cookie | Оценить свидание (`like`/`end`) |
| POST | `/api/blind-date/report` | Bearer/cookie | Пожаловаться на собеседника |

Ошибки отдаются единообразно: `{ "error": { "code": "...", "message": "..." } }`. Коды: `VALIDATION`, `EMAIL_TAKEN`, `INVALID_CREDENTIALS`, `RATE_LIMITED`, `NOT_FOUND`, `FORBIDDEN`, `BLOCKED`, `HIDDEN`, `ALREADY_MATCHED`, `ALREADY_REQUESTED`, `ALREADY_ANSWERED`, `CUPID_LIMIT`, `CUPID_DISABLED`, `BLIND_DATE_CLOSED`, `UNAUTHORIZED`, `INTERNAL`.

## Принятые решения

- **Двойная аутентификация**: Bearer JWT (HS256, 7 дней, `JWT_SECRET`) для API/тестов и httpOnly-cookie `blizko_session` для браузера. Токен и пароли не попадают в `localStorage`; CORS пускает cookie только с настроенного `CORS_ORIGIN`.
- **Дизлайк после матча запрещён**: `409 ALREADY_MATCHED`. Матч и история переписки не удаляются.
- **Юля в сидах** уже лайкнула `demo@example.com`, поэтому лайк демо-пользователя в её сторону сразу создаёт матч и системное сообщение.
- **Скрытая анкета** исчезает из discover, но общение в уже открытых чатах сохраняется.
- **Онлайн-статус**: `last_seen_at`, порог 2 минуты, эндпоинт heartbeat. Точный `last_seen_at` отдаётся только собеседнику по матчу; в discover — только `online`.
- **Гонка взаимных лайков**: кроме `SELECT ... FOR UPDATE` из ТЗ, пара пользователей сериализуется `pg_advisory_xact_lock`, иначе одновременные встречные лайки могли не создать матч (оба INSERT до взаимной проверки). `UNIQUE (user_a_id, user_b_id)` + `ON CONFLICT DO NOTHING` гарантируют один матч и одно системное сообщение.
- **Блокировка удаляет матч и лайки**, поэтому отправка сообщения в удалённый матч возвращает `404`; защита `403 BLOCKED` проверяется тестом с блоком, вставленным напрямую в БД при существующем матче.
- **Стрелы Купидона**: до 3 в календарную неделю, списание при отправке без возврата; лайк не требуется. Отправка запрещена, если получатель выключил приём (`403 CUPID_DISABLED`), после матча (`409 ALREADY_MATCHED`) или при ожидающей заявке (`409 ALREADY_REQUESTED`). После отклонения новая заявка сейчас разрешена. `GET /api/discover` отдаёт `accepts_cupid_arrows`, а `GET /api/cupid` — `remaining`. Принятие создаёт матч и системное сообщение «Стрела Купидона принята».
- **Скрытая анкета**: в соответствии со `spec.md`/`AGENTS.md`, общение в уже открытых чатах разрешено (раньше отправка блокировалась — исправлено).
- **Пагинация discover** выполняется на сервере после фильтрации. Непрозрачный Base64URL-курсор содержит ключ последней анкеты в сортировке; ответ имеет вид `{ items, next_cursor }`.
- **`POST /api/likes`** отвечает `{ liked: true, is_like, match: { id } | null }`; `match` заполняется только при фактическом создании матча.

## Безопасность

- Пароли хранятся только как argon2id-хэш; пароли, хэши и токены не логируются.
- Все SQL-запросы параметризованные.
- `.env` в `.gitignore`, в репозитории только `.env.example`.
- Ответы API получают заголовки `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` и `Permissions-Policy` с отключёнными `camera`, `microphone`, `geolocation`, `payment`, `usb`. `Strict-Transport-Security` добавляется только при `NODE_ENV=production` и защищённом соединении (`req.secure`).
- Cookie `blizko_session`: `HttpOnly`, `SameSite=Lax`, `Path=/`, срок 7 дней; в `production` — `Secure`. Выход отправляет удаляющую cookie с теми же атрибутами.
- Превышение лимитов размера тела (`express.json` 100 КБ, WebP 2 МБ) возвращает `413` в общем формате ошибок, а не `500`.

## Production considerations

- Размещайте браузерный клиент и API на одном сайте либо отдельно настройте cross-site cookie и CSRF-защиту. Текущая cookie использует `SameSite=Lax`, поэтому браузер может не отправлять её при cross-site fetch-запросах.
- За reverse proxy настройте доверие только к известным proxy-адресам, чтобы `req.ip` для лимитов отражал адрес клиента, а не общий адрес proxy, а `req.secure` корректно определял HTTPS для `Strict-Transport-Security`. Не включайте безусловный `trust proxy`.
- Перед публикацией задайте случайный `JWT_SECRET`, production `CORS_ORIGIN`, HTTPS и `NODE_ENV=production`. Значения из `.env.example` предназначены только для локального запуска.
- Logout очищает cookie браузера. Выданный JWT остаётся действителен до истечения срока действия, если клиент использует его как Bearer-токен; серверной системы отзыва токенов пока нет.
- Сиды запрещены в production (`NODE_ENV === production`); пароли демо-аккаунтов берутся из `SEED_DEMO_PASSWORD` или генерируются случайно, не хранятся в исходниках.

«Свидание вслепую» реализовано через `/api/blind-date`: живая очередь подбора с учётом «Кого ищу» и `is_hidden = FALSE`, демо-собеседник (`is_demo = TRUE`) с автоответами, оценка (`like`/`end`), жалоба и перенос переписки в обычный матч при взаимном «Понравилось». После отклонения Стрелы отправитель может создать новую заявку, если остальные условия позволяют.
