// Demo data. Replace with real API calls later.

import { zodiacForBirthDate } from "./zodiac";

export type Gender = "Женщины" | "Мужчины" | "Другое" | "Не указан";
export type Sender = "me" | "them";

export interface Person {
  id: number;
  name: string;
  age: number;
  city: string;
  job: string;
  birthDate?: string;
  zodiac: string;
  quote: string;
  gender: Gender;
  goal: string;
  interests: string[];
  distance: number;
  online: boolean;
  /** Placeholder tint. Set `photo: "/photos/name.jpg"` to show a real picture. */
  color: string;
  photo?: string;
  liked?: boolean;
  isNew?: boolean;
}

export interface Me {
  name: string;
  age: number;
  city: string;
  job: string;
  birthDate: string;
  zodiac: string;
  quote: string;
  about: string;
  goal: string;
  interests: string[];
  fill: number;
  photo?: string;
}

export interface Message {
  from: Sender;
  text: string;
  time: string;
}

export interface Chat {
  id: number;
  unread: number;
  messages: Message[];
}

export interface Filters {
  min: number;
  max: number;
  gender: string;
  city: string;
  interest: string;
  goal: string;
}

export const me: Me = {
  name: "Екатерина",
  age: 28,
  birthDate: "1998-02-14",
  zodiac: zodiacForBirthDate("1998-02-14") ?? "",
  quote: "Люблю живые разговоры и неожиданные поездки.",
  city: "Москва",
  job: "Редактор в медиа",
  about:
    "Люблю живые разговоры, современное искусство и поездки, в которых всё идёт не по плану. Ищу человека, с которым можно быть собой.",
  goal: "Серьёзные отношения",
  interests: ["Искусство", "Путешествия", "Кино", "Кофе", "Йога", "Книги"],
  fill: 85,
};

export const people: Person[] = [
  {
    id: 1,
    name: "Алиса",
    age: 27,
    birthDate: "1999-04-12",
    zodiac: zodiacForBirthDate("1999-04-12") ?? "",
    quote: "Искусство лучше всего обсуждать за кофе.",
    city: "Москва",
    job: "Продуктовый дизайнер",
    gender: "Женщины",
    goal: "Серьёзные отношения",
    interests: ["Искусство", "Кофе", "Путешествия"],
    distance: 2,
    online: true,
    color: "var(--avatar-1)",
  },
  {
    id: 2,
    name: "София",
    age: 25,
    birthDate: "2001-01-27",
    zodiac: zodiacForBirthDate("2001-01-27") ?? "",
    quote: "Каждая поездка начинается с хорошего фильма.",
    city: "Санкт-Петербург",
    job: "Фотограф",
    gender: "Женщины",
    goal: "Общение",
    interests: ["Кино", "Путешествия", "Кофе"],
    distance: 630,
    online: true,
    color: "var(--avatar-2)",
    liked: true,
    isNew: true,
  },
  {
    id: 3,
    name: "Алексей",
    age: 29,
    birthDate: "1997-11-08",
    zodiac: zodiacForBirthDate("1997-11-08") ?? "",
    quote: "Люблю книги и спокойные вечера.",
    city: "Казань",
    job: "Архитектор",
    gender: "Мужчины",
    goal: "Серьёзные отношения",
    interests: ["Книги", "Йога"],
    distance: 800,
    online: false,
    color: "var(--avatar-3)",
    liked: true,
    isNew: true,
  },
  {
    id: 4,
    name: "Лера",
    age: 28,
    birthDate: "1998-05-19",
    zodiac: zodiacForBirthDate("1998-05-19") ?? "",
    quote: "Рисую то, что хочется запомнить.",
    city: "Москва",
    job: "Иллюстратор",
    gender: "Женщины",
    goal: "Дружба",
    interests: ["Искусство", "Кино"],
    distance: 5,
    online: true,
    color: "var(--avatar-4)",
    liked: true,
    isNew: true,
  },
  {
    id: 5,
    name: "Даниил",
    age: 31,
    birthDate: "1995-08-23",
    zodiac: zodiacForBirthDate("1995-08-23") ?? "",
    quote: "Музыка и кофе делают утро лучше.",
    city: "Санкт-Петербург",
    job: "Музыкант",
    gender: "Мужчины",
    goal: "Общение",
    interests: ["Кофе", "Книги"],
    distance: 630,
    online: false,
    color: "var(--avatar-5)",
    liked: true,
  },
  {
    id: 6,
    name: "Майя",
    age: 26,
    birthDate: "2000-06-30",
    zodiac: zodiacForBirthDate("2000-06-30") ?? "",
    quote: "Движение — мой способ перезарядиться.",
    city: "Сочи",
    job: "Тренер по йоге",
    gender: "Женщины",
    goal: "Серьёзные отношения",
    interests: ["Йога", "Путешествия"],
    distance: 1600,
    online: false,
    color: "var(--avatar-1)",
    liked: true,
  },
  {
    id: 7,
    name: "Роман",
    age: 28,
    birthDate: "1998-12-12",
    zodiac: zodiacForBirthDate("1998-12-12") ?? "",
    quote: "Ищу собеседника для новых историй.",
    city: "Москва",
    job: "Режиссёр монтажа",
    gender: "Мужчины",
    goal: "Общение",
    interests: ["Кино", "Кофе", "Искусство"],
    distance: 7,
    online: true,
    color: "var(--avatar-2)",
    liked: true,
  },
];

export const firstChats: Chat[] = [
  {
    id: 2,
    unread: 2,
    messages: [
      {
        from: "them",
        text: "Привет! Кажется, у нас совпало сразу несколько интересов",
        time: "12:40",
      },
      { from: "me", text: "Привет! Да, особенно кино и путешествия", time: "13:41" },
      { from: "them", text: "Тоже люблю авторское кино! Что смотрела недавно?", time: "14:42" },
    ],
  },
  {
    id: 4,
    unread: 0,
    messages: [{ from: "them", text: "Привет! Рада нашему совпадению", time: "вчера" }],
  },
  { id: 7, unread: 0, messages: [{ from: "them", text: "Тогда договорились", time: "пн" }] },
];

export const cities: string[] = ["Любой", ...new Set(people.map((p) => p.city))];
export const interestOptions: string[] = ["Любые", ...new Set(people.flatMap((p) => p.interests))];
export const goals: string[] = ["Любая", "Серьёзные отношения", "Общение", "Дружба"];
export const genders: string[] = ["Все", "Женщины", "Мужчины"];

/** Does this person match the chosen filters? */
export function is_possible(person: Person, f: Filters): boolean {
  return (
    person.age >= f.min &&
    person.age <= f.max &&
    (f.gender === "Все" || person.gender === f.gender) &&
    (f.city === "Любой" || person.city === f.city) &&
    (f.interest === "Любые" || person.interests.includes(f.interest)) &&
    (f.goal === "Любая" || person.goal === f.goal)
  );
}
