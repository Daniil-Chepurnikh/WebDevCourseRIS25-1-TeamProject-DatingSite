import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Profile } from "./Profile";
import type { Me } from "../api";
import {
  ageForBirthDate,
  buildMe,
  fail,
  ok,
  referenceData,
  stubFetch,
  yearsAgoDate,
} from "../test/helpers";

function mockProfile(me: Me, onPatch?: (body: unknown) => Response) {
  return stubFetch([
    ["/reference", ok(referenceData)],
    [
      "/me",
      (_url: string, init?: RequestInit) => {
        if (init?.method === "PATCH") {
          const body = init.body ? JSON.parse(String(init.body)) : {};
          return onPatch ? onPatch(body) : ok(me);
        }
        return ok(me);
      },
    ],
  ]);
}

describe("Profile", () => {
  it("shows the loading state while the profile is being fetched", () => {
    stubFetch([
      ["/reference", new Promise(() => undefined)],
      ["/me", new Promise(() => undefined)],
    ]);
    render(<Profile />);
    expect(screen.getByText("Загрузка профиля…")).toBeInTheDocument();
  });

  it("shows an error when the profile cannot be loaded", async () => {
    stubFetch([
      ["/reference", ok(referenceData)],
      ["/me", fail(500, "INTERNAL", "boom")],
    ]);
    render(<Profile />);
    expect(await screen.findByText("Не удалось загрузить профиль")).toBeInTheDocument();
  });

  it("renders the rich profile card in view mode", async () => {
    const me = buildMe({
      name: "Анна",
      birth_date: yearsAgoDate(30),
      photo_url: "/photos/anna.jpg",
      goal: "friends",
      looking_for: "women",
    });
    mockProfile(me);
    const { container } = render(<Profile />);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Мой профиль" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Анна, 30" })).toBeInTheDocument();
    expect(screen.getByAltText("Ваше фото")).toHaveAttribute("src", "/photos/anna.jpg");
    expect(container.textContent).toContain("Москва · Водолей");
    // the quote is shown both on the card and in the details column
    expect(screen.getAllByText("«Жить интересно.»")).toHaveLength(2);
    expect(screen.getByText("Люблю живые разговоры.")).toBeInTheDocument();
    expect(screen.getByText("Женщин")).toBeInTheDocument();
    expect(screen.getByText("Дружба")).toBeInTheDocument();
    expect(screen.getByText("Кино")).toBeInTheDocument();

    const bar = screen.getByRole("progressbar", { name: "Заполненность профиля" });
    expect(bar).toHaveAttribute("aria-valuenow", "100");
  });

  it("renders fallbacks for a sparse profile", async () => {
    const me = buildMe({
      name: "Борис",
      birth_date: yearsAgoDate(41),
      phone: null,
      about: null,
      quote: null,
      goal: null,
      looking_for: null,
      zodiac: null,
      photo_url: null,
      city: null,
      interests: [],
    });
    mockProfile(me);
    render(<Profile />);

    expect(await screen.findByRole("heading", { name: "Борис, 41" })).toBeInTheDocument();
    expect(screen.getByText("Город не указан")).toBeInTheDocument();
    expect(screen.getByText("Информация о себе пока не указана")).toBeInTheDocument();
    expect(screen.getByText("Цитата не указана")).toBeInTheDocument();
    expect(screen.getByText("Всех")).toBeInTheDocument();
    expect(screen.getByText("Не указана")).toBeInTheDocument();
    expect(screen.getByText("Интересы не указаны")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50");
    // initial-letter placeholder instead of a photo
    expect(screen.queryByAltText("Ваше фото")).toBeNull();
  });

  it("computes the age before this year's birthday has occurred", async () => {
    const birthDate = `${new Date().getFullYear() - 41}-12-31`;
    mockProfile(buildMe({ name: "Борис", birth_date: birthDate }));
    render(<Profile />);

    expect(
      await screen.findByRole("heading", { name: `Борис, ${ageForBirthDate(birthDate)}` }),
    ).toBeInTheDocument();
  });

  it("falls back to «Не указано» for unknown looking-for and goal values", async () => {
    mockProfile(buildMe({ looking_for: "everyone", goal: "mystery" as Me["goal"] }));
    const { container } = render(<Profile />);
    await screen.findByRole("heading", { level: 1, name: "Мой профиль" });
    expect(container.textContent).toContain("Не указано");
    expect(container.textContent).toContain("Не указана");
  });

  it("switches to editing controls and back with cancel", async () => {
    mockProfile(buildMe());
    render(<Profile />);
    await screen.findByRole("heading", { level: 1, name: "Мой профиль" });

    fireEvent.click(screen.getByRole("button", { name: /Редактировать/ }));

    expect(screen.getByLabelText("О себе")).toHaveValue("Люблю живые разговоры.");
    expect(screen.getByLabelText("Короткая цитата")).toHaveValue("Жить интересно.");
    expect(screen.getByLabelText("Кого ищу")).toHaveValue("all");
    expect(screen.getByLabelText("Цель знакомства")).toHaveValue("relationships");
    expect(screen.getByLabelText("Город")).toHaveValue("1");
    expect(screen.getByRole("button", { name: /Кино ✓/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Йога \+/ })).toBeInTheDocument();
    expect(screen.getByText("Изменить фото")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Отмена" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Отмена" }));
    expect(screen.queryByLabelText("О себе")).toBeNull();
    expect(screen.getByRole("button", { name: /Редактировать/ })).toBeInTheDocument();
  });

  it("saves edits with PATCH /me and returns to view mode", async () => {
    let savedBody: unknown;
    const base = buildMe();
    const fetchMock = mockProfile(base, (body) => {
      savedBody = body;
      return ok({ ...base, about: "Новое о себе" });
    });
    render(<Profile />);
    await screen.findByRole("heading", { level: 1, name: "Мой профиль" });

    fireEvent.click(screen.getByRole("button", { name: /Редактировать/ }));
    fireEvent.change(screen.getByLabelText("О себе"), { target: { value: "Новое о себе" } });
    fireEvent.change(screen.getByLabelText("Короткая цитата"), {
      target: { value: "Новая цитата" },
    });
    fireEvent.change(screen.getByLabelText("Кого ищу"), { target: { value: "women" } });
    fireEvent.change(screen.getByLabelText("Цель знакомства"), { target: { value: "interests" } });
    fireEvent.change(screen.getByLabelText("Город"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: /Кино ✓/ }));
    fireEvent.click(screen.getByRole("button", { name: /Йога \+/ }));
    fireEvent.click(screen.getByRole("button", { name: /Сохранить/ }));

    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Редактировать/ })).toBeInTheDocument(),
    );
    expect(savedBody).toEqual({
      about: "Новое о себе",
      quote: "Новая цитата",
      looking_for: "women",
      goal: "interests",
      city_id: 2,
      interest_ids: [11],
      photo_url: null,
    });
    expect(fetchMock).toHaveBeenCalled();
    expect(screen.getByText("Новое о себе")).toBeInTheDocument();
    expect(screen.getAllByText("«Новая цитата»")).toHaveLength(2);
  });

  it("converts emptied about/quote to null when saving", async () => {
    let savedBody: Record<string, unknown> = {};
    mockProfile(buildMe(), (body) => {
      savedBody = body as Record<string, unknown>;
      return ok(buildMe());
    });
    render(<Profile />);
    await screen.findByRole("heading", { level: 1, name: "Мой профиль" });

    fireEvent.click(screen.getByRole("button", { name: /Редактировать/ }));
    fireEvent.change(screen.getByLabelText("О себе"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Короткая цитата"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: /Сохранить/ }));

    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Редактировать/ })).toBeInTheDocument(),
    );
    expect(savedBody.about).toBeNull();
    expect(savedBody.quote).toBeNull();
  });

  it("shows the server message and stays in edit mode when saving fails", async () => {
    mockProfile(buildMe(), () => fail(400, "VALIDATION", "Город не найден"));
    render(<Profile />);
    await screen.findByRole("heading", { level: 1, name: "Мой профиль" });

    fireEvent.click(screen.getByRole("button", { name: /Редактировать/ }));
    fireEvent.click(screen.getByRole("button", { name: /Сохранить/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Город не найден");
    expect(screen.getByRole("button", { name: /Сохранить/ })).toBeInTheDocument();
    expect(screen.getByLabelText("О себе")).toBeInTheDocument();
  });

  it("previews a newly chosen photo via an object URL", async () => {
    const createObjectURL = vi.fn(() => "blob:chosen-photo");
    URL.createObjectURL = createObjectURL;
    mockProfile(buildMe({ photo_url: null }));
    render(<Profile />);
    await screen.findByRole("heading", { level: 1, name: "Мой профиль" });

    fireEvent.click(screen.getByRole("button", { name: /Редактировать/ }));
    const input = screen
      .getByText("Изменить фото")
      .parentElement?.querySelector("input[type='file']");
    expect(input).not.toBeNull();
    const file = new File(["fake"], "photo.png", { type: "image/png" });
    fireEvent.change(input as HTMLInputElement, { target: { files: [file] } });

    await waitFor(() =>
      expect(screen.getByAltText("Ваше фото")).toHaveAttribute("src", "blob:chosen-photo"),
    );
    expect(createObjectURL).toHaveBeenCalledWith(file);
  });

  it("ignores an empty file selection", async () => {
    mockProfile(buildMe({ photo_url: null }));
    render(<Profile />);
    await screen.findByRole("heading", { level: 1, name: "Мой профиль" });

    fireEvent.click(screen.getByRole("button", { name: /Редактировать/ }));
    const input = screen
      .getByText("Изменить фото")
      .parentElement?.querySelector("input[type='file']");
    fireEvent.change(input as HTMLInputElement, { target: { files: [] } });
    expect(screen.queryByAltText("Ваше фото")).toBeNull();
  });
});
