# Близко — backend

Серверная часть учебного сайта знакомств: Node.js + TypeScript (strict), Express 4, PostgreSQL, без ORM.

## Стек

- Node.js >= 20 (проверено на 20 и 24), TypeScript strict
- Express 4
- PostgreSQL 16 (локально может быть новее), драйвер `pg` с пулом
- `argon2` (argon2id) для паролей, `jsonwebtoken` (HS256, 7 дней)
- `zod` для валидации, `date-fns` для расчёта возраста
- Тесты: `vitest` + `supertest`

## Запуск

```bash
cd server
cp .env.example .env
# отредактируйте DATABASE_URL / TEST_DATABASE_URL / JWT_SECRET

docker compose up -d db      # PostgreSQL 16, если есть Docker
npm install
npm run migrate             # migrations/*.sql, учёт в schema_migrations
npm run seed                # идемпотентные демо-данные
npm run dev                 # http://localhost:3000
```

Если Docker недоступен, подойдёт любой локальный PostgreSQL 16+: создайте БД `blizko` и `blizko_test` и укажите их в `.env`.

### Переменные окружения

| Переменная | Назначение |
| --- | --- |
| `DATABASE_URL` | Основная БД |
| `TEST_DATABASE_URL` | Тестовая БД (создаётся автоматически при `npm test`, если её нет) |
| `JWT_SECRET` | Секрет подписи JWT (не коммитить) |
| `PORT` | Порт API (по умолчанию 3000) |
| `CORS_ORIGIN` | Origin фронтенда (по умолчанию `http://localhost:5173`) |

### Скрипты

| Команда | Что делает |
| --- | --- |
| `npm run dev` | Запуск с `tsx watch` |
| `npm run build` / `npm start` | Сборка в `dist/` и запуск |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run migrate` | Накатить миграции |
| `npm run seed` | Заполнить демо-данными |
| `npm test` | Весь набор тестов |

## Тесты

```bash
npm test
```

`tests/globalSetup.ts` создаёт тестовую БД при необходимости и накатывает миграции; перед каждым тестом выполняется `TRUNCATE ... RESTART IDENTITY CASCADE`. Нужен запущенный PostgreSQL и корректный `TEST_DATABASE_URL` (по умолчанию `postgres://blizko:blizko@127.0.0.1:5432/blizko_test`).

## API

Все защищённые маршруты принимают `Authorization: Bearer <JWT>`.

| Метод | Путь | Auth | Описание |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | — | Регистрация (транзакция) |
| POST | `/api/auth/login` | — | Логин, возвращает JWT |
| GET | `/api/me` | Bearer | Профиль, город, интересы |
| PATCH | `/api/me` | Bearer | Изменение профиля / скрытие анкеты |
| POST | `/api/me/heartbeat` | Bearer | Обновить `last_seen_at` |
| GET | `/api/discover?city_id=&limit=&cursor=` | Bearer | Анкеты для выдачи |
| POST | `/api/likes` | Bearer | Лайк/дизлайк (транзакция) |
| GET | `/api/matches` | Bearer | Матчи + online-статус |
| GET | `/api/matches/:id` | Bearer | Шапка чата + online |
| GET | `/api/matches/:id/messages` | Bearer | История сообщений |
| POST | `/api/matches/:id/messages` | Bearer | Отправка сообщения (транзакция) |
| POST | `/api/blocks` | Bearer | Блокировка (транзакция) |
| DELETE | `/api/blocks/:blocked_id` | Bearer | Снять блок |

Ошибки отдаются единообразно: `{ "error": { "code": "...", "message": "..." } }`. Коды: `VALIDATION`, `EMAIL_TAKEN`, `INVALID_CREDENTIALS`, `NOT_FOUND`, `FORBIDDEN`, `BLOCKED`, `HIDDEN`, `ALREADY_MATCHED`, `UNAUTHORIZED`, `INTERNAL`.

## Принятые решения

- **Bearer JWT вместо cookie** → CSRF-защита не нужна. HS256, срок 7 дней, секрет из `JWT_SECRET`. Фронт хранит токен в `localStorage`.
- **Дизлайк после матча запрещён**: `409 ALREADY_MATCHED`. Матч и история переписки не удаляются.
- **Юля в сидах** уже лайкнула `demo@example.com`, поэтому лайк демо-пользователя в её сторону сразу создаёт матч и системное сообщение.
- **Скрытая анкета** исчезает из discover; новые сообщения в её матчах запрещены в обе стороны (`403 HIDDEN`), но история и матчи читаются.
- **Онлайн-статус**: `last_seen_at`, порог 2 минуты, эндпоинт heartbeat. Точный `last_seen_at` отдаётся только собеседнику по матчу; в discover — только `online`.
- **Гонка взаимных лайков**: кроме `SELECT ... FOR UPDATE` из ТЗ, пара пользователей сериализуется `pg_advisory_xact_lock`, иначе одновременные встречные лайки могли не создать матч (оба INSERT до взаимной проверки). `UNIQUE (user_a_id, user_b_id)` + `ON CONFLICT DO NOTHING` гарантируют один матч и одно системное сообщение.
- **Блокировка удаляет матч и лайки**, поэтому отправка сообщения в удалённый матч возвращает `404`; защита `403 BLOCKED` проверяется тестом с блоком, вставленным напрямую в БД при существующем матче.
- **Пагинация discover** для демо — `LIMIT/OFFSET`, `cursor` = offset; ответ `{ items, next_cursor }`.
- **`POST /api/likes`** отвечает `{ liked: true, is_like, match: { id } | null }`; `match` заполняется только при фактическом создании матча.

## Безопасность

- Пароли хранятся только как argon2id-хэш; пароли, хэши и токены не логируются.
- Все SQL-запросы параметризованные.
- `.env` в `.gitignore`, в репозитории только `.env.example`.

**TODO для продакшена:** заменить `localStorage` на httpOnly+Secure cookie и добавить refresh-токены; настроить HTTPS и rate limiting.
