---
title: Comprehensive project audit
audit_date: 2026-12-26
audited_branch: main
audited_revision: 97f0105
status: current-snapshot
tracking_issues: []
---

> Current snapshot at `main` (`97f0105`). The 2026-12-23 comprehensive audit is preserved unchanged as a historical snapshot; its 30 legacy entries and 7 `NEW-01…NEW-07` findings were re-checked against the current code and database.

# Комплексный аудит проекта «Близко»

- **Дата аудита:** 2026-12-26
- **Ревизия:** `main` @ `97f0105` (`97f0105401dba225b83b281a4bd4b77eee5d44c8`, merge PR #90 «add: ограничение на число попыток входа в акк»)
- **Ветка для аудиторского коммита:** `docs/comprehensive-audit-readme-update` (создана от `main`)
- **Область:** фронтенд (`src/`), бэкенд (`server/src/`), миграции и сиды PostgreSQL, тесты, CI/DevOps, зависимости, документация и соответствие `intent.md` / `spec.md` / `AGENTS.md`
- **Характер работы:** read-only аудит исходного кода и конфигурации с локальными проверками; исходный код, конфигурация, зависимости, миграции, сиды и тесты не изменялись. В рамках этой ветки обновлены только `README.md`, `README.en.md`, индекс аудитов и этот отчёт.

## 1. Краткое резюме и общая оценка

**Итоговая оценка: 6.3 / 10 — рабочий учебный MVP с заметно расширенной функциональностью, но не готовый к production и имеющий регрессию в защите входа и новые дефекты «Свидания вслепую».**

Что работает и подтверждено:

- регистрация и вход, Argon2id, JWT/`httpOnly`-cookie, фиктивная Argon2-проверка для неизвестного email, ограничение регистрации 5 попыток в час на IP и блокировка почты после 5 неудачных входов на 24 часа;
- серверная выдача анкет с фильтрами возраста (`min_age`, `max_age`, `any_age`), пола, города, интересов и цели;
- лайки/дизлайки, матчи, «Стрелы Купидона» с лимитом 3 в календарную неделю, настройки скрытия и приёма стрел, парный advisory lock для гонки взаимного лайка;
- загрузка фото в WebP и хранение в PostgreSQL; «У костра» как клиентский сценарий по матчам;
- «Свидание вслепую» реализовано в API, БД и UI: анонимный чат, живая очередь в памяти процесса, подбор демо-собеседника (`is_demo = TRUE`), оценка, жалоба, взаимное раскрытие и перенос истории в «Сообщения»;
- фронтенд-тесты, lint, format:check, typecheck и сборки проходят; серверное покрытие — 95.81% statements / 97.60% lines.

Что остаётся критичным для качества и полноты:

- один серверный тест всё ещё падает (`135/136`) — возраст 100 лет отклоняется из-за границы `CHECK` и рассинхронизации часовых поясов;
- **регрессия:** отдельный IP-лимит на `/api/auth/login` удалён; осталась только блокировка конкретной почты на 24 часа после 5 ошибок (вектор DoS сохранён и удлинён);
- не закрыты старые security-находки: pending-стрелы после блокировки, принятие стрелы после блокировки, повторная заявка после отказа, отсутствие API жалоб, серверного поиска, `trust proxy`, корректного `clearCookie`, публичные фото и внешний `photo_url`, отсутствие security-заголовков и обработки `413`;
- новое подтверждённое нарушение безопасности: блокировка не закрывает активное «Свидание вслепую», и после блокировки взаимная оценка `like` создаёт матч и раскрывает анкету (NEW-08);
- отсутствует UI принятия/отклонения входящих Стрел Купидона (NEW-11), а повторное свидание с той же парой удаляет анонимную переписку и данные жалобы (NEW-09), очередь свиданий хранится только в памяти процесса (NEW-10);
- остаются 4 уязвимости зависимостей в корневом пакете (`react-router@6.30.6`: 3 Moderate, 1 High); `parse5` после обновления `jsdom` до `31.3.0` больше не находится.

## 2. Методология и ограничения

Изучены:

- `intent.md`, `spec.md`, `AGENTS.md`, `README.md`, `README.en.md`, `server/README.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`;
- `docs/audits/README.md` и предыдущий отчёт `docs/audits/2026-12-23-comprehensive-audit.md` (все 30 старых записей и `NEW-01…NEW-07`);
- `package.json`, `server/package.json`, `vite.config.ts`, `vitest.config.ts`, `server/vitest.config.ts`, `tsconfig.json`, `biome.json`, `.github/workflows/ci.yml`, `.github/workflows/dependency-review.yml`, `.env.example`, `server/.env.example`, `server/docker-compose.yml`;
- миграции `001`–`009`, сиды `server/seeds/001_demo.ts`, серверные маршруты, middleware, сервисы, валидация, обработка ошибок и тесты, фронтенд-маршруты, страницы, компоненты, API-клиент и тесты.

Фактические проверки выполнялись локально на ветке `docs/comprehensive-audit-readme-update` от `main` @ `97f0105` (до изменения документации рабочее дерево было чистым):

- окружение: Windows, Node.js `v26.12.0`, Yarn Classic `1.22.22`; серверные зависимости установлены по `server/yarn.lock` через `yarn install --frozen-lockfile` (фактически установлены Express `5.3.0`, Vite `8.4.4`, Vitest `4.1.12`);
- для серверных тестов поднят временный PostgreSQL на `127.0.0.1:55432` (БД `blizko` и `blizko_test`, пользователь `blizko`), с часовым поясом сессии `Asia/Yekaterinburg`;
- артефакты сборки, покрытия и JSON-выводы проверок сохранялись во временных каталогах вне репозитория; в проекте не осталось новых отслеживаемых артефактов;
- дополнительно выполнены точечные HTTP-проверки через `supertest`, SQL-проверки временной БД и проверка `pg_indexes`.

**Не проверялось:**

- ручное браузерное E2E-тестирование с двумя живыми аккаунтами из разных браузеров;
- опубликованная ссылка с `VITE_API_URL`, реальный cross-site CORS/cookie-сценарий, HTTPS и reverse proxy;
- нагрузочное тестирование, полноценный penetration test, отдельный сканер секретов и многопроцессный/многоинстансный запуск сервера;
- production-конфигурация PostgreSQL, реальные внешние интеграции и доставка сообщений.

Эти ограничения важны при оценке NEW-10 (очередь в памяти), cookie/`trust proxy`, CORS и эксплуатационной готовности.

## 3. Статусы замечаний из предыдущих отчётов

Всего проверено **37 записей**: 30 записей из пяти отчётов от 2026-12-19 (10 + 5 + 5 + 6 + 4) и 7 новых находок `NEW-01…NEW-07` из аудита 2026-12-23. Все 37 записей перепроверены на `97f0105`.

Сводка по всем 37 записям: **исправлено — 12, частично исправлено — 5, не исправлено — 19, регрессия — 1, не удалось проверить — 0** (`NEW-06` учтена в исправленных: её advisory более не актуален).

Из 30 записей старых отчётов: исправлено — 11, частично исправлено — 5, не исправлено — 13, регрессия — 1. Из 7 находок 2026-12-23: исправлено — 1 (`NEW-06`), не исправлено — 6.

### 3.1. Security review от 2026-12-19 (`03235c1`)

| # | Старое замечание | Статус на `97f0105` | Доказательство и комментарий |
|---|---|---|---|
| 1 | Pending-стрелы после блокировки; принятие без проверки блокировки; новая заявка после отказа | **Не исправлено** | [`server/src/services/blocks.ts:5-29`](../../server/src/services/blocks.ts#L5-L29) удаляет лайки и матч, но не `cupid_arrows`; [`server/src/services/cupid.ts:158-215`](../../server/src/services/cupid.ts#L158-L215) принимает стрелу без проверки `blocks`; [`cupid.ts:123-129`](../../server/src/services/cupid.ts#L123-L129) проверяет только `pending`, поэтому после `declined` повторная заявка разрешена. Runtime-проверка подтвердила: после блокировки pending-стрела остаётся в `GET /api/cupid`, `POST /api/cupid/:id/accept` возвращает `200` и создаёт матч, повторная отправка после отказа — `201`. |
| 2 | Различимое время ответа для существующего и неизвестного email | **Исправлено** (остаточный риск) | [`server/src/services/auth.ts:17-21`](../../server/src/services/auth.ts#L17-L21) создаёт dummy-хеш, [`auth.ts:112-121`](../../server/src/services/auth.ts#L112-L121) выполняет `argon2.verify` и для отсутствующего пользователя. Остаточные различия путей БД/рантайма полностью не устраняются. |
| 3 | Нет rate limit на `/login` и `/register` | **Регрессия** | Ограничение регистрации сохранилось — `authRateLimit('register-ip', 5, 60 * 60 * 1000)` в [`server/src/routes/auth.ts:10-12`](../../server/src/routes/auth.ts#L10-L12). Но у `POST /api/auth/login` (строки [`21-29`](../../server/src/routes/auth.ts#L21-L29)) больше нет middleware `authRateLimit`; осталась только персональная блокировка почты: 5 неудач → 24 часа, 6-я попытка → `429` ([`authRateLimit.ts:95-103`](../../server/src/services/authRateLimit.ts#L95-L103), [`124-126`](../../server/src/services/authRateLimit.ts#L124-L126), [`auth.ts:107-121`](../../server/src/services/auth.ts#L107-L121)). Проба: 6 неверных входов по 6 разным email — все `401` (IP не ограничивается); 5 неверных по одному email — пять `401`, шестая — `429 Retry-After: 86400`. |
| 4 | Нет API жалоб | **Не исправлено** | В [`server/src/app.ts:38-51`](../../server/src/app.ts#L38-L51) нет `/api/reports`; в `server/src/routes/` нет `reports.ts`, в БД нет таблицы жалоб. Жалоба есть только у «Свидания вслепую» ([`server/src/routes/blindDate.ts:53-58`](../../server/src/routes/blindDate.ts#L53-L58), поле `report_reason` в `blind_dates`). В UI карточек «Знакомств» и чатов нет меню «⋯» с «Пожаловаться»/«Заблокировать». `GET /api/reports` возвращает `404 NOT_FOUND`. |
| 5 | «Свидание вслепую» и «У костра» не представлены серверными маршрутами/состояниями | **Частично исправлено** | «Свидание вслепую» теперь есть: [`server/src/app.ts:42`](../../server/src/app.ts#L42), [`server/src/routes/blindDate.ts:16-59`](../../server/src/routes/blindDate.ts#L16-L59), таблица в [`server/migrations/008_blind_dates.sql`](../../server/migrations/008_blind_dates.sql), страница [`src/pages/BlindDate.tsx`](../../src/pages/BlindDate.tsx) и пункт меню [`src/components/Layout.tsx:26`](../../src/components/Layout.tsx#L26). «У костра» остаётся клиентским сценарием по `/api/matches` без отдельной серверной таблицы. У нового свидания есть дефекты NEW-08…NEW-10. |
| 6 | Серверная выдача не учитывает возрастной диапазон и флаг «Любой возраст» | **Исправлено** | [`server/src/validation/schemas.ts:136-163`](../../server/src/validation/schemas.ts#L136-L163) принимает `min_age`, `max_age`, `any_age`; [`server/src/services/discover.ts:109-115`](../../server/src/services/discover.ts#L109-L115) применяет фильтр до пагинации; фронтенд передаёт параметры в [`src/pages/Dating.tsx:151-153`](../../src/pages/Dating.tsx#L151-L153). Дефект границы 100 лет — отдельный NEW-01. |
| 7 | Нет серверного поиска по переписке | **Не исправлено** | [`server/src/routes/matches.ts:43-49`](../../server/src/routes/matches.ts#L43-L49) отдаёт историю только по `matchId`, без поискового параметра; [`server/src/services/messages.ts:27-39`](../../server/src/services/messages.ts#L27-L39) выбирает все сообщения матча. В [`src/pages/Messages.tsx:116-123`](../../src/pages/Messages.tsx#L116-L123) поиск фильтрует только имена, `last_message` и уже загруженные сообщения. Передача поискового параметра в API результат не меняет. |
| 8 | `SameSite=Lax` может не отправлять cookie при cross-site размещении | **Не исправлено** (задокументировано) | [`server/src/auth/cookies.ts:11`](../../server/src/auth/cookies.ts#L11) по-прежнему `sameSite: 'lax'`. Ограничение описано в [`server/README.md:122`](../../server/README.md#L122). Реальный cross-site-сценарий не проверялся. |
| 9 | `clearCookie` не передаёт `secure` в production | **Не исправлено** | [`server/src/auth/cookies.ts:17-19`](../../server/src/auth/cookies.ts#L17-L19): `clearCookie` вызывается только с `path` и `sameSite`, без `secure`/`httpOnly`. |
| 10 | Гонка принятия стрелы и взаимного лайка | **Исправлено** | [`server/src/services/cupid.ts:179-181`](../../server/src/services/cupid.ts#L179-L181) и [`server/src/services/likes.ts:19`](../../server/src/services/likes.ts#L19) используют парный `pg_advisory_xact_lock`; тест гонки в `server/tests/cupid.test.ts` проходит. |

### 3.2. Security review follow-up от 2026-12-19 (`a69b6bd`)

| # | Старое замечание | Статус на `97f0105` | Доказательство и комментарий |
|---|---|---|---|
| 1 | Pending-стрелы после блокировки, принятие после блокировки, повтор после отказа | **Не исправлено** | Дубль Security #1; код по существу не изменился: [`blocks.ts:5-29`](../../server/src/services/blocks.ts#L5-L29), [`cupid.ts:123-129`](../../server/src/services/cupid.ts#L123-L129), [`cupid.ts:158-215`](../../server/src/services/cupid.ts#L158-L215). |
| 2 | `req.ip` без настроенного `trust proxy` | **Не исправлено** (задокументировано) | [`server/src/middleware/authRateLimit.ts:17`](../../server/src/middleware/authRateLimit.ts#L17) использует `req.ip`; в [`server/src/app.ts`](../../server/src/app.ts) `trust proxy` не настроен. Предупреждение есть в [`server/README.md:123`](../../server/README.md#L123). После удаления IP-лимита входа это особенно важно для регистрации. |
| 3 | Публичные пароли демо-сидов и отсутствие `is_demo` | **Частично исправлено** | Флаг `is_demo` добавлен в [`server/migrations/008_blind_dates.sql:1-2`](../../server/migrations/008_blind_dates.sql#L1-L2) и выставляется сидом ([`server/seeds/001_demo.ts:200-211`](../../server/seeds/001_demo.ts#L200-L211)). Пароли по-прежнему лежат открытым текстом в репозитории ([`001_demo.ts:50-136`](../../server/seeds/001_demo.ts#L50-L136): `demo1234`, `yulia1234`, `anna1234` и др.), отдельной защиты от запуска сидов в production нет. |
| 4 | `SameSite=Lax` для cross-site | **Не исправлено** (задокументировано) | Дубль Security #8; см. [`cookies.ts:11`](../../server/src/auth/cookies.ts#L11), [`server/README.md:122`](../../server/README.md#L122). |
| 5 | Блокировка email после 5 неудачных входов как вектор DoS | **Не исправлено** (принятый компромисс) | Механика сохранена и срок блокировки увеличен до 24 часов: [`authRateLimit.ts:95-103`](../../server/src/services/authRateLimit.ts#L95-L103), [`124-126`](../../server/src/services/authRateLimit.ts#L124-L126), вызовы в [`auth.ts:107-121`](../../server/src/services/auth.ts#L107-L121). Runtime-проба: 6-я попытка получает `429 Retry-After: 86400`. Восстановления аккаунта и мониторинга нет; это осознанный компромисс из `spec.md`, но он блокирует почту на сутки. |

### 3.3. Code cleanup review от 2026-12-19 (`cef4cc2`)

| # | Старая группа неиспользуемых экспортов | Статус на `97f0105` | Доказательство |
|---|---|---|---|
| 1 | `Me`, `me` из `src/data.ts` | **Исправлено** | Файл `src/data.ts` отсутствует; сборка и typecheck проходят. |
| 2 | `Sender`, `Message`, `Chat`, `firstChats` из `src/data.ts` | **Исправлено** | Файл удалён. |
| 3 | `Filters` из `src/data.ts` | **Исправлено** | Файл удалён. |
| 4 | `cities`, `interestOptions`, `goals`, `genders` из `src/data.ts` | **Исправлено** | Файл удалён. |
| 5 | `is_possible` из `src/data.ts` | **Исправлено** | Файл удалён. |

### 3.4. Project improvement recommendations от 2026-12-19 (`7de36d7`)

| # | Старая рекомендация | Статус на `97f0105` | Доказательство и комментарий |
|---|---|---|---|
| 1 | Разбить security-задачу и закрыть приоритетные риски | **Частично исправлено** | Сделаны dummy Argon2, лимит регистрации, парный lock, серверные фильтры возраста, `is_demo` и «Свидание вслепую». Не закрыты: pending-стрелы после блокировки, `trust proxy`, `SameSite`/`Secure`/`clearCookie`, жалобы, серверный поиск, security-заголовки, `413`, публичные фото/внешний `photo_url`; IP-лимит входа — регрессия (Security #3). |
| 2 | Загружать фото профиля на сервер вместо временного `blob:` | **Исправлено** | Фронтенд конвертирует файл в WebP и вызывает `uploadPhoto` ([`src/api.ts:135-141`](../../src/api.ts#L135-L141), [`src/pages/Profile.tsx:82-99`](../../src/pages/Profile.tsx#L82-L99)); сервер проверяет WebP/2 МБ и хранит в `user_photos` ([`server/src/routes/me.ts:26-35`](../../server/src/routes/me.ts#L26-L35), [`server/src/services/photos.ts:20-34`](../../server/src/services/photos.ts#L20-L34)). Остаточные риски — NEW-02 и NEW-05. |
| 3 | Наладить интеграционные тесты и покрытие | **Частично исправлено** | 14 серверных тестовых файлов, 136 тестов, `135/136`; настроены coverage и CI-шаг `test:coverage`. Тест возраста 100 лет всё ещё падает (NEW-01), поэтому прогон не зелёный. Покрытие: 95.81% statements, 91.42% branches, 98.61% functions, 97.60% lines. |
| 4 | Добавить тесты фронтенда | **Исправлено** | 14 тестовых файлов, `76/76` тестов проходят (`yarn test`); покрыты формы, страницы, доступность, Стрелы Купидона, «Свидание вслепую» и ключевые состояния. |
| 5 | Привести реализацию в соответствие спецификации | **Частично исправлено** | Добавлены «Свидание вслепую» и `is_demo`; остаются жалобы вне свидания (#4), серверный поиск (#7), меню «⋯» с жалобой/блокировкой в карточке и чате, UI принятия/отклонения Стрел (NEW-11), дефект возраста 100 лет (NEW-01) и новые дефекты свидания (NEW-08…NEW-10). |
| 6 | Удалить подтверждённый неиспользуемый код из `src/data.ts` | **Исправлено** | Файл `src/data.ts` отсутствует, сборка и проверки проходят. |

### 3.5. Dependency vulnerability scan от 2026-12-19 (`7dac260`)

| # | Уязвимость | Статус на `97f0105` | Доказательство |
|---|---|---|---|
| 1 | `react-router` advisory 1124268, Moderate (CVE-2025-68470 bypass): open redirect через обратный слэш в `<Link>` и `useNavigate`; патч `>=7.18.0` | **Не исправлено** | Установлен `react-router@6.30.6` (транзитивно через `react-router-dom@6.30.6`); `yarn audit` корня по-прежнему находит advisory. |
| 2 | `react-router` advisory 1124272, Moderate: Arbitrary Constructor Injection через `deserializeErrors()` при SSR hydration; патч `>=7.18.0` | **Не исправлено** | Версия 6.30.6, обновление до 7.x не выполнено. |
| 3 | `react-router` advisory 1251023, Moderate (CVE-2026-53669 / CVE-2026-40181 bypass): open redirect через таб-символ в путях `redirect()`; патч `>=7.18.3` | **Не исправлено** | Версия 6.30.6 уязвима; миграция на React Router 7 не выполнена. |
| 4 | `react-router` advisory 1251043, High: polynomial-time ReDoS в `matchPath`/`matchRoutes` при обработке trailing slash; патч `>=7.18.3` | **Не исправлено** | Версия 6.30.6 уязвима; `yarn audit` корня подтверждает High. |

Дополнительно: старая рекомендация добавить `yarn audit` в CI не выполнена — в `.github/workflows/ci.yml` шага аудита зависимостей нет. `server/` по-прежнему чист (`0` уязвимостей). `parse5` из прошлого аудита больше не находится (см. NEW-06).

### 3.6. Новые находки аудита 2026-12-23 (`NEW-01…NEW-07`)

| ID | Замечание | Статус на `97f0105` | Доказательство и комментарий |
|---|---|---|---|
| NEW-01 | CHECK возраста 100 лет и рассинхронизация TZ; падающий тест | **Не исправлено** | [`server/migrations/001_init.sql:29-30`](../../server/migrations/001_init.sql#L29-L30) и [`server/src/validation/schemas.ts:30-38`](../../server/src/validation/schemas.ts#L30-L38) не изменены. `yarn test` в `server/` падает на `tests/auth.test.ts > POST /api/auth/register > возраст 18 и 100 принимается` (`expected 201, got 422`); SQL-проверка `DATE '1926-12-22' >= DATE '2026-12-23' - INTERVAL '100 years'` возвращает `false`. |
| NEW-02 | Публичная выдача фото скрытых и заблокированных пользователей | **Не исправлено** | [`server/src/app.ts:51`](../../server/src/app.ts#L51) подключает `/api/photos` без `auth`; [`server/src/routes/photos.ts:7-31`](../../server/src/routes/photos.ts#L7-L31) и [`server/src/services/photos.ts:36-44`](../../server/src/services/photos.ts#L36-L44) не проверяют владельца, `is_hidden` или блокировку. Runtime-проба: скрытый профиль отдаёт фото анонимно `200 image/webp`, при этом `/api/discover` без токена — `401`. |
| NEW-03 | Слишком большое тело JSON/фото возвращает `500 INTERNAL` вместо `413` | **Не исправлено** | [`server/src/app.ts:36`](../../server/src/app.ts#L36), [`server/src/routes/me.ts:26-35`](../../server/src/routes/me.ts#L26-L35), [`server/src/middleware/error.ts:13-34`](../../server/src/middleware/error.ts#L13-L34) не обрабатывают `entity.too.large`/HTTP `413`. Runtime-проба: JSON ~110 КБ и WebP `2 МБ + 10 байт` возвращают `500 INTERNAL`. |
| NEW-04 | Отсутствуют базовые security-заголовки HTTP-ответов | **Не исправлено** | [`server/src/app.ts:19-34`](../../server/src/app.ts#L19-L34) выставляет только CORS/`Vary` и отключает `x-powered-by`; `nosniff`, frame/CSP, `Referrer-Policy`, `Permissions-Policy`, HSTS отсутствуют. Runtime-проверка `GET /api/health` подтверждает отсутствие заголовков. |
| NEW-05 | Произвольный внешний `photo_url` обходит серверную обработку фото | **Не исправлено** | [`server/src/validation/schemas.ts:18-23`](../../server/src/validation/schemas.ts#L18-L23) разрешает любую строку ≤500 символов кроме `blob:`; [`server/src/services/me.ts:107`](../../server/src/services/me.ts#L107), [`130-149`](../../server/src/services/me.ts#L130-L149) сохраняет её, а [`src/api.ts:143-150`](../../src/api.ts#L143-L150) возвращает внешний URL в `<img src>`. Runtime-проба: `PATCH /api/me` с `https://example.com/pixel.png` принят (`200`) и возвращён в профиле. |
| NEW-06 | `parse5@7.3.0` (High, dev-only) | **Исправлено** | Более не актуально: в [`package.json:30`](../../package.json#L30) обновлён `jsdom` до `31.3.0`; `yarn audit --json` корня больше не содержит advisory `parse5` (остались только 4 `react-router`). |
| NEW-07 | Нет отдельного индекса `matches(user_b_id)` | **Не исправлено** | [`server/migrations/001_init.sql:52-59`](../../server/migrations/001_init.sql#L52-L59) содержит только PK и `UNIQUE (user_a_id, user_b_id)`; в новых миграциях индекса нет. `pg_indexes` временной БД подтверждает только эти два индекса. |

## 4. Новые проблемы

Новых подтверждённых проблем: **5** — 1 High, 2 Medium, 2 Low. Critical не обнаружено. В таблице и подразделах ниже — только новые находки этого аудита; остальные 19 открытых замечаний и 1 регрессия перечислены в разделе 3.

### Сводная таблица

| ID | Severity | Область | Кратко | Связь со старыми аудитами |
|---|---|---|---|---|
| NEW-08 | 🔴 High | Безопасность / «Свидание вслепую» | Активное свидание переживает блокировку; взаимный `like` создаёт матч и раскрывает анкету после блокировки | Security #1, #4; Follow-up #1; spec block/hide |
| NEW-09 | 🟡 Medium | Данные / модерация | Повторное свидание той же пары удаляет `blind_messages`, оценки, жалобу и `match_id` | Security #4; spec «Свидание вслепую» |
| NEW-10 | ⚪ Low | Надёжность | Очередь «Свидания вслепую» хранится только в памяти процесса | spec «Свидание вслепую»; эксплуатационная готовность |
| NEW-11 | 🟡 Medium | Функциональность / UI | Нет UI принятия/отклонения входящих Стрел Купидона и отдельного входящего списка | Security #1; Project #5; spec «Стрелы Купидона» |
| NEW-12 | ⚪ Low | Документация | `SECURITY.md` — шаблон, `server/README.md` содержит устаревшие лимиты/версии/API | Project #5; эксплуатационная готовность |

### NEW-08 — Обход блокировки в «Свидании вслепую» и создание матча после блокировки

- **Severity:** 🔴 High
- **Файлы/строки:** [`server/src/services/blindDate.ts:133-140`](../../server/src/services/blindDate.ts#L133-L140), [`server/src/services/blindDate.ts:374-376`](../../server/src/services/blindDate.ts#L374-L376), [`server/src/services/blindDate.ts:421-476`](../../server/src/services/blindDate.ts#L421-L476), [`server/src/services/blindDate.ts:478-529`](../../server/src/services/blindDate.ts#L478-L529), [`server/src/services/blocks.ts:5-29`](../../server/src/services/blocks.ts#L5-L29), [`server/src/routes/blindDate.ts:45-51`](../../server/src/routes/blindDate.ts#L45-L51)
- **Описание:** Если у пары уже есть активное «Свидание вслепую», блокировка одного участника не закрывает это свидание: `blockUser` только вставляет запись в `blocks` и удаляет лайки/матч. При этом `sendBlindMessage` проверяет `areBlocked` (строки 374–376), но `rateBlindDate` проверки блокировки не имеет. После блокировки оба участника могут отправить `POST /api/blind-date/rate { "rating": "like" }`; `revealDate` создаёт взаимные лайки, новый матч, переносит анонимные сообщения и выставляет статус `revealed`, не проверяя `blocks`. `stateFor` также не скрывает состояние/анкету после раскрытия.
- **Причина:** побочные эффекты блокировки не распространены на `blind_dates`, а критические операции оценки/раскрытия свидания не проверяют блокировку.
- **Последствия:** пользователь, который заблокировал другого, вопреки блокировке получает с ним матч, раскрытие имени/фото/анкеты и запись в «Сообщениях»; заблокированный может инициировать взаимодействие через свидание. Это нарушает ключевую гарантию безопасности и приватности `spec.md`.
- **Воспроизведение (выполнено):** два пользователя начали живое свидание; пользователь B заблокировал A через `POST /api/blocks`; оба отправили `POST /api/blind-date/rate` с `rating: "like"`. Оба запроса вернули статус `revealed`, был создан `match_id`, запись блокировки осталась в `blocks`. При этом отправка обычного сообщения в матче после этого блокируется проверкой в [`messages.ts:102-107`](../../server/src/services/messages.ts#L102-L107), но сам матч и раскрытая анкета уже созданы.
- **Рекомендация:** при блокировке закрывать/помечать активные `blind_dates` и удалять участника из очереди; проверять `areBlocked` в `rateBlindDate`, `revealDate` и при отдаче состояния (не раскрывать анкету/матч); запрещать создание матча и перенос истории при наличии блокировки; добавить интеграционные тесты для блокировки в обе стороны до и после оценки.
- **Связь:** Security #1 / Follow-up #1 (блокировка должна прекращать взаимодействие), Security #4 (жалобы), требования `spec.md` о скрытии/блокировке; в прошлом аудите свидания ещё не было.

### NEW-09 — Повторное «Свидание вслепую» с той же парой удаляет историю и данные жалобы

- **Severity:** 🟡 Medium
- **Файлы/строки:** [`server/src/services/blindDate.ts:287-319`](../../server/src/services/blindDate.ts#L287-L319), [`server/migrations/008_blind_dates.sql:4-19`](../../server/migrations/008_blind_dates.sql#L4-L19), [`server/src/services/blindDate.ts:248-285`](../../server/src/services/blindDate.ts#L248-L285)
- **Описание:** Таблица `blind_dates` имеет `UNIQUE (user_a_id, user_b_id)`. Если пара уже проводила свидание (закрытое, раскрытое или с жалобой), новая попытка `createBlindDate()` не создаёт новую запись: `INSERT ... ON CONFLICT DO NOTHING` не возвращает строку, после чего код находит существующую запись и в транзакции удаляет **все** `blind_messages` этой пары, а также сбрасывает `status = 'active'`, `a_rating = NULL`, `b_rating = NULL`, `reporter_id = NULL`, `report_reason = NULL`, `match_id = NULL`.
- **Причина:** одна строка `blind_dates` используется и как текущее состояние, и как единственная история пары; повторный старт реализован как необратимый сброс строки.
- **Последствия:** безвозвратно теряется анонимная переписка прошлого свидания и данные жалобы/модерации (`reporter_id`, `report_reason`); при повторном раскрытии истории может смешиваться со старым матчем, а модератор лишается следа первоначальной жалобы. Пользователь может повторно пожаловаться/закрыть пару, не оставив аудита.
- **Воспроизведение (по коду):** пара A/B проводит свидание и завершает его через `POST /api/blind-date/report` или `rate: "end"`; затем оба снова вызывают `POST /api/blind-date/start` (для живой или демо-пары). `findLiveCandidate` исключает только `status = 'active'`, а `findDemoCandidate` не исключает пару по истории, поэтому `createBlindDate` попадает в ветку `ON CONFLICT` и выполняет `DELETE FROM blind_messages` + сброс полей.
- **Рекомендация:** не переиспользовать строку с историей: хранить отдельные записи свиданий/попыток (или отдельную таблицу `blind_date_events`/`reports`) и активную пару проверять отдельным запросом; никогда не удалять сообщения и жалобы при старте нового свидания; добавить тест «закрыть/пожаловаться → начать снова → старая история и жалоба сохранены».
- **Связь:** Security #4 (отсутствие полноценного аудита жалоб), требования `spec.md` к «Свиданию вслепую»; новый дефект, появившийся вместе с реализацией свидания.

### NEW-10 — Очередь «Свидания вслепую» хранится только в памяти процесса

- **Severity:** ⚪ Low
- **Файлы/строки:** [`server/src/services/blindDate.ts:98-103`](../../server/src/services/blindDate.ts#L98-L103), [`server/src/services/blindDate.ts:228-246`](../../server/src/services/blindDate.ts#L228-L246), [`server/src/services/blindDate.ts:321-342`](../../server/src/services/blindDate.ts#L321-L342), [`server/src/services/blindDate.ts:348-350`](../../server/src/services/blindDate.ts#L348-L350)
- **Описание:** `const waitingQueue = new Set<number>()` — обычное множество в памяти одного Node.js-процесса. Оно не сохраняется в PostgreSQL/Redis и не синхронизируется между процессами; очистка/изменение очереди происходят только в памяти (`cleanupQueue()`, `clearBlindDateQueue()` для тестов, `DELETE /api/blind-date`, оценки и жалоба).
- **Причина:** для простоты очередь реализована in-memory, хотя остальное состояние приложения хранится в PostgreSQL.
- **Последствия:** перезапуск сервера или деплой теряет всех ожидающих пользователей; при горизонтальном масштабировании/нескольких инстансах пользователь на инстансе A не попадёт в пару с ожидающим на инстансе B; после рестарта `GET /api/blind-date` может вернуть `none`, и пользователю придётся начинать поиск заново. В одном процессе гонки частично ограничены синхронными операциями, но межпроцессной блокировки нет.
- **Воспроизведение (по коду/архитектуре):** `POST /api/blind-date/start` при отсутствии пары добавляет `userId` в `waitingQueue`; после перезапуска процесса множество пустое, хотя в БД пользователь остаётся без активной записи. Многопроцессный сценарий в этом аудите не поднимался (см. ограничения).
- **Рекомендация:** перенести очередь в PostgreSQL (таблица с `user_id`, временем постановки и статусом) или во внешнее хранилище с атомарным подбором пары и блокировкой; очищать по `is_hidden`/активности в БД; добавить тест перезапуска/двух инстансов.
- **Связь:** требования `spec.md` к очереди «Свидания вслепую»; эксплуатационная готовность.

### NEW-11 — Нет UI принятия/отклонения входящих Стрел Купидона

- **Severity:** 🟡 Medium
- **Файлы/строки:** [`server/src/routes/cupid.ts:9-38`](../../server/src/routes/cupid.ts#L9-L38), [`src/pages/Dating.tsx:529-536`](../../src/pages/Dating.tsx#L529-L536), [`src/pages/Messages.tsx:18-123`](../../src/pages/Messages.tsx#L18-L123), [`src/pages/Messages.test.tsx:194-203`](../../src/pages/Messages.test.tsx#L194-L203), [`src/api.ts:223`](../../src/api.ts#L223)
- **Описание:** Серверный API умеет отдавать входящие pending-стрелы (`GET /api/cupid`), принимать (`POST /api/cupid/:id/accept`) и отклонять (`POST /api/cupid/:id/decline`) их. Но в UI нет ни отдельного входящего списка, ни кнопок «Принять»/«Отклонить»: `Dating.tsx` лишь показывает информационный блок под карточкой, если у показанной анкеты есть `incoming_arrow`; `Messages.tsx` вообще не запрашивает `/api/cupid`. Тест [`Messages.test.tsx:194-203`](../../src/pages/Messages.test.tsx#L194-L203) прямо фиксирует отсутствие Стрел и кнопок «Принять/Отклонить» в сообщениях.
- **Причина:** после переноса отображения стрел в карточки «Знакомств» действие accept/decline не было добавлено; в `src/api.ts` есть только типы `CupidOverview`, но нет клиентских функций ответа на стрелу.
- **Последствия:** получатель не может принять или отклонить входящую стрелу в обычном сценарии: заявка остаётся `pending`, матч не создаётся, повторная отправка отправителем блокируется `ALREADY_REQUESTED`, а стрела может быть вообще не видна, если анкета отправителя не попала в текущую выдачу. Функциональность «Стрелы Купидона» неполна для пользователя, несмотря на рабочий API.
- **Воспроизведение (по коду/тестам):** в `Messages.test.tsx` проверяется, что `/api/cupid` не запрашивается, а кнопок `Принять`/`Отклонить` нет; в `Dating.tsx:529-536` у блока `cupid-arrival` только `strong` и `p`, без действий. При этом серверные тесты `cupid.test.ts` подтверждают работу accept/decline API.
- **Рекомендация:** добавить входящий inbox (в «Сообщениях» или отдельном блоке «Знакомств») с загрузкой `GET /api/cupid`, кнопками «Принять»/«Отклонить», обработкой ошибок `409 ALREADY_ANSWERED`, `403 BLOCKED`, `404 NOT_FOUND`, обновлением счётчиков и доступностью с клавиатуры; добавить клиентские и E2E-тесты. При этом закрыть Security #1 (проверка блокировки и запрет/правила повторной заявки).
- **Связь:** Project #5 (соответствие спецификации), Security #1 (pending-стрелы и блокировка), требования `spec.md` к «Стрелам Купидона»; старый README ошибочно утверждал, что заявка видна в «Сообщениях».

### NEW-12 — Устаревшая документация и шаблон `SECURITY.md`

- **Severity:** ⚪ Low
- **Файлы/строки:** [`SECURITY.md:1-21`](../../SECURITY.md#L1-L21), [`server/README.md:12`](../../server/README.md#L12), [`server/README.md:73`](../../server/README.md#L73), [`server/README.md:78-130`](../../server/README.md#L78-L130), [`README.md`](../../README.md), [`README.en.md`](../../README.en.md)
- **Описание:** `SECURITY.md` остаётся стандартным шаблоном GitHub: таблица поддерживаемых версий содержит вымышленные `5.1.x`/`4.0.x`, а раздел Reporting a Vulnerability содержит инструкции-заглушки. `server/README.md` утверждает `vite 6` в dev-зависимостях (фактически `8.4.4` в `server/package.json` и lock-файле), описывает старые лимиты входа «20 запросов за 15 минут на IP» и блокировку email на 15 минут (фактически IP-лимит входа удалён, блокировка почты — 24 часа), а таблица API не содержит часть фактических маршрутов (`/api/health`, `/api/me/photo`, `/api/photos/:userId`, `/api/matches/:id/read`, `/api/messages/unread`, `/api/blind-date/*`). На аудируемой ревизии `main@97f0105` корневые `README.md`/`README.en.md` также отставали от кода (React 18, отсутствие «Свидания вслепую» в маршрутах, неверные лимиты и утверждение о видимости Стрел в «Сообщениях»); в этой ветке они актуализированы.
- **Причина:** документация не обновлялась одновременно с изменениями auth-rate-limit, Express/Blind Date и обновлением зависимостей; шаблон `SECURITY.md` не заполнен.
- **Последствия:** участники и проверяющие получают неверные сведения о безопасности, лимитах и API; владельцы репозитория не знают, как сообщать об уязвимостях и какие версии поддерживаются. `server/README.md` и `SECURITY.md` в рамках этого аудита не изменялись из-за ограничения области правок.
- **Воспроизведение (по коду/документам):** сравнение `server/README.md:12` с [`server/package.json:39`](../../server/package.json#L39) и `server/yarn.lock`; `server/README.md:73` с [`server/src/routes/auth.ts:10-29`](../../server/src/routes/auth.ts#L10-L29) и [`authRateLimit.ts:95-126`](../../server/src/services/authRateLimit.ts#L95-L126); `server/README.md:1-130` с [`server/src/app.ts:38-51`](../../server/src/app.ts#L38-L51). В этой ветке корневые README обновлены, включая раздел поддержки `https://t.me/blizko_supp`, но `server/README.md` и `SECURITY.md` остались прежними.
- **Рекомендация:** заполнить `SECURITY.md` реальными поддерживаемыми версиями и каналом сообщения об уязвимостях (не выдумывая SLA/часы работы); синхронизировать `server/README.md` с текущими зависимостями, лимитами, API и ограничениями; проверять документацию при изменении контрактов в определении готовности.
- **Связь:** Project #5 (соответствие спецификации/документации), эксплуатационная готовность; предыдущий аудит также фиксировал устаревшие места в `server/README.md`.

### Риски и предложения (не подтверждённые дефекты)

- `yarn audit` не включён в CI: текущие 4 уязвимости `react-router` могут остаться незамеченными при следующем обновлении зависимостей. Рекомендуется добавить контролируемый аудит (с учётом допустимых severity) и план миграции на React Router 7.
- В проекте нет браузерных E2E-тестов (Playwright/axe-core), нагрузочных проверок и отдельного сканирования секретов; это ограничивает доказательность оценок a11y, производительности и безопасности.
- Отсутствие серверного отзыва JWT: logout очищает cookie, но уже выданный токен действует до истечения 7-дневного срока; это описано в старой эксплуатационной документации и остаётся риском при утечке токена.
- Индекс `matches(user_b_id)` (NEW-07) стоит проверить на репрезентативном объёме данных; на текущей тестовой БД деградация не подтверждена.
- Для production с несколькими инстансами потребуются общее хранилище очереди «Свидания вслепую» (NEW-10), настроенный `trust proxy`, HTTPS и проверка cross-site cookie; без этого локальный успешный сценарий не гарантирует корректность развёртывания.

## 5. Результаты проверок

| Проверка | Команда / окружение | Результат | Примечание |
|---|---|---|---|
| Ветка и дерево | `git status --short --branch` | ✅ Чисто на `docs/comprehensive-audit-readme-update` от `main@97f0105` | До внесения документационных изменений |
| Подготовка зависимостей | `yarn install --frozen-lockfile` в `server/` | ✅ OK | Установлены версии из `server/yarn.lock` (Express `5.3.0`, Vite `8.4.4`) |
| Frontend typecheck | `yarn typecheck` (корень) | ✅ OK | Без генерации файлов |
| Frontend lint | `yarn lint` (Biome) | ✅ OK | 97 файлов |
| Frontend format | `yarn format:check` | ✅ OK | 100 файлов |
| Frontend tests | `yarn test` (корень) | ✅ OK | 14 файлов, 76/76 тестов |
| Frontend build | `yarn build` (корень) | ✅ OK | Vite `6.4.6`, 54 модуля; `dist/` игнорируется Git |
| Server typecheck | `yarn typecheck` (`server/`) | ✅ OK | |
| Server build | `yarn build` (`server/`) | ✅ OK | `server/dist/` игнорируется Git |
| Server tests | `yarn test` (`server/`, временный PostgreSQL) | ❌ 1 failed / 135 passed | 14 файлов, 136 тестов; падение `tests/auth.test.ts > POST /api/auth/register > возраст 18 и 100 принимается` (`expected 201, got 422`) из-за NEW-01 |
| Server coverage | `yarn test:coverage --coverage.reportOnFailure` (временный PostgreSQL) | ⚠️ 135/136, coverage сформирован | Statements 95.81% (756/789), branches 91.42% (480/525), functions 98.61% (142/144), lines 97.60% (692/709) |
| Root dependency audit | `yarn audit --json` (корень) | ❌ 4 уязвимости | 3 Moderate + 1 High, все `react-router@6.30.6` (advisory 1124268, 1124272, 1251023, 1251043); `parse5` отсутствует |
| Server dependency audit | `yarn audit --json` (`server/`) | ✅ 0 уязвимостей | 286 пакетов |
| Security headers | `GET /api/health` через `supertest` | ⚠️ Нет security-заголовков | Подтверждает NEW-04 |
| Oversized JSON | `POST /api/auth/register`, тело ~110 КБ | ❌ `500 INTERNAL` | Ожидался `413`; NEW-03 |
| Oversized WebP | `POST /api/me/photo`, `2 МБ + 10 байт` | ❌ `500 INTERNAL` | Ожидался `413`; NEW-03 |
| Hidden photo access | Загрузка WebP → `is_hidden: true` → анонимный `GET /api/photos/:id` | ❌ `200 image/webp` | `GET /api/discover` без токена — `401`; NEW-02 |
| External photo URL | `PATCH /api/me { photo_url: "https://example.com/pixel.png" }` | ❌ `200`, значение сохранено | NEW-05 |
| Login rate limiting | 6 неверных входов по 6 email; затем 5 неверных по одному email + 6-я попытка | ❌ нет IP-лимита / `429` на 6-ю попытку email | Подтверждает регрессию Security #3 и поведение Follow-up #5 (`Retry-After: 86400`) |
| Cupid block/resend | Pending-стрела → блокировка → `GET /api/cupid`, `accept`, повторная отправка после `decline` | ❌ стрела видна, accept `200` и матч, resend `201` | Подтверждает Security #1 / Follow-up #1 |
| Reports API | `GET /api/reports` | ❌ `404 NOT_FOUND` | Подтверждает Security #4 |
| Message search | `GET /api/matches/:id/messages?search=...` и UI | ❌ серверный параметр не поддерживается | Подтверждает Security #7 |
| Blind-date block bypass | Живое свидание → блокировка → оба `rate: like` | ❌ `revealed` и создан `match_id` | Подтверждает NEW-08 |
| Matches indexes | `pg_indexes` временной БД | ℹ️ Только PK и `(user_a_id, user_b_id)` | Отдельного индекса по `user_b_id` нет; NEW-07 |
| Мёртвый код | Проверка `src/data.ts` и сборка | ✅ Файл отсутствует | Старые cleanup-замечания закрыты |
| Lock-файлы | Проверка `package-lock.json`, `pnpm-lock.yaml` | ✅ Не найдены | Используется Yarn Classic |
| Root `test:coverage` | Скрипт в `package.json` | ⏸ Не запускался | Скрипт отсутствует в корневом `package.json`; покрытие собирается только для сервера |
| Ручной браузерный E2E | Два живых браузера, скрытие + чат + «Свидание вслепую» | ⏸ Не выполнялось | Нет браузерного стенда/второго живого пользователя в рамках аудита |
| Опубликованная ссылка / cross-site | `VITE_API_URL`, CORS, cookie, HTTPS, proxy | ⏸ Не выполнялось | Нет доступа к production-развёртыванию |
| Нагрузка / пентест / multi-instance | — | ⏸ Не выполнялось | Вне рамок локального source-аудита |

## 6. Оценки по направлениям

| Направление | Оценка | Обоснование |
|---|---|---|
| Соответствие `spec.md` / функциональность | **6.5 / 10** | Реализованы фильтры, стрелы, настройки, фото, «У костра» и «Свидание вслепую» с оценкой/жалобой/переносом истории; остаются жалобы вне свидания, серверный поиск, UI принятия/отклонения Стрел, меню жалобы/блокировки, дефект возраста 100 лет и новые дефекты свидания. |
| Безопасность и приватность | **5.5 / 10** | Есть Argon2id, dummy hash, регистрационный лимит, advisory lock, проверка блокировки в сообщениях; но IP-лимит входа — регрессия, подтверждён обход блокировки в свидании, открыты pending-стрелы, публичные фото, внешний `photo_url`, cookie/`trust proxy`, security-заголовки и demo-пароли. |
| Качество кода и типизация | **8 / 10** | `typecheck`, `lint`, `format:check`, обе сборки проходят; фронтенд на именованных экспортах; код структурирован; Express 5 и новые сервисы интегрированы. Снижение — сложность и дефекты жизненного цикла `blindDate` и отсутствие некоторых проверок на границах сервисов. |
| Тесты и CI | **7 / 10** | 76 фронтенд-тестов зелёные; серверное покрытие высокое, CI настроен и запускает `test:coverage`; но 1 серверный тест падает, не хватает тестов на блокировку/историю свидания, блокировку стрел, фото, внешний URL, лимиты входа и `413`; `yarn audit` в CI отсутствует. |
| Зависимости | **6 / 10** | Сервер чист, `parse5` устранён обновлением `jsdom`; но в корне остаются 4 уязвимости `react-router@6.30.6` (включая High) и требуется мажорная миграция 6.x → 7.x с регрессионными тестами. |
| Документация и эксплуатационная готовность | **6.5 / 10** | Корневые README актуализированы в этой ветке, индекс аудитов ведётся, архив сохранён; при этом `server/README.md` и `SECURITY.md` устарели/являются шаблоном, а часть ограничений (очередь в памяти, cookie, proxy, demo-сиды) остаётся не закрытой кодом. |

## 7. Рекомендации и план

### Приоритет 0 — исправить до следующей демонстрации/релиза

1. **NEW-08:** закрывать активное «Свидание вслепую» и удалять из очереди при блокировке; проверять `areBlocked` в `rateBlindDate`/`revealDate`/выдаче состояния; не создавать матч и не раскрывать анкету после блокировки; покрыть тестами оба направления блокировки.
2. **NEW-01:** исправить `CHECK` возраста и синхронизировать расчёт возраста между приложением и PostgreSQL; сделать тест возраста 100 детерминированным (фиксированное время/TZ) и получить зелёный серверный прогон.
3. **Security #3 / Follow-up #2, #4, #5:** вернуть контролируемый IP-лимит входа (с корректным `trust proxy` только для известных прокси), пересмотреть 24-часовую блокировку почты и восстановление/мониторинг, настроить `SameSite`/`Secure`/`clearCookie` для production; не запускать публичные демо-сиды без изоляции.
4. **Security #1 / Follow-up #1 + NEW-11:** отклонять/закрывать pending-стрелы при блокировке, проверять блокировку в `respondToArrow`, запретить или явно регламентировать повторную заявку после `declined`; добавить UI принятия/отклонения и входящий список.
5. **NEW-02 / NEW-05:** закрыть `/api/photos/:userId` авторизацией и проверкой `is_hidden`/блокировки/видимости; разрешить в `photo_url` только `null` или серверный путь владельца; выставлять `Cache-Control: private`; добавить тесты.

### Приоритет 1 — закрыть функциональные пробелы спецификации

6. **Security #4:** реализовать API, таблицу и UI жалоб (причина, сохранение в PostgreSQL, подтверждение), меню «⋯» с «Пожаловаться»/«Заблокировать» в карточке и чате; учесть NEW-09, чтобы жалобы и история не удалялись при повторном свидании.
7. **Security #7:** добавить серверный поиск по переписке с проверкой доступа только для участников матча и поиском по полной истории.
8. **NEW-09 / NEW-10:** разделить активное состояние и историю свиданий, не удалять `blind_messages`/жалобы/оценки при повторном старте; перенести очередь в PostgreSQL или внешнее хранилище с атомарным подбором и тестами рестарта/двух инстансов.
9. **Security #3 (функциональная часть):** обновить/проверить поведение `accept_cupid_arrows` после появления UI — заявка должна быть discoverable и обрабатываемой во всех состояниях.

### Приоритет 2 — надёжность, зависимости и документация

10. **NEW-03 / NEW-04:** обрабатывать `entity.too.large` → `413` и добавить security-заголовки; покрыть интеграционными тестами.
11. **Dependency #1–#4:** запланировать миграцию `react-router-dom` 6.x → 7.x с регрессионным тестированием роутов и ссылок; добавить `yarn audit` в CI; проверить `matches(user_b_id)` на нагрузке (**NEW-07**).
12. **Документация:** синхронизировать `server/README.md` с фактическими лимитами/версиями/API и заполнить `SECURITY.md` реальными поддерживаемыми версиями и каналом сообщения об уязвимостях; поддерживать актуальность корневых README и раздела поддержки `https://t.me/blizko_supp`.
13. После исправлений повторить ручной чек-лист из `AGENTS.md` в обоих режимах запуска (локально через Vite proxy и по опубликованной ссылке с `VITE_API_URL`/CORS/HTTPS) и добавить браузерные E2E-проверки ключевых сценариев.

## 8. Сравнение с предыдущими аудитами

| Отчёт | Ревизия | Было при аудите | Что изменилось к `97f0105` |
|---|---|---|---|
| Security review (2026-12-19) | `03235c1` | 10 security-находок, в том числе отсутствие rate limit, dummy hash, фильтров возраста, жалоб, слепого свидания, серверного поиска | #2, #6, #10 исправлены; #5 частично; #3 — регрессия (IP-лимит входа удалён, email-lock 24 часа); #1, #4, #7, #8, #9 остаются; появились новые фото/ошибки/заголовки и дефекты свидания |
| Security follow-up (2026-12-19) | `a69b6bd` | 5 открытых вопросов по блокировкам, proxy, сидам, cookie, email-lockout | #3 частично (`is_demo` добавлен, пароли публичны); #1, #2, #4, #5 остаются; #1 и #4 — дубли security review |
| Code cleanup review (2026-12-19) | `cef4cc2` | Неиспользуемые экспорты `src/data.ts` | Файл удалён, все 5 групп закрыты |
| Project recommendations (2026-12-19) | `7de36d7` | 6 рекомендаций по безопасности, фото, тестам, UI, спецификации, очистке | #2, #4, #6 выполнены; #1, #3, #5 частично; серверный тест всё ещё не полностью зелёный; добавлены «Свидание вслепую» и `is_demo` |
| Dependency vulnerability scan (2026-12-19) | `7dac260` | 4 уязвимости `react-router` (3 Moderate, 1 High), `server/` чист | 4 уязвимости `react-router` не исправлены; `parse5` High (dev) устранён обновлением `jsdom`; `server/` по-прежнему чист |
| Comprehensive audit (2026-12-23) | `be8ce37` | 30 записей из старых отчётов + 7 новых проблем (1 High dev-only, 2 Medium, 3 Low, 1 Informational) | 37 записей: 12 исправлено, 5 частично, 19 не исправлено, 1 регрессия; 5 новых проблем (1 High, 2 Medium, 2 Low); Express 5, «Свидание вслепую», `is_demo`, недельный лимит Стрел |
| **Текущий аудит (2026-12-26)** | **`97f0105`** | — | **37 записей проверено: 12 исправлено, 5 частично, 19 не исправлено, 1 регрессия, 0 не проверено; 5 новых проблем (1 High, 2 Medium, 2 Low)** |

## 9. Сведения, перенесённые из предыдущих аудитов и текущей ветки

- **Исторические ревизии и issue-ссылки:** security review — `03235c1` (issue #39); security review follow-up — `a69b6bd` (issue #39); code cleanup review — `cef4cc2` (issue #40); project improvement recommendations — `7de36d7` (issues #39, #40, #45, #46, #47); dependency vulnerability scan — `7dac260` (без issue). Ссылки имеют вид `https://github.com/Daniil-Chepurnikh/WebDevCourseRIS25-1-TeamProject-DatingSite/issues/<номер>`. Отчёт `2026-12-23-comprehensive-audit.md` сохранён без изменений как исторический снимок.
- **Прежние выводы по коду:** неиспользуемые импорты, отключённые тесты (`.only`, `.skip`, `.todo`) и закомментированные блоки кода в рамках повторной проверки не обнаружены; `package-lock.json` и `pnpm-lock.yaml` отсутствуют; `src/data.ts` удалён.
- **Игнорируемые локальные артефакты:** `node_modules/`, `server/node_modules/`, `dist/`, `server/dist/`, `server/coverage/` не отслеживаются Git и не должны коммититься. Временная PostgreSQL и JSON-выводы проверок находились вне репозитория.
- **Эксплуатационные ограничения из `server/README.md`:** помимо `SameSite`, `trust proxy`, HTTPS/`JWT_SECRET`/`CORS_ORIGIN` и публичных демо-сидов остаётся отсутствие серверного отзыва JWT (logout очищает cookie, но выданный токен действует до истечения срока), а также отражённые выше pending-стрелы после блокировки, отсутствие общих жалоб, серверного поиска и ограничения «Свидания вслепую».
- **Изменения документации в ветке `docs/comprehensive-audit-readme-update`:** создан этот отчёт; `docs/audits/README.md` разделяет текущий и исторический снимки; `README.md` и `README.en.md` актуализированы по версиям, маршрутам, API, лимитам, тестам и ограничениям, в оба README добавлен раздел поддержки с проверенной ссылкой `https://t.me/blizko_supp` и соответствующие пункты оглавления. `server/README.md` и `SECURITY.md` не изменялись в рамках ограниченной области правок и зафиксированы в NEW-12.
- **Прежние проверки:** security review отмечал прохождение typecheck обеих частей и блокировку локального прогона серверных тестов неверными credentials PostgreSQL; в текущем аудите credentials временной БД настроены, тесты и покрытие реально запущены (см. раздел 5).
