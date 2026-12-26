import { differenceInYears, format, isValid, parseISO } from 'date-fns';
import { z } from 'zod';

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'Email слишком длинный')
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Некорректный email');

const passwordSchema = z
  .string()
  .min(8, 'Пароль должен быть не короче 8 символов')
  .max(128, 'Пароль слишком длинный');

const nameSchema = z.string().trim().min(1, 'Имя обязательно').max(100, 'Имя слишком длинное');

// Фото загружается только через POST /api/me/photo; клиент может лишь очистить ссылку.
const photoUrlSchema = z.null({ error: 'Фото загружается через сервер' }).optional();

const phoneSchema = z
  .string()
  .regex(/^\+7\d{10}$/, 'Телефон в формате +7XXXXXXXXXX')
  .nullable();

const birthDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Дата в формате YYYY-MM-DD')
  .refine((value) => {
    const date = parseISO(value);
    if (!isValid(date) || format(date, 'yyyy-MM-dd') !== value) return false;
    const age = differenceInYears(new Date(), date);
    return age >= 18 && age <= 100;
  }, 'Возраст должен быть от 18 до 100 лет');

const genderSchema = z.enum(['male', 'female', 'other']).nullable();
export const goalSchema = z.enum(['relationships', 'friends', 'interests']);
export const lookingForSchema = z.enum(['all', 'women', 'men']);

const interestIdsSchema = z
  .array(z.number().int().positive())
  .max(50)
  .transform((ids) => [...new Set(ids)]);

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: nameSchema,
  birth_date: birthDateSchema,
  goal: goalSchema,
  looking_for: lookingForSchema,
  phone: phoneSchema.optional(),
  city_id: z.number().int().positive().nullable().optional(),
  gender: genderSchema.optional(),
  about: z.string().max(2000).nullable().optional(),
  quote: z.string().trim().max(200).nullable().optional(),
  photo_url: photoUrlSchema,
  interest_ids: interestIdsSchema.default([]),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const updateMeSchema = z.object({
  name: nameSchema.optional(),
  phone: phoneSchema.optional(),
  city_id: z.number().int().positive().nullable().optional(),
  gender: genderSchema.optional(),
  goal: goalSchema.nullable().optional(),
  about: z.string().max(2000).nullable().optional(),
  quote: z.string().trim().max(200).nullable().optional(),
  looking_for: lookingForSchema.nullable().optional(),
  photo_url: photoUrlSchema,
  is_hidden: z.boolean().optional(),
  accept_cupid_arrows: z.boolean().optional(),
  interest_ids: interestIdsSchema.optional(),
});
export type UpdateMeInput = z.infer<typeof updateMeSchema>;

export const likeSchema = z.object({
  to_user_id: z.number().int().positive(),
  is_like: z.boolean(),
});
export type LikeInput = z.infer<typeof likeSchema>;

export const messageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Сообщение не может быть пустым')
    .max(4000, 'Сообщение слишком длинное'),
});
export type MessageInput = z.infer<typeof messageSchema>;

export const messagesQuerySchema = z.object({
  search: z.preprocess(
    (v) => (v === '' || v === undefined ? undefined : v),
    z.string().trim().min(1).max(200).optional(),
  ),
  limit: z.preprocess(
    (v) => (v === '' || v === undefined ? undefined : v),
    z.coerce.number().int().min(1).max(200).optional(),
  ),
  before: z.preprocess(
    (v) => (v === '' || v === undefined ? undefined : v),
    z.coerce.number().int().positive().optional(),
  ),
});
export type MessagesQuery = z.infer<typeof messagesQuerySchema>;

export const matchesQuerySchema = z.object({
  search: z.preprocess(
    (v) => (v === '' || v === undefined ? undefined : v),
    z.string().trim().min(1).max(200).optional(),
  ),
});
export type MatchesQuery = z.infer<typeof matchesQuerySchema>;

export const blockSchema = z.object({
  blocked_id: z.number().int().positive(),
});
export type BlockInput = z.infer<typeof blockSchema>;

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const blockedIdParamSchema = z.object({
  blocked_id: z.coerce.number().int().positive(),
});

export const cupidArrowSchema = z.object({
  to_user_id: z.number().int().positive(),
  body: z
    .string()
    .trim()
    .min(1, 'Сообщение не может быть пустым')
    .max(200, 'Стрела: не более 200 символов'),
});
export type CupidArrowInput = z.infer<typeof cupidArrowSchema>;

export const arrowIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const discoverQuerySchema = z
  .object({
    city_id: z.preprocess(
      (v) => (v === '' ? undefined : v),
      z.coerce.number().int().positive().optional(),
    ),
    min_age: z.preprocess(
      (v) => (v === '' || v === undefined ? undefined : v),
      z.coerce.number().int().min(18).max(100).default(18),
    ),
    max_age: z.preprocess(
      (v) => (v === '' || v === undefined ? undefined : v),
      z.coerce.number().int().min(18).max(100).default(100),
    ),
    any_age: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    gender: z.enum(['male', 'female', 'other']).optional(),
    interest_id: z.preprocess(
      (v) => (v === '' || v === undefined ? undefined : v),
      z.coerce.number().int().positive().optional(),
    ),
    goal: goalSchema.optional(),
    limit: z.preprocess(
      (v) => (v === '' || v === undefined ? undefined : v),
      z.coerce.number().int().min(1).max(50).default(20),
    ),
    cursor: z.preprocess((v) => (v === '' ? undefined : v), z.string().max(256).optional()),
  })
  .refine((query) => query.min_age <= query.max_age, {
    message: 'Минимальный возраст не может быть больше максимального',
    path: ['max_age'],
  });
export type DiscoverQuery = z.infer<typeof discoverQuerySchema>;

export const discoverCursorSchema = z
  .object({
    has_arrow: z.boolean().default(false),
    city_rank: z.number().int().min(0).max(2),
    shared_interests_count: z.number().int().min(0),
    id: z.number().int().positive(),
  })
  .strict();

export const blindRatingSchema = z.object({
  rating: z.enum(['like', 'end']),
});
export type BlindRatingInput = z.infer<typeof blindRatingSchema>;

export const blindReportSchema = z.object({
  reason: z.string().trim().min(1, 'Укажите причину жалобы').max(500, 'Причина слишком длинная'),
});
export type BlindReportInput = z.infer<typeof blindReportSchema>;

export const reportContextSchema = z.enum(['profile', 'chat', 'blind_date', 'cupid']);
export const reportSchema = z.object({
  reported_id: z.number().int().positive(),
  reason: z.string().trim().min(1, 'Укажите причину жалобы').max(500, 'Причина слишком длинная'),
  context: reportContextSchema.default('profile'),
});
export type ReportInput = z.infer<typeof reportSchema>;
