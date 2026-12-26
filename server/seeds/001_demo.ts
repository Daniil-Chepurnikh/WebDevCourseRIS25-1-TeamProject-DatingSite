import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import argon2 from 'argon2';
import pg from 'pg';

type Db = Pick<pg.Pool, 'query'>;

const CITIES: Array<[string, string]> = [
  ['Москва', 'Moscow'],
  ['Санкт-Петербург', 'Saint Petersburg'],
  ['Казань', 'Kazan'],
  ['Екатеринбург', 'Yekaterinburg'],
  ['Новосибирск', 'Novosibirsk'],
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
  name: string;
  birthDate: string;
  city: string;
  gender: 'male' | 'female' | 'other';
  goal: 'relationships' | 'friends' | 'interests';
  about: string;
  quote: string;
  interests: string[];
}

const SEED_PASSWORD_ENV = 'SEED_DEMO_PASSWORD';
const SEED_PASSWORD_MIN_LENGTH = 8;

export interface SeedOptions {
  password?: string;
}

// Пароль демо-аккаунтов не хранится в исходниках: он берётся из SEED_DEMO_PASSWORD,
// а при локальном запуске без переменной генерируется случайно.
export function resolveSeedPassword(configured?: string): string {
  const value = (configured ?? process.env[SEED_PASSWORD_ENV])?.trim();
  if (value !== undefined && value.length > 0) {
    if (value.length < SEED_PASSWORD_MIN_LENGTH) {
      throw new Error(`${SEED_PASSWORD_ENV} должен быть не короче ${SEED_PASSWORD_MIN_LENGTH} символов`);
    }
    return value;
  }
  return randomBytes(18).toString('base64url');
}

const USERS: SeedUser[] = [
  {
    email: DEMO_EMAIL,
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
    name: 'Юля',
    birthDate: '1998-07-03',
    city: 'Москва',
    gender: 'female',
    goal: 'relationships',
    about: 'Люблю музыку, путешествия и хорошие книги.',
    quote: 'Хорошая музыка всегда рядом.',
    interests: ['Музыка', 'Путешествия', 'Книги', 'Танцы'],
  },
  {
    email: 'anna@example.com',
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

const PARTNER_CHATS: Array<[string, string[]]> = [
  [
    'anna@example.com',
    [
      'Привет! Смотрела выставку в Петербурге и подумала о тебе.',
      'Какие фильмы ты любишь?',
    ],
  ],
  [
    'igor@example.com',
    [
      'Привет! Давай как-нибудь сыграем в настолки на выходных?',
      'Я за можно, у меня есть пара новых игр.',
    ],
  ],
  [
    'maria@example.com',
    [
      'Здравствуй! Сегодня сняла классный кадр на прогулке.',
      'Ты часто путешествуешь?',
    ],
  ],
];

const INCOMING_ARROWS: Array<[string, string]> = [
  [
    'olga@example.com',
    'Привет! Танцы и кино — отличный повод познакомиться, сходим вместе?',
  ],
  [
    'pavel@example.com',
    'Здравствуй! Обожаю разговоры о книгах и технологиях, буду рад поболтать.',
  ],
  [
    'sergey@example.com',
    'Привет! Планирую поездку на природу в выходные, присоединишься?',
  ],
];

async function insertReference(db: Db, table: 'cities' | 'interests', rows: Array<[string, string]>): Promise<void> {
  const placeholders = rows.map((_, i) => `($${i * 2 + 1}, $${i * 2 + 2})`).join(', ');
  await db.query(
    `INSERT INTO ${table} (name_ru, name_en) VALUES ${placeholders} ON CONFLICT DO NOTHING`,
    rows.flat(),
  );
}

async function upsertUser(db: Db, user: SeedUser, passwordHash: string): Promise<number> {
  const existing = await db.query<{ id: number }>('SELECT id FROM users WHERE email = $1', [user.email]);
  let id = existing.rows[0]?.id;

  if (id === undefined) {
    const inserted = await db.query<{ id: number }>(
      `INSERT INTO users (email, password_hash, name, birth_date, city_id, gender, goal, about, quote, is_demo)
       SELECT $1, $2, $3, $4::date, c.id, $6, $7, $8, $9, TRUE
       FROM cities c
       WHERE c.name_ru = $5
       RETURNING id`,
      [user.email, passwordHash, user.name, user.birthDate, user.city, user.gender, user.goal, user.about, user.quote],
    );
    id = inserted.rows[0]?.id;
  } else {
    await db.query('UPDATE users SET goal = $2, is_demo = TRUE WHERE id = $1', [id, user.goal]);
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

export async function seedDemo(db: Db, options: SeedOptions = {}): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Демо-сиды запрещено запускать в production');
  }
  const passwordHash = await argon2.hash(resolveSeedPassword(options.password), {
    type: argon2.argon2id,
  });

  await insertReference(db, 'cities', CITIES);
  await insertReference(db, 'interests', INTERESTS);

  for (const user of USERS) {
    await upsertUser(db, user, passwordHash);
  }

  await db.query(
    `INSERT INTO likes (from_user_id, to_user_id, is_like)
     SELECT y.id, d.id, TRUE
     FROM users y CROSS JOIN users d
     WHERE y.email = $1 AND d.email = $2
     ON CONFLICT (from_user_id, to_user_id) DO UPDATE SET is_like = TRUE`,
    [YULIA_EMAIL, DEMO_EMAIL],
  );

  // Несколько готовых взаимных пар для «Симпатий», «У костра» и переписки.
  for (const [partnerEmail, lines] of PARTNER_CHATS) {
    await db.query(
      `INSERT INTO likes (from_user_id, to_user_id, is_like)
       SELECT u1.id, u2.id, TRUE
       FROM users u1 CROSS JOIN users u2
       WHERE (u1.email = $1 AND u2.email = $2) OR (u1.email = $2 AND u2.email = $1)
       ON CONFLICT (from_user_id, to_user_id) DO UPDATE SET is_like = TRUE`,
      [DEMO_EMAIL, partnerEmail],
    );
    const created = await db.query<{ id: number; user_a_id: number }>(
      `INSERT INTO matches (user_a_id, user_b_id)
       SELECT LEAST(d.id, p.id), GREATEST(d.id, p.id)
       FROM users d CROSS JOIN users p
       WHERE d.email = $1 AND p.email = $2
       ON CONFLICT (user_a_id, user_b_id) DO NOTHING
       RETURNING id, user_a_id`,
      [DEMO_EMAIL, partnerEmail],
    );
    const match = created.rows[0];
    if (match) {
      const partner = await db.query<{ id: number }>('SELECT id FROM users WHERE email = $1', [
        partnerEmail,
      ]);
      const partnerId = partner.rows[0]?.id;
      await db.query(
        `INSERT INTO messages (match_id, sender_id, body, is_system)
         VALUES ($1, $2, 'У вас взаимная симпатия', TRUE)`,
        [match.id, match.user_a_id],
      );
      if (partnerId !== undefined) {
        for (const body of lines) {
          await db.query(
            `INSERT INTO messages (match_id, sender_id, body)
             VALUES ($1, $2, $3)`,
            [match.id, partnerId, body],
          );
        }
      }
    }
  }

  // Входящие Стрелы Купидона для демонстрации заявок в «Сообщениях».
  for (const [senderEmail, body] of INCOMING_ARROWS) {
    await db.query(
      `INSERT INTO cupid_arrows (from_user_id, to_user_id, body, status)
       SELECT s.id, d.id, $3, 'pending'
       FROM users s CROSS JOIN users d
       WHERE s.email = $1 AND d.email = $2
       ON CONFLICT DO NOTHING`,
      [senderEmail, DEMO_EMAIL, body],
    );
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Демо-сиды запрещено запускать в production');
  }
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is not set');
  const generated = !process.env[SEED_PASSWORD_ENV]?.trim();
  const password = resolveSeedPassword();
  const pool = new pg.Pool({ connectionString: databaseUrl });
  try {
    await seedDemo(pool, { password });
    if (generated) {
      console.log(
        'SEED_DEMO_PASSWORD не задан — сгенерирован временный пароль демо-аккаунтов (значение не логируется).',
      );
    }
    console.log('seeded');
  } finally {
    await pool.end();
  }
}
