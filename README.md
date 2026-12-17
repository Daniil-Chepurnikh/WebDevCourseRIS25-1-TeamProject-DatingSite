# WebDevCourseRIS25-1-TeamProject-DatingSite
Учебный бригадный проект по Web-разработке НИУ ВШЭ Пермь. Разработка сайта знакомств со созданием страниц пользователей, поиском по интересам и модерацией контента. Возможно дополнение описания...
test

## Бэкенд

Серверная часть находится в [`server/`](server/README.md): Node.js + TypeScript, Express, PostgreSQL. Быстрый старт:

```bash
cd server
cp .env.example .env
npm install
npm run migrate
npm run seed
npm run dev
```

Тесты: `cd server && npm test`.