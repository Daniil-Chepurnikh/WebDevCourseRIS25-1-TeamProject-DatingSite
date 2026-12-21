<p align="center">
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/html5/html5-original.svg" width="64" height="64" alt="HTML5" />
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/css3/css3-original.svg" width="64" height="64" alt="CSS3" />
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/typescript/typescript-original.svg" width="64" height="64" alt="TypeScript" />
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/react/react-original.svg" width="64" height="64" alt="React" />
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/nodejs/nodejs-original.svg" width="64" height="64" alt="Node.js" />
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/postgresql/postgresql-original.svg" width="64" height="64" alt="PostgreSQL" />
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/yarn/yarn-original.svg" width="64" height="64" alt="Yarn" />
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/githubactions/githubactions-original.svg" width="64" height="64" alt="GitHub Actions" />
</p>

<h1 align="center">
  💘 Сайт знакомств «Близко»
</h1>

<p align="center">
  <b>Учебный сервис знакомств: анкеты, поиск по интересам и городу, взаимные симпатии, совпадения и личные сообщения.</b>
</p>

<p align="center">
  <img src="https://api.dicebear.com/7.x/avataaars/svg?seed=Blizko&backgroundColor=b6e3f4&clothingColor=feebc3&hairColor=ffdbac&facialHairColor=000000&skinColor=d2a177" width="120" height="120" alt="Близко маскот" />
</p>

<p align="center">
  <a href="README.en.md">🇬🇧 English version</a> · <a href="spec.md">spec.md</a> · <a href="intent.md">intent.md</a> · <a href="AGENTS.md">AGENTS.md</a>
</p>

---

## 👥 Команда

| 👤 Азими Ахад | 👤 Бабиков Никита | 👤 Бузанаков Айрат | 👤 Паклин Артём | 👤 Чепурных Даниил |
|:-------------:|:-----------------:|:------------------:|:---------------:|:------------------:|
| РИС25-2 | РИС25-2 | РИС25-2 | РИС25-2 | РИС25-1 |

> НИУ ВШЭ Пермь — учебный бригадный проект по Web-разработке.

---

> [!IMPORTANT]
> 🔒 **Раздел «Знакомства» открывается только после заполнения обязательных полей анкеты.**
>
> 🚫 **Дизлайк после матча запрещён** — матч и история переписки сохраняются.
>
> 🙈 **Скрытая анкета уходит из выдачи**, но история её чатов остаётся доступна для чтения.

---

## 📑 Содержание

- [📖 О проекте](#о-проекте)
- [🖥️ Фронтенд](#фронтенд)
  - [⚛️ React](#реакт)
  - [🧭 Маршрутизация](#маршрутизация)
  - [🔄 Состояние](#состояние)
  - [🎨 Вёрстка и стили](#вёрстка-и-стили)
  - [♿ Доступность](#доступность)
- [⚙️ Бэкенд](#бэкенд)
  - [🧱 Стек](#стек)
  - [🚀 Быстрый старт](#быстрый-старт)
  - [🔌 API](#api)
  - [🤔 Принятые решения](#принятые-решения)
- [🏗️ Инфраструктура](#инфраструктура)
  - [📦 Пакетный менеджер](#пакетный-менеджер)
  - [🟢 Node.js](#nodejs)
  - [🔷 TypeScript](#typescript)
  - [⚡ Сборщик](#сборщик)
  - [🤖 CI](#ci)
- [🧪 Тестирование](#тестирование)
- [✅ Проверка демо](#проверка-демо)
- [📊 Статус аудитов](#статус-аудитов)

---

## 📖 О проекте

Учебный бригадный проект по Web-разработке НИУ ВШЭ Пермь. Разработка сайта знакомств со созданием страниц пользователей, поиском по интересам и модерацией контента.

> Проект описан в трёх ключевых документах:

| Документ | Описание |
|----------|----------|
| 📝 [intent.md](intent.md) | Замысел: проблема, целевая аудитория, ограничения |
| 📘 [spec.md](spec.md) | Финальная спецификация первого выпуска (v3): архитектура, маршруты, авторизация, знакомства, симпатии, сообщения, настройки |
| 🤖 [AGENTS.md](AGENTS.md) | Правила ведения репозитория и инструкции для участников и ИИ-агентов |

---

## 🖥️ Фронтенд

### ⚛️ React

Установлен **React 18**. Приложение одностраничное: точка входа `src/main.tsx` монтирует `App` в `#root`. Компоненты разделены на `src/components/` (Avatar, Icon, Layout, Logo, Tile) и `src/pages/` (Landing, Auth, Dating, Likes, Messages, Profile, Settings, Campfire).

Анкеты из `src/data.ts` используются для декоративного наполнения и демо-разделов. Регистрация, профиль, настройки, знакомства, сообщения и стрелы работают с серверным API. «Симпатии» и «У костра» пока используют локальные демонстрационные данные.

> [!IMPORTANT]
> ✅ **Строгая типизация** во всех файлах: включены `strict`, `noUnusedLocals`, `noUnusedParameters`. Проверка типов — обязательная часть сборки.

### 🧭 Маршрутизация

Используется `react-router-dom` 6. Маршруты:

| Путь | Страница |
|------|----------|
| `/` | Главная (`Landing`) |
| `/login`, `/register` | Авторизация и регистрация (`Auth`) |
| `/app` | Знакомства (`Dating`) |
| `/app/likes` | Симпатии (`Likes`) |
| `/app/campfire` | У костра (`Campfire`) |
| `/app/messages` | Сообщения (`Messages`) |
| `/app/profile` | Мой профиль (`Profile`) |
| `/app/settings` | Настройки (`Settings`) |

Неизвестные маршруты редиректят на главную (catch-all `Route`), чтобы при опечатке в адресе пользователь не оставался на пустой странице.

### 🔄 Состояние

Внешний стейт-менеджер не использован: состояние живёт в компонентах через `useState` (фильтры знакомств, активный диалог, черновик сообщения, редактирование профиля). Данные загружаются из REST API; общего клиентского кэша и автоматического обновления чатов пока нет.

### 🎨 Вёрстка и стили

Стили — один файл `src/styles.css` с дизайн-токенами в `:root` (базовая палитра: тёплый светлый фон + чернила + розовый акцент; для тёмной темы, высокого контраста и режима для дальтоников предусмотрены отдельные наборы токенов). Использованы **CSS Grid** (макет приложения, сетки карточек) и **Flexbox** (панели, кнопки, чаты).

📱 **Адаптивность:** на планшетах и телефонах сайдбар превращается в нижнюю панель, сетки схлопываются в одну колонку.

🎬 **Анимации** (плавные переходы у кнопок, анимированные переключатели в настройках) отключаются при `prefers-reduced-motion: reduce` — для пользователей, которые не любят много движения.

### ♿ Доступность

- 🏷️ Семантическая разметка и атрибуты доступности: `aria-label`, `aria-pressed`, `aria-current`, `role="alert"`, `role="status"`, `role="switch"`, `role="progressbar"`;
- 👁️ На каждой странице прямо под логотипом — крупный переключатель режимов в форме глаза: тёмная тема, высокий контраст, режим для дальтоников (палитра Okabe–Ito и текстовые подсказки вместо опоры на цвет), режим для слабовидящих и масштаб текста 100–200%;
- 💾 Выбранные режимы отображения сохраняются в `localStorage` (`blizko.a11y.v1`) и применяются до первой отрисовки, без хранения аккаунтов, паролей или переписки;
- ⌨️ Управляющие элементы доступны с клавиатуры, видимый фокус через `:focus-visible`;
- 📝 Подписи полей формы и подсказки (`hint`) связаны через `label`;
- 🎯 Контраст цветов и размеры шрифтов подбирались по ориентиру **WCAG 2.2 AA** для всех комбинаций темы, контраста, дальтонизма и масштаба текста (см. `spec.md`);
- 🙈 Декоративные элементы скрыты от скринридеров (`aria-hidden`).

---

## ⚙️ Бэкенд

Серверная часть находится в [`server/`](server/README.md): Node.js + TypeScript (strict), Express 4, PostgreSQL 16, без ORM.

> [!TIP]
> 📚 Подробная документация API, принятые решения и раздел безопасности — в [`server/README.md`](server/README.md).

### 🧱 Стек

| Компонент | Технология |
|-----------|------------|
| 🟢 Runtime | Node.js >= 20, TypeScript strict |
| 🚂 Фреймворк | Express 4, PostgreSQL 16 (драйвер `pg` с пулом) |
| 🔐 Безопасность | `argon2` (argon2id) для паролей, `jsonwebtoken` (HS256) для сессий |
| ✅ Валидация | `zod` для валидации, `date-fns` для расчёта возраста |
| 🗄️ База данных | Миграции (`server/migrations/`), сиды (`server/seeds/`), интеграционные тесты (`server/tests/`) |

### 🚀 Быстрый старт

```bash
cd server
cp .env.example .env
# отредактируйте DATABASE_URL / TEST_DATABASE_URL / JWT_SECRET

docker compose up -d db      # PostgreSQL 16, если есть Docker
yarn install
yarn migrate                # миграции, учёт в schema_migrations
yarn seed                   # идемпотентные демо-данные
yarn dev                    # http://localhost:3000
```

Если Docker недоступен, подойдёт любой локальный PostgreSQL 16+: создайте БД `blizko` и `blizko_test` и укажите их в `.env`.

### 🔌 API

Защищённые маршруты принимают `Authorization: Bearer <JWT>` или httpOnly-cookie `blizko_session` (её ставит логин/регистрация, браузерный клиент использует именно её).

| Метод | Путь | Auth | Описание |
|-------|------|------|----------|
| `POST` | `/api/auth/register` | — | Регистрация (транзакция) |
| `POST` | `/api/auth/login` | — | Логин, возвращает JWT и cookie |
| `POST` | `/api/auth/logout` | — | Сброс cookie |
| `GET` | `/api/reference` | — | Справочники городов и интересов |
| `GET` | `/api/me` | Bearer/cookie | Профиль, город, интересы |
| `PATCH` | `/api/me` | Bearer/cookie | Изменение профиля / скрытие анкеты |
| `POST` | `/api/me/heartbeat` | Bearer/cookie | Обновить `last_seen_at` |
| `GET` | `/api/discover` | Bearer/cookie | Фильтрованные анкеты, keyset-пагинация |
| `POST` | `/api/likes` | Bearer/cookie | Лайк/дизлайк (транзакция) |
| `GET` | `/api/matches` | Bearer/cookie | Матчи + online-статус |
| `GET` | `/api/matches/:id` | Bearer/cookie | Шапка чата + online |
| `GET` | `/api/matches/:id/messages` | Bearer/cookie | История сообщений |
| `POST` | `/api/matches/:id/messages` | Bearer/cookie | Отправка сообщения (транзакция) |
| `GET` | `/api/cupid` | Bearer/cookie | Остаток стрел + входящие заявки |
| `POST` | `/api/cupid` | Bearer/cookie | Отправить стрелу (транзакция) |
| `POST` | `/api/cupid/:id/accept` | Bearer/cookie | Принять заявку, открыть чат |
| `POST` | `/api/cupid/:id/decline` | Bearer/cookie | Отклонить заявку |
| `POST` | `/api/blocks` | Bearer/cookie | Блокировка (транзакция) |
| `DELETE` | `/api/blocks/:blocked_id` | Bearer/cookie | Снять блок |

Ошибки отдаются единообразно: `{ "error": { "code": "...", "message": "..." } }`. Коды: `VALIDATION`, `EMAIL_TAKEN`, `INVALID_CREDENTIALS`, `RATE_LIMITED`, `NOT_FOUND`, `FORBIDDEN`, `BLOCKED`, `HIDDEN`, `ALREADY_MATCHED`, `ALREADY_REQUESTED`, `ALREADY_ANSWERED`, `CUPID_LIMIT`, `CUPID_DISABLED`, `UNAUTHORIZED`, `INTERNAL`.

### 🤔 Принятые решения

> [!IMPORTANT]
> 🔒 **Пароли** хранятся только как argon2id-хэш; пароли, хэши и токены **не логируются**.
>
> 💉 **Все SQL-запросы параметризованные**; `.env` в `.gitignore`, в репозитории только `.env.example`.

- **Ограничение авторизации:** до 20 запросов входа за 15 минут на IP, до 5 регистраций в час на IP; после пяти неверных паролей email блокируется на 15 минут. Счётчики хранятся в PostgreSQL, неизвестный email проходит фиктивную Argon2-проверку.
- 🎯 **Гонка взаимных лайков:** пара пользователей сериализуется `pg_advisory_xact_lock`, `UNIQUE (user_a_id, user_b_id)` + `ON CONFLICT DO NOTHING` гарантируют один матч на пару.
- 🚫 **Дизлайк после матча запрещён:** `409 ALREADY_MATCHED`. Матч и история переписки не удаляются.
- 💘 **Стрелы Купидона:** лимит 3 в календарный месяц считается в PostgreSQL; кнопка в «Знакомствах» появляется только если остались стрелы и получатель включил приём. Лайк не требуется. Заявка видна в «Сообщениях», принятие создаёт матч, списание без возврата. После отклонения повторная заявка сейчас разрешена.
- 🙈 **Блокировка** удаляет лайки и матч вместе с историей сообщений; снятие блокировки историю не восстанавливает.
- 🙈 **Скрытая анкета** исчезает из выдачи, но общение в уже открытых чатах сохраняется.
- 🎂 **Возраст 18–100 лет** проверяется и в zod-схеме, и на уровне БД (`CHECK` на `birth_date`).

### Текущие ограничения

- «Свидание вслепую» и отправка жалоб пока не реализованы.
- «Симпатии» и «У костра» пока показывают локальные демо-данные, а не реальные матчи из API.
- Сообщения загружаются при открытии страницы; автоматического polling/WebSocket-обновления пока нет.
- Фото профиля сейчас сохраняется как временный `blob:` URL браузера, а не загружается в постоянное хранилище.
- Для публикации фронтенда и API на разных сайтах необходимо отдельно проверить авторизацию: cookie использует `SameSite=Lax`.

---

## 🏗️ Инфраструктура

### 📦 Пакетный менеджер

Используется **Yarn Classic**. Корневой фронтенд и `server/` — отдельные пакеты с собственными `yarn.lock`; Yarn Workspaces не настроены. Устанавливайте зависимости в обеих папках отдельно. CI использует `yarn install --frozen-lockfile` в каждой части.

### 🟢 Node.js

Минимальная версия зафиксирована в `engines` файла `server/package.json`: `>=20`. Проверено на 20 и 24.

### 🔷 TypeScript

Строгая конфигурация (`strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`) во фронтенде и на бэкенде. Для проверки типов добавлены команды `typecheck` (`tsc --noEmit`) в корневом `package.json` и в `server/package.json`.

### ⚡ Сборщик

Для фронтенда выбран **Vite**: быстрый dev-сервер и сборка продакшен-версии через `vite build`. Команды описаны в `scripts` корневого `package.json`: `dev`, `build` (с предварительной проверкой типов), `preview`, `typecheck`.

Локальная связка: `vite.config.ts` проксирует `/api` на `http://localhost:3000`; клиент (`src/api.ts`) шлёт запросы с `credentials: "include"` и использует httpOnly-cookie. Для опубликованной версии задайте `VITE_API_URL` (корень API, например `https://host/api`); шаблон — `.env.example` в корне. Логин и регистрация создают пользователя в PostgreSQL, «Знакомства» читают `/api/discover`, стрелы — `/api/cupid`, профиль и настройки — `/api/me`.

### 🤖 CI

GitHub Actions (`.github/workflows/ci.yml`) запускается на push во все ветки и pull request в `main`:

- 🖥️ **frontend**: `yarn install --frozen-lockfile`, `yarn lint`, `yarn format:check`, `yarn typecheck`, `yarn test`, `yarn build`;
- ⚙️ **server**: `yarn install --frozen-lockfile`, `yarn typecheck`, `yarn build` и `yarn test:coverage` на сервис-контейнере PostgreSQL 16. Отчёт покрытия сохраняется артефактом CI.

---

## 🧪 Тестирование

Тесты фронтенда используют **Vitest**, **jsdom** и **Testing Library**. Серверные интеграционные тесты используют **Vitest + Supertest**. `tests/globalSetup.ts` создаёт тестовую БД при необходимости и накатывает миграции; перед каждым серверным тестом выполняется `TRUNCATE ... RESTART IDENTITY CASCADE`.

### Запуск проверок фронтенда (из корня)

```bash
yarn test
yarn test:watch
```

> [!TIP]
> ✅ **Покрыто:** авторизация (включая cookie и logout), справочники, профиль, выдача знакомств, лайки, матчи, сообщения, Стрелы Купидона, блокировки, схемы валидации и сиды.

### Запуск серверных тестов

```bash
cd server
yarn test            # весь набор
yarn test:coverage   # тесты и отчёт покрытия
yarn test:watch      # режим наблюдения
```

Команда `yarn test:coverage` использует провайдер V8 от Vitest. Отчёт выводится в терминале и сохраняется в каталоге `coverage/` в форматах HTML и JSON Summary. Каталог покрытия не добавляется в Git.

Общий линтер и форматтер — **Biome**. `yarn lint` проверяет исходники обеих частей, `yarn format:check` проверяет форматирование, а `yarn format` применяет его. Аудиторские отчёты и issue-ссылки хранятся в [`docs/audits/`](docs/audits/README.md).

---

## ✅ Проверка демо

Чек-лист ручной проверки перед показом — в [spec.md](spec.md), раздел «Чек-лист проверки перед показом»: регистрация и повторный вход, заполнение анкеты, выдача анкет, лайки и совпадения, поиск по сообщениям, скрытая анкета, блокировка и независимость демо в другом браузере.

---

## 📊 Статус аудитов

| Отчёт | Ревизия | Статус | Отслеживание |
|-------|---------|--------|--------------|
| Security review | `03235c1` | Historical snapshot | [#39](#) |
| Security review follow-up | `a69b6bd` | Current snapshot | [#39](#) |
| Code cleanup review | `cef4cc2` | Historical snapshot | [#40](#) |
| Project recommendations | `7de36d7` | Historical snapshot | [#39][#40][#45][#46][#47] |
| Dependency vulnerability scan | `7dac260` | Current snapshot | — |

---

<p align="center">
  🌸 Сделано с заботой и ❤️ в НИУ ВШЭ Пермь, студенческой командой РИС25-1 / РИС25-2.
</p>

<p align="center">
  <img src="https://api.dicebear.com/7.x/notionists/svg?seed=BlizkoTeam&backgroundColor=fce7f3&clothingColor=fca5a5&hairColor=fcd34d&facialHairColor=000000&skinColor=d2a177" width="100" height="100" alt="Команда Близко" />
  <img src="https://api.dicebear.com/7.x/notionists/svg?seed=BlizkoLove&backgroundColor=e0e7ff&clothingColor=a78bfa&hairColor=2dd4bf&facialHairColor=000000&skinColor=d2a177" width="100" height="100" alt="Любовь к коду" />
</p>

> 💘 Сделано с ❤️ в НИУ ВШЭ Пермь, студенческой командой РИС25-1 / РИС25-2.
