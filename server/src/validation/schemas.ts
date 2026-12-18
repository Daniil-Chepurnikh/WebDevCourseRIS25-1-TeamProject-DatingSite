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

const interestIdsSchema = z
  .array(z.number().int().positive())
  .max(50)
  .transform((ids) => [...new Set(ids)]);

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: nameSchema,
  birth_date: birthDateSchema,
  phone: phoneSchema.optional(),
  city_id: z.number().int().positive().nullable().optional(),
  gender: genderSchema.optional(),
  about: z.string().max(2000).nullable().optional(),
  quote: z.string().trim().max(200).nullable().optional(),
  looking_for: z.string().max(2000).nullable().optional(),
  photo_url: z.string().max(500).nullable().optional(),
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
  about: z.string().max(2000).nullable().optional(),
  quote: z.string().trim().max(200).nullable().optional(),
  looking_for: z.string().max(2000).nullable().optional(),
  photo_url: z.string().max(500).nullable().optional(),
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
  body: z.string().trim().min(1, 'Сообщение не может быть пустым').max(4000, 'Сообщение слишком длинное'),
});
export type MessageInput = z.infer<typeof messageSchema>;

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
  body: z.string().trim().min(1, 'Сообщение не может быть пустым').max(200, 'Стрела: не более 200 символов'),
});
export type CupidArrowInput = z.infer<typeof cupidArrowSchema>;

export const arrowIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const discoverQuerySchema = z.object({
  city_id: z.preprocess(
    (v) => (v === '' ? undefined : v),
    z.coerce.number().int().positive().optional(),
  ),
  limit: z.preprocess(
    (v) => (v === '' || v === undefined ? undefined : v),
    z.coerce.number().int().min(1).max(50).default(20),
  ),
  cursor: z.preprocess(
    (v) => (v === '' || v === undefined ? undefined : v),
    z.coerce.number().int().min(0).default(0),
  ),
});
export type DiscoverQuery = z.infer<typeof discoverQuerySchema>;
