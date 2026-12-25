import { z } from 'zod';

export const errorSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});

export const authResponseSchema = z.object({
  token: z.string().min(10),
  user: z.object({
    id: z.number().int().positive(),
    email: z.string(),
    name: z.string(),
  }),
});

const interestSchema = z.object({ id: z.number().int(), name_ru: z.string(), name_en: z.string() });

export const meSchema = z.object({
  id: z.number().int().positive(),
  email: z.string(),
  name: z.string(),
  birth_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  phone: z.string().nullable(),
  gender: z.string().nullable(),
  goal: z.string().nullable(),
  about: z.string().nullable(),
  quote: z.string().nullable(),
  zodiac: z.string().nullable(),
  looking_for: z.string().nullable(),
  photo_url: z.string().nullable(),
  is_hidden: z.boolean(),
  accept_cupid_arrows: z.boolean(),
  last_seen_at: z.string(),
  created_at: z.string(),
  city: z.object({ id: z.number().int(), name_ru: z.string(), name_en: z.string() }).nullable(),
  interests: z.array(interestSchema),
});

export const likeResponseSchema = z.object({
  liked: z.boolean(),
  is_like: z.boolean(),
  match: z.object({ id: z.number().int().positive() }).nullable(),
});

const matchUserSchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  photo_url: z.string().nullable(),
  online: z.boolean(),
  last_seen_at: z.string(),
});

export const matchHeaderSchema = z.object({
  id: z.number().int().positive(),
  created_at: z.string(),
  is_new: z.boolean(),
  user: matchUserSchema,
  profile: z.object({
    age: z.number().int().min(18).max(100),
    zodiac: z.string().nullable(),
    city: z.string().nullable(),
    gender: z.string().nullable(),
    goal: z.string().nullable(),
    about: z.string().nullable(),
    quote: z.string().nullable(),
    interests: z.array(z.string()),
    shared_interests_count: z.number().int().min(0),
  }),
});

export const matchListItemSchema = matchHeaderSchema.extend({
  unread_count: z.number().int().min(0),
  last_message: z
    .object({
      id: z.number().int(),
      sender_id: z.number().int(),
      body: z.string(),
      is_system: z.boolean(),
      created_at: z.string(),
    })
    .nullable(),
});

export const matchListSchema = z.array(matchListItemSchema);

export const messageSchema = z.object({
  id: z.number().int().positive(),
  match_id: z.number().int().positive(),
  sender_id: z.number().int().positive(),
  body: z.string(),
  is_system: z.boolean(),
  created_at: z.string(),
});

export const messageListSchema = z.array(messageSchema);

export const unreadOverviewSchema = z.object({
  senders: z.number().int().min(0),
  messages: z.number().int().min(0),
  chats: z.array(
    z.object({
      match_id: z.number().int().positive(),
      unread_count: z.number().int().positive(),
    }),
  ),
});

export const discoverItemSchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  age: z.number().int().min(18).max(100),
  gender: z.string().nullable(),
  goal: z.string().nullable(),
  about: z.string().nullable(),
  quote: z.string().nullable(),
  zodiac: z.string().nullable(),
  photo_url: z.string().nullable(),
  online: z.boolean(),
  accepts_cupid_arrows: z.boolean(),
  interests: z.array(z.string()),
  city: z.object({ id: z.number().int(), name_ru: z.string(), name_en: z.string() }).nullable(),
  shared_interests_count: z.number().int().min(0),
  incoming_arrow: z
    .object({
      id: z.number().int().positive(),
      body: z.string(),
      from_name: z.string(),
      created_at: z.string(),
    })
    .nullable(),
});

export const discoverResponseSchema = z.object({
  items: z.array(discoverItemSchema),
  next_cursor: z.string().nullable(),
});
