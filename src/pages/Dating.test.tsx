import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Dating } from "./Dating";
import type { DiscoverItem } from "../api";
import {
  ageForBirthDate,
  bodyOf,
  buildMe,
  fail,
  ok,
  referenceData,
  stubFetch,
  yearsAgoDate,
} from "../test/helpers";

function item(overrides: Partial<DiscoverItem> = {}): DiscoverItem {
  return {
    id: 11,
    name: "Юлия",
    age: 26,
    gender: "female",
    goal: "relationships",
    about: "Люблю театр и долгие прогулки.",
    quote: "Кофе с корицей лучше всего.",
    zodiac: "Лев",
    photo_url: null,
    online: true,
    accepts_cupid_arrows: true,
    interests: ["Театр", "Кино"],
    city: { id: 1, name_ru: "Москва", name_en: "Moscow" },
    shared_interests_count: 2,
    ...overrides,
  };
}

interface DatingOpts {
  items?: DiscoverItem[];
  moreItems?: DiscoverItem[];
  nextCursor?: string | null;
  remaining?: number;
  myAge?: number;
  birthDate?: string;
  onLike?: (body: Record<string, unknown>) => Response;
  onArrow?: (body: Record<string, unknown>) => Response;
  meFails?: boolean;
  referenceFails?: boolean;
  discoverFails?: boolean;
}

function stubDatingApi(opts: DatingOpts = {}) {
  const items = opts.items ?? [item()];
  const remaining = opts.remaining ?? 2;
  return stubFetch([
    [
      "/likes",
      (_url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        return opts.onLike ? opts.onLike(body) : ok({});
      },
    ],
    [
      "/cupid",
      (_url: string, init?: RequestInit) => {
        if (init?.method === "POST") {
          const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
          return opts.onArrow
            ? opts.onArrow(body)
            : ok({
                arrow: {
                  id: 5,
                  to_user_id: body.to_user_id,
                  body: body.body,
                  status: "pending",
                  created_at: "",
                },
                remaining: remaining - 1,
              });
        }
        return ok({ limit: 3, remaining, incoming: [] });
      },
    ],
    [
      "/discover",
      (url: string) => {
        if (opts.discoverFails) return fail(500, "INTERNAL", "Лента недоступна");
        if (url.includes("cursor=")) {
          return ok({ items: opts.moreItems ?? [], next_cursor: null });
        }
        return ok({ items, next_cursor: opts.nextCursor ?? null });
      },
    ],
    [
      "/reference",
      opts.referenceFails ? fail(500, "INTERNAL", "Справочник недоступен") : ok(referenceData),
    ],
    [
      "/me",
      opts.meFails
        ? fail(401, "UNAUTHORIZED", "Сессия истекла")
        : ok(buildMe({ birth_date: opts.birthDate ?? yearsAgoDate(opts.myAge ?? 28) })),
    ],
  ]);
}

function discoverUrls(fetchMock: ReturnType<typeof stubDatingApi>): string[] {
  return fetchMock.mock.calls
    .map(([input]) => String(input))
    .filter((url) => url.includes("/discover"));
}

function postCalls(fetchMock: ReturnType<typeof stubDatingApi>, pattern: string): number {
  return fetchMock.mock.calls.filter(
    ([input, init]) =>
      String(input).includes(pattern) && (init as RequestInit | undefined)?.method === "POST",
  ).length;
}

function openFilters() {
  fireEvent.click(screen.getByRole("button", { name: /Фильтры/ }));
}

describe("Dating", () => {
  it("shows the loading hint until the first page arrives", async () => {
    stubFetch([
      ["/cupid", ok({ limit: 3, remaining: 3, incoming: [] })],
      ["/discover", new Promise(() => undefined)],
      ["/reference", ok(referenceData)],
      ["/me", ok(buildMe())],
    ]);
    render(<Dating />);
    expect(await screen.findByText("Загружаем анкеты…")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Знакомства" })).toBeInTheDocument();
  });

  it("renders the first card with zodiac, quote, goal, tags and shared interests", async () => {
    stubDatingApi();
    const { container } = render(<Dating />);

    expect(await screen.findByRole("heading", { name: /Юлия, 26/ })).toBeInTheDocument();
    expect(screen.getByText("Москва · Лев · Серьёзные отношения")).toBeInTheDocument();
    expect(screen.getByText("«Кофе с корицей лучше всего.»")).toBeInTheDocument();
    expect(screen.getByText("Люблю театр и долгие прогулки.")).toBeInTheDocument();
    expect(screen.getByText("Общих интересов: 2")).toBeInTheDocument();
    expect(screen.getByLabelText("Сейчас онлайн")).toBeInTheDocument();
    // toolbar shows the remaining arrows and the active age filter
    expect(screen.getByText("2/3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Пропустить/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Нравится/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Стрела Купидона$/ })).toBeInTheDocument();
    // placeholder initial without a photo
    expect(container.querySelector("img.profile-photo")).toBeNull();
  });

  it("renders a photo when the card has one", async () => {
    stubDatingApi({ items: [item({ photo_url: "/photos/yulia.jpg" })] });
    const { container } = render(<Dating />);
    await screen.findByRole("heading", { name: /Юлия, 26/ });
    expect(container.querySelector("img.profile-photo")).toHaveAttribute(
      "src",
      "/photos/yulia.jpg",
    );
  });

  it("renders a minimal card without optional fields", async () => {
    stubDatingApi({
      items: [
        item({
          quote: null,
          zodiac: null,
          goal: null,
          city: null,
          about: null,
          online: false,
          shared_interests_count: 0,
          accepts_cupid_arrows: false,
          gender: null,
          interests: [],
        }),
      ],
    });
    render(<Dating />);

    expect(await screen.findByRole("heading", { name: /Юлия, 26/ })).toBeInTheDocument();
    expect(screen.getByText("Без города")).toBeInTheDocument();
    expect(screen.queryByText(/Общих интересов/)).toBeNull();
    expect(screen.queryByLabelText("Сейчас онлайн")).toBeNull();
    expect(screen.getByText("Этот пользователь не принимает Стрелы Купидона")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Стрела Купидона$/ })).toBeNull();
  });

  it("likes a card, posts the reaction and moves to the next person", async () => {
    const fetchMock = stubDatingApi({
      items: [item(), item({ id: 12, name: "Ольга", age: 31 })],
    });
    render(<Dating />);
    await screen.findByRole("heading", { name: /Юлия, 26/ });

    fireEvent.click(screen.getByRole("button", { name: /Нравится/ }));

    expect(await screen.findByText("Вам понравилась Юлия")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: /Ольга, 31/ })).toBeInTheDocument();
    expect(postCalls(fetchMock, "/likes")).toBe(1);
    const likeIndex = fetchMock.mock.calls.findIndex(([input]) => String(input).includes("/likes"));
    expect(likeIndex).toBeGreaterThanOrEqual(0);
    expect(bodyOf(fetchMock, likeIndex)).toEqual({ to_user_id: 11, is_like: true });
  });

  it("skips a card with a dislike and shows the empty state when the deck ends", async () => {
    const fetchMock = stubDatingApi();
    render(<Dating />);
    await screen.findByRole("heading", { name: /Юлия, 26/ });

    fireEvent.click(screen.getByRole("button", { name: /Пропустить/ }));

    expect(await screen.findByText("Анкета пропущена")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Анкеты закончились" })).toBeInTheDocument();
    expect(screen.getByText(/Попробуйте расширить фильтры/)).toBeInTheDocument();
    const likeIndex = fetchMock.mock.calls.findIndex(([input]) => String(input).includes("/likes"));
    expect(likeIndex).toBeGreaterThanOrEqual(0);
    expect(bodyOf(fetchMock, likeIndex)).toEqual({ to_user_id: 11, is_like: false });
  });

  it("keeps the card and shows the server message when a like fails", async () => {
    stubDatingApi({ onLike: () => fail(409, "ALREADY_MATCHED", "Вы уже совпали") });
    render(<Dating />);
    await screen.findByRole("heading", { name: /Юлия, 26/ });

    fireEvent.click(screen.getByRole("button", { name: /Нравится/ }));

    expect(await screen.findByText("Вы уже совпали")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Юлия, 26/ })).toBeInTheDocument();
  });

  it("sends a Cupid arrow, decrements the counter and blocks a repeat", async () => {
    const fetchMock = stubDatingApi();
    render(<Dating />);
    await screen.findByRole("heading", { name: /Юлия, 26/ });

    fireEvent.click(screen.getByRole("button", { name: /Стрела Купидона$/ }));
    const textarea = screen.getByLabelText(/Стрела Купидона — одно короткое сообщение/);
    expect(screen.getByText("0/200 · осталось 2 из 3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Отправить стрелу" })).toBeDisabled();

    fireEvent.change(textarea, { target: { value: "  Привет! Понравился театр.  " } });
    expect(screen.getByText(/осталось 2 из 3/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Отправить стрелу" }));

    expect(await screen.findByText("Стрела отправлена Юлия. Осталось 1 из 3")).toBeInTheDocument();
    expect(screen.queryByLabelText(/Стрела Купидона — одно короткое сообщение/)).toBeNull();
    expect(screen.getByText("Стрела отправлена, ждём ответа")).toBeInTheDocument();
    expect(screen.getByText("1/3")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Стрела Купидона$/ })).toBeNull();

    const arrowIndex = fetchMock.mock.calls.findIndex(
      ([input, init]) =>
        String(input).includes("/cupid") && (init as RequestInit)?.method === "POST",
    );
    expect(arrowIndex).toBeGreaterThanOrEqual(0);
    expect(bodyOf(fetchMock, arrowIndex)).toEqual({
      to_user_id: 11,
      body: "Привет! Понравился театр.",
    });
  });

  it("disables sending an arrow with only whitespace and can cancel the form", async () => {
    const fetchMock = stubDatingApi();
    render(<Dating />);
    await screen.findByRole("heading", { name: /Юлия, 26/ });

    fireEvent.click(screen.getByRole("button", { name: /Стрела Купидона$/ }));
    fireEvent.change(screen.getByLabelText(/Стрела Купидона — одно короткое сообщение/), {
      target: { value: "   " },
    });
    expect(screen.getByRole("button", { name: "Отправить стрелу" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Отмена" }));
    expect(screen.queryByLabelText(/Стрела Купидона — одно короткое сообщение/)).toBeNull();
    expect(postCalls(fetchMock, "/cupid")).toBe(0);
    // the arrow button is available again for the same card after cancelling
    expect(screen.getByRole("button", { name: /Стрела Купидона$/ })).toBeInTheDocument();
  });

  it("shows the server message and keeps the arrow form open when sending fails", async () => {
    stubDatingApi({ onArrow: () => fail(429, "RATE_LIMITED", "Лимит стрел исчерпан") });
    render(<Dating />);
    await screen.findByRole("heading", { name: /Юлия, 26/ });

    fireEvent.click(screen.getByRole("button", { name: /Стрела Купидона$/ }));
    fireEvent.change(screen.getByLabelText(/Стрела Купидона — одно короткое сообщение/), {
      target: { value: "Привет" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Отправить стрелу" }));

    expect(await screen.findByText("Лимит стрел исчерпан")).toBeInTheDocument();
    expect(screen.getByLabelText(/Стрела Купидона — одно короткое сообщение/)).toBeInTheDocument();
  });

  it("hides the arrow when none are left this month", async () => {
    stubDatingApi({ remaining: 0 });
    render(<Dating />);
    await screen.findByRole("heading", { name: /Юлия, 26/ });

    expect(screen.getByText("Стрелы Купидона на этот месяц закончились")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Стрела Купидона$/ })).toBeNull();
    expect(screen.getByText("0/3")).toBeInTheDocument();
  });

  it("toggles the filters panel, disables age inputs for «любой возраст» and applies filters", async () => {
    const fetchMock = stubDatingApi({ myAge: 28 });
    render(<Dating />);
    await screen.findByRole("heading", { name: /Юлия, 26/ });

    const filtersButton = screen.getByRole("button", { name: /Фильтры/ });
    expect(filtersButton).toHaveAttribute("aria-expanded", "false");
    openFilters();
    expect(filtersButton).toHaveAttribute("aria-expanded", "true");

    // default age range is ±7 around the user's age (28 -> 21..35)
    expect(screen.getByLabelText("Возраст от")).toHaveValue(21);
    expect(screen.getByLabelText("Возраст до")).toHaveValue(35);

    const anyAge = screen.getByLabelText(/Любой возраст \(18\+\)/);
    fireEvent.click(anyAge);
    expect(screen.getByLabelText("Возраст от")).toBeDisabled();
    expect(screen.getByLabelText("Возраст до")).toBeDisabled();
    fireEvent.click(anyAge);
    expect(screen.getByLabelText("Возраст от")).not.toBeDisabled();

    fireEvent.change(screen.getByLabelText("Возраст от"), { target: { value: "30" } });
    fireEvent.change(screen.getByLabelText("Возраст до"), { target: { value: "40" } });
    fireEvent.change(screen.getByLabelText("Кого ищем"), { target: { value: "female" } });
    fireEvent.change(screen.getByLabelText("Город"), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText("Интересы"), { target: { value: "10" } });
    fireEvent.change(screen.getByLabelText("Цель"), { target: { value: "friends" } });
    fireEvent.click(screen.getByRole("button", { name: "Показать" }));

    await waitFor(() => expect(discoverUrls(fetchMock).length).toBeGreaterThan(1));
    const lastUrl = new URL(discoverUrls(fetchMock).at(-1) as string, "http://local");
    expect(lastUrl.searchParams.get("min_age")).toBe("30");
    expect(lastUrl.searchParams.get("max_age")).toBe("40");
    expect(lastUrl.searchParams.get("any_age")).toBe("false");
    expect(lastUrl.searchParams.get("gender")).toBe("female");
    expect(lastUrl.searchParams.get("city_id")).toBe("2");
    expect(lastUrl.searchParams.get("interest_id")).toBe("10");
    expect(lastUrl.searchParams.get("goal")).toBe("friends");
  });

  it("derives the default age range from the age before this year's birthday", async () => {
    const birthDate = `${new Date().getFullYear() - 28}-12-31`;
    stubDatingApi({ birthDate });
    render(<Dating />);
    await screen.findByRole("heading", { name: /Юлия, 26/ });

    openFilters();
    const age = ageForBirthDate(birthDate);
    expect(screen.getByLabelText("Возраст от")).toHaveValue(Math.max(18, age - 7));
    expect(screen.getByLabelText("Возраст до")).toHaveValue(Math.min(100, age + 7));
  });

  it("sends any_age=true when the switch is on", async () => {
    const fetchMock = stubDatingApi();
    render(<Dating />);
    await screen.findByRole("heading", { name: /Юлия, 26/ });

    openFilters();
    fireEvent.click(screen.getByLabelText(/Любой возраст \(18\+\)/));
    fireEvent.click(screen.getByRole("button", { name: "Показать" }));

    await waitFor(() => expect(discoverUrls(fetchMock).length).toBeGreaterThan(1));
    const lastUrl = new URL(discoverUrls(fetchMock).at(-1) as string, "http://local");
    expect(lastUrl.searchParams.get("any_age")).toBe("true");
  });

  it("resets filters from the empty state back to the default age range", async () => {
    const fetchMock = stubDatingApi({ items: [], myAge: 28 });
    render(<Dating />);

    expect(await screen.findByRole("heading", { name: "Анкеты закончились" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Сбросить фильтры" }));

    await waitFor(() => expect(discoverUrls(fetchMock).length).toBeGreaterThan(1));
    const lastUrl = new URL(discoverUrls(fetchMock).at(-1) as string, "http://local");
    expect(lastUrl.searchParams.get("min_age")).toBe("21");
    expect(lastUrl.searchParams.get("max_age")).toBe("35");
  });

  it("applies all filters together (gender + city + age + interest + goal) with empty result", async () => {
    const fetchMock = stubDatingApi({ items: [], myAge: 28 });
    render(<Dating />);
    await screen.findByRole("heading", { name: "Анкеты закончились" });

    openFilters();
    fireEvent.change(screen.getByLabelText("Возраст от"), { target: { value: "25" } });
    fireEvent.change(screen.getByLabelText("Возраст до"), { target: { value: "35" } });
    fireEvent.change(screen.getByLabelText("Кого ищем"), { target: { value: "female" } });
    fireEvent.change(screen.getByLabelText("Город"), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("Интересы"), { target: { value: "10" } });
    fireEvent.change(screen.getByLabelText("Цель"), { target: { value: "relationships" } });
    fireEvent.click(screen.getByRole("button", { name: "Показать" }));

    await waitFor(() => expect(discoverUrls(fetchMock).length).toBeGreaterThan(1));
    const lastUrl = new URL(discoverUrls(fetchMock).at(-1) as string, "http://local");
    expect(lastUrl.searchParams.get("min_age")).toBe("25");
    expect(lastUrl.searchParams.get("max_age")).toBe("35");
    expect(lastUrl.searchParams.get("gender")).toBe("female");
    expect(lastUrl.searchParams.get("city_id")).toBe("1");
    expect(lastUrl.searchParams.get("interest_id")).toBe("10");
    expect(lastUrl.searchParams.get("goal")).toBe("relationships");
    expect(lastUrl.searchParams.get("any_age")).toBe("false");

    expect(await screen.findByRole("heading", { name: "Анкеты закончились" })).toBeInTheDocument();
    expect(screen.getByText(/Попробуйте расширить фильтры/)).toBeInTheDocument();
  });

  it("switches between card deck and feed view", async () => {
    stubDatingApi({
      items: [
        item(),
        item({ id: 12, name: "Ольга", age: 31, about: "Про Ольгу", interests: ["Йога"] }),
      ],
    });
    render(<Dating />);
    await screen.findByRole("heading", { name: /Юлия, 26/ });

    const feedButton = screen.getByRole("button", { name: "Лента" });
    const cardsButton = screen.getByRole("button", { name: "Карточки" });
    expect(cardsButton).toHaveAttribute("aria-pressed", "true");
    expect(feedButton).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(feedButton);
    expect(feedButton).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("heading", { level: 3, name: /Юлия, 26/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: /Ольга, 31/ })).toBeInTheDocument();
    expect(screen.getByText("Про Ольгу")).toBeInTheDocument();

    fireEvent.click(cardsButton);
    expect(screen.getByRole("heading", { level: 2, name: /Юлия, 26/ })).toBeInTheDocument();
    expect(screen.queryByText("Про Ольгу")).toBeNull();
  });

  it("shows the empty state in feed view too", async () => {
    stubDatingApi({ items: [] });
    render(<Dating />);
    await screen.findByRole("heading", { name: "Анкеты закончились" });

    fireEvent.click(screen.getByRole("button", { name: "Лента" }));
    expect(screen.getByRole("heading", { name: "Анкеты закончились" })).toBeInTheDocument();
  });

  it("loads more cards with the cursor and appends them", async () => {
    const fetchMock = stubDatingApi({
      items: [item()],
      moreItems: [item({ id: 12, name: "Ольга", age: 31 })],
      nextCursor: "cursor-2",
    });
    render(<Dating />);
    await screen.findByRole("heading", { name: /Юлия, 26/ });

    fireEvent.click(screen.getByRole("button", { name: "Загрузить ещё анкеты" }));

    await waitFor(() =>
      expect(discoverUrls(fetchMock).some((u) => u.includes("cursor=cursor-2"))).toBe(true),
    );
    // the load-more button disappears once the cursor is exhausted
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Загрузить ещё анкеты" })).toBeNull(),
    );

    fireEvent.click(screen.getByRole("button", { name: "Лента" }));
    expect(screen.getByRole("heading", { level: 3, name: /Юлия, 26/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: /Ольга, 31/ })).toBeInTheDocument();
  });

  it("shows empty state when city filter matches no one", async () => {
    const fetchMock = stubDatingApi({ items: [], myAge: 28 });
    render(<Dating />);
    await screen.findByRole("heading", { name: "Анкеты закончились" });

    openFilters();
    fireEvent.change(screen.getByLabelText("Город"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Показать" }));

    await waitFor(() => expect(discoverUrls(fetchMock).length).toBeGreaterThan(1));
    const lastUrl = new URL(discoverUrls(fetchMock).at(-1) as string, "http://local");
    expect(lastUrl.searchParams.get("city_id")).toBe("2");

    expect(await screen.findByRole("heading", { name: "Анкеты закончились" })).toBeInTheDocument();
    expect(screen.getByText(/Попробуйте расширить фильтры/)).toBeInTheDocument();
  });

  it("shows the session error when the profile request fails", async () => {
    stubDatingApi({ meFails: true });
    render(<Dating />);

    expect(await screen.findByText("Сессия истекла")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Анкеты закончились" })).toBeInTheDocument();
  });

  it("shows the reference error when the initial load fails", async () => {
    stubDatingApi({ referenceFails: true });
    render(<Dating />);

    expect(await screen.findByText("Справочник недоступен")).toBeInTheDocument();
  });

  it("shows the discover error when the feed request fails", async () => {
    stubDatingApi({ discoverFails: true });
    render(<Dating />);

    expect(await screen.findByText("Лента недоступна")).toBeInTheDocument();
  });

  /* ---------- нагрузка / устойчивость ---------- */

  it("does not double-post a like on two rapid clicks", async () => {
    const fetchMock = stubDatingApi({
      items: [item(), item({ id: 12, name: "Ольга", age: 31 })],
    });
    render(<Dating />);
    await screen.findByRole("heading", { name: /Юлия, 26/ });

    const likeBtn = screen.getByRole("button", { name: /Нравится/ });
    fireEvent.click(likeBtn);
    fireEvent.click(likeBtn);

    await waitFor(() => screen.findByText("Вам понравилась Юлия"));
    expect(postCalls(fetchMock, "/likes")).toBe(1);
    const likeIndex = fetchMock.mock.calls.findIndex(
      ([input, init]) =>
        String(input).includes("/likes") && (init as RequestInit)?.method === "POST",
    );
    expect(likeIndex).toBeGreaterThanOrEqual(0);
    expect(bodyOf(fetchMock, likeIndex)).toEqual({ to_user_id: 11, is_like: true });
  });

  it("does not double-post a dislike on two rapid clicks", async () => {
    const fetchMock = stubDatingApi();
    render(<Dating />);
    await screen.findByRole("heading", { name: /Юлия, 26/ });

    const skipBtn = screen.getByRole("button", { name: /Пропустить/ });
    fireEvent.click(skipBtn);
    fireEvent.click(skipBtn);

    await waitFor(() => screen.findByText("Анкета пропущена"));
    expect(postCalls(fetchMock, "/likes")).toBe(1);
    const likeIndex = fetchMock.mock.calls.findIndex(
      ([input, init]) =>
        String(input).includes("/likes") && (init as RequestInit)?.method === "POST",
    );
    expect(likeIndex).toBeGreaterThanOrEqual(0);
    expect(bodyOf(fetchMock, likeIndex)).toEqual({ to_user_id: 11, is_like: false });
  });

  it("does not double-send a Cupid arrow on rapid send clicks", async () => {
    const fetchMock = stubDatingApi();
    render(<Dating />);
    await screen.findByRole("heading", { name: /Юлия, 26/ });

    fireEvent.click(screen.getByRole("button", { name: /Стрела Купидона$/ }));
    const textarea = screen.getByLabelText(/Стрела Купидона — одно короткое сообщение/);
    fireEvent.change(textarea, { target: { value: "Привет" } });

    const sendBtn = screen.getByRole("button", { name: "Отправить стрелу" });
    fireEvent.click(sendBtn);
    fireEvent.click(sendBtn);

    expect(await screen.findByText("Стрела отправлена Юлия. Осталось 1 из 3"));
    expect(postCalls(fetchMock, "/cupid")).toBe(1);
    const arrowIndex = fetchMock.mock.calls.findIndex(
      ([input, init]) =>
        String(input).includes("/cupid") && (init as RequestInit)?.method === "POST",
    );
    expect(bodyOf(fetchMock, arrowIndex)).toEqual({ to_user_id: 11, body: "Привет" });
  });

  it("opens and closes the arrow form repeatedly without sending any request", async () => {
    const fetchMock = stubDatingApi();
    render(<Dating />);
    await screen.findByRole("heading", { name: /Юлия, 26/ });

    const arrowBtn = screen.getByRole("button", { name: /Стрела Купидона$/ });
    for (let i = 0; i < 5; i++) {
      fireEvent.click(arrowBtn);
      expect(
        screen.getByLabelText(/Стрела Купидона — одно короткое сообщение/),
      ).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Отмена" }));
      expect(screen.queryByLabelText(/Стрела Купидона — одно короткое сообщение/)).toBeNull();
    }

    expect(postCalls(fetchMock, "/cupid")).toBe(0);
    // button still available after all the toggling
    expect(screen.getByRole("button", { name: /Стрела Купидона$/ })).toBeInTheDocument();
  });
});
