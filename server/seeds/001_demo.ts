import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import argon2 from 'argon2';
import pg from 'pg';

type Db = Pick<pg.Pool, 'query'>;

const CITIES: Array<[string, string]> = [
  ['Москва', 'Moscow'],
  ['Санкт-Петербург', 'Saint Petersburg'],
  ['Новосибирск', 'Novosibirsk'],
  ['Екатеринбург', 'Yekaterinburg'],
  ['Казань', 'Kazan'],
  ['Нижний Новгород', 'Nizhny Novgorod'],
  ['Челябинск', 'Chelyabinsk'],
  ['Самара', 'Samara'],
  ['Омск', 'Omsk'],
  ['Ростов-на-Дону', 'Rostov-on-Don'],
  ['Уфа', 'Ufa'],
  ['Красноярск', 'Krasnoyarsk'],
  ['Воронеж', 'Voronezh'],
  ['Пермь', 'Perm'],
  ['Волгоград', 'Volgograd'],
  ['Краснодар', 'Krasnodar'],
  ['Саратов', 'Saratov'],
  ['Тюмень', 'Tyumen'],
  ['Тольятти', 'Tolyatti'],
  ['Ижевск', 'Izhevsk'],
  ['Барнаул', 'Barnaul'],
  ['Ульяновск', 'Ulyanovsk'],
  ['Иркутск', 'Irkutsk'],
  ['Хабаровск', 'Khabarovsk'],
  ['Ярославль', 'Yaroslavl'],
  ['Владивосток', 'Vladivostok'],
  ['Махачкала', 'Makhachkala'],
  ['Томск', 'Tomsk'],
  ['Оренбург', 'Orenburg'],
  ['Кемерово', 'Kemerovo'],
  ['Новокузнецк', 'Novokuznetsk'],
  ['Рязань', 'Ryazan'],
  ['Астрахань', 'Astrakhan'],
  ['Пенза', 'Penza'],
  ['Липецк', 'Lipetsk'],
  ['Киров', 'Kirov'],
  ['Чебоксары', 'Cheboksary'],
  ['Тула', 'Tula'],
  ['Калининград', 'Kaliningrad'],
  ['Сочи', 'Sochi'],
];

const INTERESTS: Array<[string, string]> = [
  ['Спорт', 'Sports'],
  ['Кино', 'Movies'],
  ['Музыка', 'Music'],
  ['Путешествия', 'Travel'],
  ['Книги', 'Books'],
  ['Кулинария', 'Cooking'],
  ['Игры', 'Gaming'],
  ['Природа', 'Nature'],
  ['Фотография', 'Photography'],
  ['Танцы', 'Dancing'],
  ['Искусство', 'Art'],
  ['Технологии', 'Technology'],
];

const DEMO_EMAIL = 'demo@example.com';
const YULIA_EMAIL = 'yulia@example.com';

interface SeedUser {
  email: string;
  password: string;
  name: string;
  birthDate: string;
  city: string;
  gender: 'male' | 'female' | 'other';
  goal: 'relationships' | 'friends' | 'interests';
  about: string;
  quote: string;
  photoUrl?: string;
  interests: string[];
}

const USERS: SeedUser[] = [
  {
    email: DEMO_EMAIL,
    password: 'demo1234',
    name: 'Демо',
    birthDate: '1995-04-12',
    city: 'Москва',
    gender: 'male',
    goal: 'relationships',
    about: 'Демо-пользователь для проверки сайта.',
    quote: 'Люблю находить общие интересы.',
    interests: ['Спорт', 'Кино', 'Музыка', 'Путешествия'],
  },
  {
    email: YULIA_EMAIL,
    password: 'yulia1234',
    name: 'Юля',
    birthDate: '1998-07-03',
    city: 'Москва',
    gender: 'female',
    goal: 'relationships',
    about: 'Люблю музыку, путешествия и хорошие книги.',
    quote: 'Хорошая музыка всегда рядом.',
    photoUrl: 'https://placehold.co/400x400?text=Yulia',
    interests: ['Музыка', 'Путешествия', 'Книги', 'Танцы'],
  },
  {
    email: 'anna@example.com',
    password: 'anna1234',
    name: 'Анна',
    birthDate: '1997-02-14',
    city: 'Санкт-Петербург',
    gender: 'female',
    goal: 'friends',
    about: 'Кино, выставки и прогулки по набережным.',
    quote: 'Искусство делает город ближе.',
    interests: ['Кино', 'Искусство', 'Путешествия'],
  },
  {
    email: 'igor@example.com',
    password: 'igor1234',
    name: 'Игорь',
    birthDate: '1993-11-21',
    city: 'Москва',
    gender: 'male',
    goal: 'interests',
    about: 'Спортзал, игры и немного кода.',
    quote: 'Люблю командные игры.',
    interests: ['Спорт', 'Игры', 'Технологии'],
  },
  {
    email: 'maria@example.com',
    password: 'maria1234',
    name: 'Мария',
    birthDate: '2000-06-30',
    city: 'Казань',
    gender: 'female',
    goal: 'friends',
    about: 'Готовлю и много гуляю с камерой.',
    quote: 'В кадре всегда есть история.',
    interests: ['Кулинария', 'Природа', 'Фотография'],
  },
  {
    email: 'pavel@example.com',
    password: 'pavel1234',
    name: 'Павел',
    birthDate: '1990-01-09',
    city: 'Екатеринбург',
    gender: 'male',
    goal: 'interests',
    about: 'Музыка, книги и всё про технологии.',
    quote: 'Лучшие идеи рождаются в разговоре.',
    interests: ['Технологии', 'Музыка', 'Книги'],
  },
  {
    email: 'olga@example.com',
    password: 'olga1234',
    name: 'Ольга',
    birthDate: '1996-09-17',
    city: 'Новосибирск',
    gender: 'female',
    goal: 'friends',
    about: 'Танцую, рисую и смотрю кино.',
    quote: 'Движение и творчество вдохновляют.',
    interests: ['Танцы', 'Искусство', 'Кино'],
  },
  {
    email: 'sergey@example.com',
    password: 'sergey1234',
    name: 'Сергей',
    birthDate: '1988-12-05',
    city: 'Москва',
    gender: 'male',
    goal: 'relationships',
    about: 'Природа, спорт и готовка на выходных.',
    quote: 'На природе я чувствую себя дома.',
    interests: ['Природа', 'Спорт', 'Кулинария'],
  },
];

async function insertReference(db: Db, table: 'cities' | 'interests', rows: Array<[string, string]>): Promise<void> {
  const placeholders = rows.map((_, i) => `($${i * 2 + 1}, $${i * 2 + 2})`).join(', ');
  await db.query(
    `INSERT INTO ${table} (name_ru, name_en) VALUES ${placeholders} ON CONFLICT DO NOTHING`,
    rows.flat(),
  );
}

async function upsertUser(db: Db, user: SeedUser): Promise<number> {
  const existing = await db.query<{ id: number }>('SELECT id FROM users WHERE email = $1', [user.email]);
  let id = existing.rows[0]?.id;

  if (id === undefined) {
    const passwordHash = await argon2.hash(user.password, { type: argon2.argon2id });
    const inserted = await db.query<{ id: number }>(
      `INSERT INTO users (email, password_hash, name, birth_date, city_id, gender, goal, about, quote, photo_url)
       SELECT $1, $2, $3, $4::date, c.id, $6, $7, $8, $9, $10
       FROM cities c
       WHERE c.name_ru = $5
       RETURNING id`,
      [user.email, passwordHash, user.name, user.birthDate, user.city, user.gender, user.goal, user.about, user.quote, user.photoUrl ?? null],
    );
    id = inserted.rows[0]?.id;
  } else {
    await db.query('UPDATE users SET goal = $2 WHERE id = $1', [id, user.goal]);
  }

  if (id === undefined) throw new Error(`failed to seed user ${user.email}`);

  if (user.interests.length > 0) {
    await db.query(
      `INSERT INTO user_interests (user_id, interest_id)
       SELECT $1, i.id FROM interests i WHERE i.name_ru = ANY($2::text[])
       ON CONFLICT DO NOTHING`,
      [id, user.interests],
    );
  }

  return id;
}

export async function seedDemo(db: Db): Promise<void> {
  await insertReference(db, 'cities', CITIES);
  await insertReference(db, 'interests', INTERESTS);

  for (const user of USERS) {
    await upsertUser(db, user);
  }

  await db.query(
    `INSERT INTO likes (from_user_id, to_user_id, is_like)
     SELECT y.id, d.id, TRUE
     FROM users y CROSS JOIN users d
     WHERE y.email = $1 AND d.email = $2
     ON CONFLICT (from_user_id, to_user_id) DO UPDATE SET is_like = TRUE`,
    [YULIA_EMAIL, DEMO_EMAIL],
  );
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is not set');
  const pool = new pg.Pool({ connectionString: databaseUrl });
  try {
    await seedDemo(pool);
    console.log('seeded');
  } finally {
    await pool.end();
  }
}
