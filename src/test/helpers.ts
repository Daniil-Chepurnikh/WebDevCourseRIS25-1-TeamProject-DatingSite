import { vi } from "vitest";
import type { Me } from "../api";

/** Calendar date `years` ago from today, formatted as YYYY-MM-DD. */
export function yearsAgoDate(years: number): string {
  const today = new Date();
  const date = new Date(today.getFullYear() - years, today.getMonth(), today.getDate());
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Age in full years for an ISO birth date, mirroring the pages' calculation. */
export function ageForBirthDate(iso: string): number {
  const birth = new Date(iso);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  if (
    today.getMonth() < birth.getMonth() ||
    (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())
  ) {
    age -= 1;
  }
  return age;
}

export function buildMe(overrides: Partial<Me> = {}): Me {
  return {
    id: 1,
    email: "me@example.com",
    name: "Екатерина",
    birth_date: yearsAgoDate(28),
    phone: "+79990000000",
    gender: "female",
    goal: "relationships",
    about: "Люблю живые разговоры.",
    quote: "Жить интересно.",
    zodiac: "Водолей",
    looking_for: "all",
    photo_url: null,
    is_hidden: false,
    accept_cupid_arrows: true,
    city: { id: 1, name_ru: "Москва", name_en: "Moscow" },
    interests: [{ id: 10, name_ru: "Кино", name_en: "Cinema" }],
    ...overrides,
  };
}

export const referenceData = {
  cities: [
    { id: 1, name_ru: "Москва", name_en: "Moscow" },
    { id: 2, name_ru: "Казань", name_en: "Kazan" },
  ],
  interests: [
    { id: 10, name_ru: "Кино", name_en: "Cinema" },
    { id: 11, name_ru: "Йога", name_en: "Yoga" },
  ],
};

export function ok(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

export function fail(status: number, code: string, message: string): Response {
  return ok({ error: { code, message } }, status);
}

export function failWithoutJson(status: number): Response {
  return {
    ok: false,
    status,
    json: async () => {
      throw new Error("not json");
    },
  } as unknown as Response;
}

type FetchHandler = (url: string, init: RequestInit | undefined) => unknown;

/**
 * Stubs global fetch and routes by substring: the first matching pattern wins,
 * so list more specific patterns (e.g. "/matches/") before generic ones.
 */
export function stubFetch(routes: Array<[string, unknown]>, fallback?: unknown) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    for (const [pattern, result] of routes) {
      if (url.includes(pattern)) {
        const value = typeof result === "function" ? (result as FetchHandler)(url, init) : result;
        return (await value) as Response;
      }
    }
    if (fallback !== undefined) {
      const value =
        typeof fallback === "function" ? (fallback as FetchHandler)(url, init) : fallback;
      return (await value) as Response;
    }
    throw new Error(`Unexpected fetch: ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

export function bodyOf(fetchMock: ReturnType<typeof stubFetch>, call = 0): unknown {
  const init = fetchMock.mock.calls[call]?.[1] as RequestInit | undefined;
  return init?.body ? JSON.parse(String(init.body)) : undefined;
}

export function urlOf(fetchMock: ReturnType<typeof stubFetch>, call = 0): string {
  const input = fetchMock.mock.calls[call]?.[0];
  return typeof input === "string" ? input : String(input);
}

/** jsdom in this setup has no localStorage; installs a small in-memory one. */
export function installLocalStorageMock(initial: Record<string, string> = {}): Map<string, string> {
  const store = new Map(Object.entries(initial));
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: {
      clear: () => store.clear(),
      getItem: (key: string) => store.get(key) ?? null,
      removeItem: (key: string) => void store.delete(key),
      setItem: (key: string, value: string) => void store.set(key, String(value)),
    },
  });
  return store;
}

export function resetDocumentA11yAttributes(): void {
  document.documentElement.removeAttribute("data-contrast");
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.style.removeProperty("--font-scale");
}

export function callsTo(fetchMock: ReturnType<typeof stubFetch>, pattern: string): number {
  return fetchMock.mock.calls.filter(([input]) => String(input).includes(pattern)).length;
}
