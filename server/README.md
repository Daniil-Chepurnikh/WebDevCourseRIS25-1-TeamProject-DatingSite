# Близко — backend

Серверная часть учебного сайта знакомств: Node.js + TypeScript (strict), Express 4, PostgreSQL, без ORM.

## Стек

- Node.js >= 20 (проверено на 20 и 24), TypeScript strict
- Express 4
- PostgreSQL 16 (локально может быть новее), драйвер `pg` с пулом
- `argon2` (argon2id) для паролей, `jsonwebtoken` (HS256, 7 дней)
- `zod` для валидации, `date-fns` для расчёта возраста
- Тесты: `vitest` 4 + `supertest`; сервер отдельно фиксирует `vite` 6 в dev-зависимостях.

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

Если Docker недоступен, подойдёт любой локальный PostgreSQL 16+: создайте БД `blizko` и `blizko_test` и укажите их в `.env`.

### Переменные окружения

| Переменная | Назначение |
| --- | --- |
| `DATABASE_URL` | Основная БД |
| `TEST_DATABASE_URL` | Тестовая БД (создаётся автоматически при `yarn test`, если её нет) |
| `JWT_SECRET` | Секрет подписи JWT (не коммитить) |
| `PORT` | Порт API (по умолчанию 3000) |
| `CORS_ORIGIN` | Origin фронтенда (по умолчанию `http://localhost:5173`) |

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

| Метод | Путь | Auth | Описание |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | — | Регистрация (транзакция) |
| POST | `/api/auth/login` | — | Логин, возвращает JWT и cookie |
| POST | `/api/auth/logout` | — | Сброс cookie |
| GET | `/api/reference` | — | Справочники городов и интересов |
| GET | `/api/me` | Bearer/cookie | Профиль, город, интересы |
| PATCH | `/api/me` | Bearer/cookie | Изменение профиля / скрытие анкеты |
| POST | `/api/me/heartbeat` | Bearer/cookie | Обновить `last_seen_at` |
| GET | `/api/discover?city_id=&limit=&cursor=` | Bearer/cookie | Анкеты для выдачи |
| POST | `/api/likes` | Bearer/cookie | Лайк/дизлайк (транзакция) |
| GET | `/api/matches` | Bearer/cookie | Матчи + online-статус |
| GET | `/api/matches/:id` | Bearer/cookie | Шапка чата + online |
| GET | `/api/matches/:id/messages` | Bearer/cookie | История сообщений |
| POST | `/api/matches/:id/messages` | Bearer/cookie | Отправка сообщения (транзакция) |
| GET | `/api/cupid` | Bearer/cookie | Остаток стрел + входящие заявки |
| POST | `/api/cupid` | Bearer/cookie | Отправить стрелу (транзакция) |
| POST | `/api/cupid/:id/accept` | Bearer/cookie | Принять заявку, открыть чат (транзакция) |
| POST | `/api/cupid/:id/decline` | Bearer/cookie | Отклонить заявку (транзакция) |
| POST | `/api/blocks` | Bearer/cookie | Блокировка (транзакция) |
| DELETE | `/api/blocks/:blocked_id` | Bearer/cookie | Снять блок |

Ошибки отдаются единообразно: `{ "error": { "code": "...", "message": "..." } }`. Коды: `VALIDATION`, `EMAIL_TAKEN`, `INVALID_CREDENTIALS`, `NOT_FOUND`, `FORBIDDEN`, `BLOCKED`, `HIDDEN`, `ALREADY_MATCHED`, `ALREADY_REQUESTED`, `ALREADY_ANSWERED`, `CUPID_LIMIT`, `CUPID_DISABLED`, `UNAUTHORIZED`, `INTERNAL`.

## Принятые решения

- **Двойная аутентификация**: Bearer JWT (HS256, 7 дней, `JWT_SECRET`) для API/тестов и httpOnly-cookie `blizko_session` для браузера. Токен и пароли не попадают в `localStorage`; CORS пускает cookie только с настроенного `CORS_ORIGIN`.
- **Дизлайк после матча запрещён**: `409 ALREADY_MATCHED`. Матч и история переписки не удаляются.
- **Юля в сидах** уже лайкнула `demo@example.com`, поэтому лайк демо-пользователя в её сторону сразу создаёт матч и системное сообщение.
- **Скрытая анкета** исчезает из discover и очереди свиданий, но общение в уже открытых чатах сохраняется.
- **Онлайн-статус**: `last_seen_at`, порог 2 минуты, эндпоинт heartbeat. Точный `last_seen_at` отдаётся только собеседнику по матчу; в discover — только `online`.
- **Гонка взаимных лайков**: кроме `SELECT ... FOR UPDATE` из ТЗ, пара пользователей сериализуется `pg_advisory_xact_lock`, иначе одновременные встречные лайки могли не создать матч (оба INSERT до взаимной проверки). `UNIQUE (user_a_id, user_b_id)` + `ON CONFLICT DO NOTHING` гарантируют один матч и одно системное сообщение.
- **Блокировка удаляет матч и лайки**, поэтому отправка сообщения в удалённый матч возвращает `404`; защита `403 BLOCKED` проверяется тестом с блоком, вставленным напрямую в БД при существующем матче.
- **Стрелы Купидона**: до 3 в календарный месяц, списание при отправке без возврата; лайк не требуется. Отправка запрещена, если получатель выключил приём (`403 CUPID_DISABLED`), после матча (`409 ALREADY_MATCHED`) или при существующей заявке (`409 ALREADY_REQUESTED`). `GET /api/discover` отдаёт `accepts_cupid_arrows`, а `GET /api/cupid` — `remaining`, поэтому кнопка появляется только при реальной возможности отправить. Принятие создаёт матч и системное сообщение «Стрела Купидона принята».
- **Скрытая анкета**: в соответствии со `spec.md`/`AGENTS.md`, общение в уже открытых чатах разрешено (раньше отправка блокировалась — исправлено).
- **Пагинация discover** для демо — `LIMIT/OFFSET`, `cursor` = offset; ответ `{ items, next_cursor }`.
- **`POST /api/likes`** отвечает `{ liked: true, is_like, match: { id } | null }`; `match` заполняется только при фактическом создании матча.

## Безопасность

- Пароли хранятся только как argon2id-хэш; пароли, хэши и токены не логируются.
- Все SQL-запросы параметризованные.
- `.env` в `.gitignore`, в репозитории только `.env.example`.

**TODO для продакшена:** refresh-токены, принудительный `Secure` для cookie, HTTPS и ограничения частоты регистрации. Вход уже использует persistent rate limit и одинаковую Argon2-проверку для существующих и несуществующих адресов.
