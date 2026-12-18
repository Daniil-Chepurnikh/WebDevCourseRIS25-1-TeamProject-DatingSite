<p>
<img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/html5/html5-original.svg" width="70" height="70" alt="HTML5" />
<img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/css3/css3-original.svg" width="70" height="70" alt="CSS3" />
<img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/typescript/typescript-original.svg" width="70" height="70" alt="TypeScript" />
<img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/react/react-original.svg" width="70" height="70" alt="React" />
<img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/nodejs/nodejs-original.svg" width="70" height="70" alt="Node.js" />
<img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/postgresql/postgresql-original.svg" width="70" height="70" alt="PostgreSQL" />
<img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/yarn/yarn-original.svg" width="70" height="70" alt="Yarn" />
<img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/githubactions/githubactions-original.svg" width="70" height="70" alt="GitHub Actions" />
</p>

# Сайт знакомств «Близко»

> 💘 **Близко** — учебный сервис знакомств: анкеты, поиск по интересам и городу, взаимные симпатии, совпадения и личные сообщения.

**Команда РИС25-1, РИС25-2, НИУ ВШЭ Пермь:**

| 👤 Азими Ахад | 👤 Бабиков Никита | 👤 Бузанаков Айрат | 👤 Паклин Артём | 👤 Чепурных Даниил |
| :-----------: | :---------------: | :----------------: | :-------------: | :----------------: |

> [!IMPORTANT]
> 🔒 Раздел «Знакомства» открывается **только после заполнения обязательных полей анкеты**.
>
> 🚫 Дизлайк после матча **запрещён** — матч и история переписки сохраняются.
>
> 🙈 Скрытая анкета **уходит из выдачи**, но история её чатов остаётся доступна для чтения.

## 📑 Содержание

- [📖 О проекте](#о-проекте)
- [🖥️ Фронтенд](#фронтенд)
  - [⚛️ React](#react)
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

## 📖 О проекте

Учебный бригадный проект по Web-разработке НИУ ВШЭ Пермь. Разработка сайта знакомств со созданием страниц пользователей, поиском по интересам и модерацией контента.

**Проект описан в документации:**

- 📝 [intent.md](intent.md) — замысел: проблема, целевая аудитория, ограничения;
- 📘 [spec.md](spec.md) — финальная спецификация первого выпуска (v3): архитектура, маршруты, авторизация, знакомства, симпатии, сообщения, настройки;
- 🤖 [AGENTS.md](AGENTS.md) — правила ведения репозитория и инструкции для участников команды и ИИ-агентов.

## 🖥️ Фронтенд

### ⚛️ React

Установлен `React` 18. Приложение одностраничное: точка входа `src/main.tsx` монтирует `App` в `#root`. Компоненты разделены на `src/components/` (Avatar, Icon, Layout, Logo, Tile) и `src/pages/` (Landing, Auth, Dating, Likes, Messages, Profile, Settings).

Демо-данные анкет вынесены в `src/data.ts` с типизированными интерфейсами (`Person`, `Chat`, `Filters` и др.). Анкеты могут содержать короткую цитату и знак зодиака, который вычисляется из даты рождения.

> [!IMPORTANT]
> ✅ **Строгая типизация** во всех файлах: включены `strict`, `noUnusedLocals`, `noUnusedParameters`. Проверка типов — обязательная часть сборки.

### 🧭 Маршрутизация

Используется `react-router-dom` 6. Маршруты:

| Путь                  | Страница                           |
| --------------------- | ---------------------------------- |
| `/`                   | Главная (`Landing`)                |
| `/login`, `/register` | Авторизация и регистрация (`Auth`) |
| `/app`                | Знакомства (`Dating`)              |
| `/app/likes`          | Симпатии (`Likes`)                 |
| `/app/messages`       | Сообщения (`Messages`)             |
| `/app/profile`        | Мой профиль (`Profile`)            |
| `/app/settings`       | Настройки (`Settings`)             |

Неизвестные маршруты редиректят на главную (catch-all `Route`), чтобы при опечатке в адресе пользователь не оставался на пустой странице.

### 🔄 Состояние

Внешний стейт-менеджер не использован: состояние живёт в компонентах через `useState` (фильтры знакомств, активный диалог, черновик сообщения, редактирование профиля). Серверных данных в текущем демо-режиме нет, кэширования и фоновых обновлений тоже, поэтому внешний менеджер нечем обосновать.

### 🎨 Вёрстка и стили

Стили — один файл `src/styles.css` с дизайн-токенами в `:root` (палитра: тёплый светлый фон + чернила + розовый акцент). Использованы **CSS Grid** (макет приложения, сетки карточек) и **Flexbox** (панели, кнопки, чаты).

📱 **Адаптивность:** на планшетах и телефонах сайдбар превращается в нижнюю панель, сетки схлопываются в одну колонку.

🎬 Анимации (плавные переходы у кнопок, анимированные переключатели в настройках) отключаются при `prefers-reduced-motion: reduce` — для пользователей, которые не любят много движения.

### ♿ Доступность

- 🏷️ Семантическая разметка и атрибуты доступности: `aria-label`, `aria-pressed`, `aria-current`, `role="alert"`, `role="status"`, `role="switch"`, `role="progressbar"`;
- ⌨️ Управляющие элементы доступны с клавиатуры, видимый фокус через `:focus-visible`;
- 📝 Подписи полей формы и подсказки (`hint`) связаны через `label`;
- 🎯 Контраст цветов и размеры шрифтов подбирались по ориентиру **WCAG 2.2 AA** (см. `spec.md`);
- 🙈 Декоративные элементы скрыты от скринридеров (`aria-hidden`).

## ⚙️ Бэкенд

Серверная часть находится в [`server/`](server/README.md): Node.js + TypeScript (strict), Express 4, PostgreSQL 16, без ORM.

> [!TIP]
> 📚 Подробная документация API, принятые решения и раздел безопасности — в [`server/README.md`](server/README.md).

### 🧱 Стек

- 🟢 Node.js >= 20, TypeScript strict
- 🚂 Express 4, PostgreSQL 16 (драйвер `pg` с пулом)
- 🔐 `argon2` (argon2id) для паролей, `jsonwebtoken` (HS256) для сессий
- ✅ `zod` для валидации, `date-fns` для расчёта возраста
- 🗄️ Миграции (`server/migrations/`), идемпотентные сиды (`server/seeds/`), интеграционные тесты (`server/tests/`)

### 🚀 Быстрый старт

```bash
cd server
cp .env.example .env
# отредактируйте DATABASE_URL / TEST_DATABASE_URL / JWT_SECRET

docker compose up -d db      # PostgreSQL 16, если есть Docker
yarn install
yarn migrate               # миграции, учёт в schema_migrations
yarn seed                  # идемпотентные демо-данные
yarn dev                   # http://localhost:3000
```

Если Docker недоступен, подойдёт любой локальный PostgreSQL 16+: создайте БД `blizko` и `blizko_test` и укажите их в `.env`.

### 🔌 API

Все защищённые маршруты принимают `Authorization: Bearer <JWT>`.

| Метод  | Путь                                    | Auth   | Описание                           |
| ------ | --------------------------------------- | ------ | ---------------------------------- |
| POST   | `/api/auth/register`                    | —      | Регистрация (транзакция)           |
| POST   | `/api/auth/login`                       | —      | Логин, возвращает JWT              |
| GET    | `/api/me`                               | Bearer | Профиль, город, интересы           |
| PATCH  | `/api/me`                               | Bearer | Изменение профиля / скрытие анкеты |
| POST   | `/api/me/heartbeat`                     | Bearer | Обновить `last_seen_at`            |
| GET    | `/api/discover?city_id=&limit=&cursor=` | Bearer | Анкеты для выдачи                  |
| POST   | `/api/likes`                            | Bearer | Лайк/дизлайк (транзакция)          |
| GET    | `/api/matches`                          | Bearer | Матчи + online-статус              |
| GET    | `/api/matches/:id`                      | Bearer | Шапка чата + online                |
| GET    | `/api/matches/:id/messages`             | Bearer | История сообщений                  |
| POST   | `/api/matches/:id/messages`             | Bearer | Отправка сообщения (транзакция)    |
| POST   | `/api/blocks`                           | Bearer | Блокировка (транзакция)            |
| DELETE | `/api/blocks/:blocked_id`               | Bearer | Снять блок                         |

Ошибки отдаются единообразно: `{ "error": { "code": "...", "message": "..." } }`. Коды: `VALIDATION`, `EMAIL_TAKEN`, `INVALID_CREDENTIALS`, `NOT_FOUND`, `FORBIDDEN`, `BLOCKED`, `HIDDEN`, `ALREADY_MATCHED`, `UNAUTHORIZED`, `INTERNAL`.

### 🤔 Принятые решения

> [!IMPORTANT]
> 🔒 **Пароли** хранятся только как argon2id-хэш; пароли, хэши и токены **не логируются**.
>
> 💉 **Все SQL-запросы параметризованные**; `.env` в `.gitignore`, в репозитории только `.env.example`.

- 🎯 **Гонка взаимных лайков**: пара пользователей сериализуется `pg_advisory_xact_lock`, `UNIQUE (user_a_id, user_b_id)` + `ON CONFLICT DO NOTHING` гарантируют один матч на пару.
- 🚫 **Дизлайк после матча запрещён**: `409 ALREADY_MATCHED`. Матч и история переписки не удаляются.
- 🙈 **Скрытая анкета** исчезает из выдачи; новые сообщения в её матчах запрещены, но история и матчи читаются.
- 🎂 **Возраст 18–100 лет** проверяется и в zod-схеме, и на уровне БД (`CHECK` на `birth_date`).

## 🏗️ Инфраструктура

### 📦 Пакетный менеджер

Выбран `yarn` — он зафиксирован в `yarn.lock` и соответствует правилам репозитория (`AGENTS.md`). Все команды установки, сборки и тестирования выполняются через Yarn Workspaces.

### 🟢 Node.js

Минимальная версия зафиксирована в `engines` файла `server/package.json`: `>=20`. Проверено на 20 и 24.

### 🔷 TypeScript

Строгая конфигурация (`strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`) во фронтенде и на бэкенде. Для проверки типов добавлены команды `typecheck` (`tsc --noEmit`) в корневом `package.json` и в `server/package.json`.

### ⚡ Сборщик

Для фронтенда выбран `Vite`: быстрый dev-сервер и сборка продакшен-версии через `vite build`. Команды описаны в `scripts` корневого `package.json`: `dev`, `build` (с предварительной проверкой типов), `preview`, `typecheck`.

### 🤖 CI

GitHub Actions (`.github/workflows/ci.yml`) запускается на push и pull request в `main` и проверяет обе части:

- 🖥️ **frontend**: `yarn install --frozen-lockfile`, `yarn typecheck`, `yarn build`;
- ⚙️ **server**: `yarn install --frozen-lockfile`, `yarn typecheck`, `yarn test` на сервис-контейнере PostgreSQL 16.

## 🧪 Тестирование

Тесты есть у бэкенда: `vitest` + `supertest`, интеграционные. `tests/globalSetup.ts` создаёт тестовую БД при необходимости и накатывает миграции; перед каждым тестом выполняется `TRUNCATE ... RESTART IDENTITY CASCADE`.

> [!TIP]
> ✅ **Покрыто:** авторизация, профиль, выдача знакомств, лайки, матчи, сообщения, блокировки, схемы валидации и сиды.

Запуск:

```bash
cd server
yarn test            # весь набор
yarn test:watch      # режим наблюдения
```

> [!NOTE]
> 🚧 Тесты фронтенда пока не настроены — это одна из задач следующего этапа (план: `vitest` + `@testing-library/react`, та же связка, что на бэкенде).

## ✅ Проверка демо

Чек-лист ручной проверки перед показом — в [spec.md](spec.md), раздел «Чек-лист проверки перед показом»: регистрация и повторный вход, заполнение анкеты, выдача анкет, лайки и совпадения, поиск по сообщениям, скрытая анкета, блокировка и независимость демо в другом браузере.
