import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { resetRateLimits } from '../src/middleware/rateLimit.js';

export const app = createApp();

export const CITY = { moscow: 1, spb: 2, kazan: 3, ekb: 4, nsk: 5 } as const;
export const INTEREST = {
  sport: 1,
  cinema: 2,
  music: 3,
  travel: 4,
  books: 5,
  cooking: 6,
  games: 7,
  nature: 8,
  photo: 9,
  dance: 10,
  art: 11,
  tech: 12,
} as const;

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

export async function resetDb(): Promise<void> {
  resetRateLimits();
  await pool.query(
    'TRUNCATE TABLE users, user_photos, cities, interests, user_interests, likes, matches, messages, blocks, cupid_arrows, blind_dates, blind_messages, blind_date_queue, reports, auth_rate_limits RESTART IDENTITY CASCADE',
  );
  for (const [nameRu, nameEn] of CITIES) {
    await pool.query('INSERT INTO cities (name_ru, name_en) VALUES ($1, $2)', [nameRu, nameEn]);
  }
  for (const [nameRu, nameEn] of INTERESTS) {
    await pool.query('INSERT INTO interests (name_ru, name_en) VALUES ($1, $2)', [nameRu, nameEn]);
  }
}

let userCounter = 0;

export interface TestUser {
  id: number;
  email: string;
  password: string;
  token: string;
}

export interface RegisterOverrides {
  email?: string;
  password?: string;
  name?: string;
  birth_date?: string;
  city_id?: number | null;
  interest_ids?: number[];
  gender?: 'male' | 'female' | 'other' | null;
  looking_for?: 'all' | 'women' | 'men';
  goal?: 'relationships' | 'friends' | 'interests';
  phone?: string | null;
  about?: string;
}

export async function registerUser(overrides: RegisterOverrides = {}): Promise<TestUser> {
  userCounter += 1;
  const email = overrides.email ?? `user${userCounter}@example.com`;
  const password = overrides.password ?? 'password123';
  await pool.query('DELETE FROM auth_rate_limits WHERE scope = $1', ['register-ip']);

  const body: Record<string, unknown> = {
    email,
    password,
    name: overrides.name ?? `Пользователь ${userCounter}`,
    birth_date: overrides.birth_date ?? '1995-05-15',
    gender: overrides.gender === undefined ? 'female' : overrides.gender,
    looking_for: overrides.looking_for ?? 'all',
    goal: overrides.goal ?? 'relationships',
  };
  if (overrides.city_id !== undefined) body.city_id = overrides.city_id;
  if (overrides.interest_ids !== undefined) body.interest_ids = overrides.interest_ids;
  if (overrides.phone !== undefined) body.phone = overrides.phone;
  if (overrides.about !== undefined) body.about = overrides.about;

  const res = await request(app).post('/api/auth/register').send(body);
  if (res.status !== 201) {
    throw new Error(`registerUser failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return { id: res.body.user.id, email, password, token: res.body.token };
}

export function authHeader(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

export function likeUser(from: TestUser, to: TestUser, isLike = true) {
  return request(app)
    .post('/api/likes')
    .set(authHeader(from.token))
    .send({ to_user_id: to.id, is_like: isLike });
}

export async function createMatch(a: TestUser, b: TestUser): Promise<number> {
  const first = await likeUser(a, b);
  if (first.status !== 200)
    throw new Error(`like failed: ${first.status} ${JSON.stringify(first.body)}`);
  const second = await likeUser(b, a);
  const matchId = second.body?.match?.id;
  if (second.status !== 200 || typeof matchId !== 'number') {
    throw new Error(`createMatch failed: ${second.status} ${JSON.stringify(second.body)}`);
  }
  return matchId;
}
