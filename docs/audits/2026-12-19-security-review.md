---
title: Security review
audit_date: 2026-12-19
audited_branch: DC
audited_revision: 03235c1
status: historical-snapshot
tracking_issues:
  - 39
---

> Historical snapshot; findings and line references describe the audited revision, not necessarily the current branch. Track follow-up in [issue #39](https://github.com/Daniil-Chepurnikh/WebDevCourseRIS25-1-TeamProject-DatingSite/issues/39).

# Security Review

Дата аудита: 2026-12-19

Ветка: `DC`

Проверены актуальные изменения ветки относительно `main`, серверная авторизация и маршруты Express, транзакции PostgreSQL, блокировки, выдача анкет, заявки на общение и конфигурация CI.

## Findings

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟠 HIGH | [server/src/services/cupid.ts](../../server/src/services/cupid.ts) | 76, 155-188 | После блокировки входящая заявка остаётся доступной и может быть принята. Блокировка не отменяет pending-стрелы и не проверяется при принятии. | 9/10 |
| 2 | 🟠 HIGH | [server/src/services/auth.ts](../../server/src/services/auth.ts) | 72-85 | Для существующего email выполняется Argon2-проверка, для несуществующего — нет. Это создаёт различимое время ответа и позволяет частично определять зарегистрированные адреса. | 8/10 |
| 3 | 🟠 HIGH | [server/src/app.ts](../../server/src/app.ts) | 15-33, 43-49 | Нет ограничения частоты запросов к `/login` и `/register`, поэтому возможны подбор пароля и множественная регистрация. | 7/10 |
| 4 | 🟡 MEDIUM | [server/src/app.ts](../../server/src/app.ts) | 43-49 | Маршруты жалоб отсутствуют: нет API сохранения причины жалобы и подтверждения отправки. | 9/10 |
| 5 | 🟡 MEDIUM | [server/src/app.ts](../../server/src/app.ts) | 43-49 | «Свидание вслепую» и «У костра» не представлены серверными маршрутами и состояниями в БД. | 9/10 |
| 6 | 🟡 MEDIUM | [server/src/validation/schemas.ts](../../server/src/validation/schemas.ts) | 105-124 | Схема выдачи не принимает возрастной диапазон и флаг «Любой возраст», поэтому серверная выдача не соблюдает все фильтры возраста. | 8/10 |
| 7 | 🟡 MEDIUM | [server/src/routes/matches.ts](../../server/src/routes/matches.ts) | 26-40 | Поиск по переписке не реализован как отдельный контракт API. | 8/10 |
| 8 | 🟡 MEDIUM | [server/src/auth/cookies.ts](../../server/src/auth/cookies.ts) | 8-16 | При опубликованном клиенте и сервере на разных сайтах `sameSite=lax` может не отправлять авторизационную cookie на cross-site-запросах. | 7/10 |
| 9 | ⚪ LOW | [server/src/auth/cookies.ts](../../server/src/auth/cookies.ts) | 18-25 | `clearCookie` не устанавливает `secure` в production и может быть несовместим с logout-сценарием для secure-cookie. | 6/10 |
| 10 | ⚪ LOW | [server/src/services/cupid.ts](../../server/src/services/cupid.ts) | 155-188 | Одновременное принятие стрелы и взаимный лайк могут сойтись в пару с системой уведомлений без атомарной блокировки пары. **Исправлено:** принятие стрелы использует тот же транзакционный advisory lock пары, что и взаимные лайки; при существующем матче заявка привязывается к нему. Добавлен тест гонки. | 6/10 |

## Дополнительный результат

- Аудит актуального diff code review не обнаружил других проблем с типами, assertions или конфигурацией покрытия.
- Серверный и фронтенд-тайпчек проходят.
- Полный запуск тестов локально блокируется неверными credentials PostgreSQL для пользователя `blizko`.
