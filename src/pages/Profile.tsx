import { useState, useEffect } from "react";
import type { ChangeEvent } from "react";
import { Icon } from "../components/Icon";
import { api, getProfileCompletion, patch, photoSrc, uploadPhoto } from "../api";
import type { Me, ReferenceItem } from "../api";
import { fileToWebp } from "../photos";

const lookingForLabels: Record<string, string> = {
  all: "Всех",
  women: "Женщин",
  men: "Мужчин",
};
const goalLabels: Record<string, string> = {
  relationships: "Серьёзные отношения",
  friends: "Дружба",
  interests: "Общение и интересы",
};

function ageOf(birthDate: string): number {
  const birth = new Date(birthDate);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

export function Profile() {
  const [user, setUser] = useState<Me | null>(null);
  const [reference, setReference] = useState<{
    cities: ReferenceItem[];
    interests: ReferenceItem[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [about, setAbout] = useState("");
  const [quote, setQuote] = useState("");
  const [lookingFor, setLookingFor] = useState("all");
  const [goal, setGoal] = useState("");
  const [cityId, setCityId] = useState<number | null>(null);
  const [selectedInterests, setSelectedInterests] = useState<number[]>([]);
  const [photo, setPhoto] = useState<string | null>(null);
  const [pendingPhoto, setPendingPhoto] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);

  useEffect(() => {
    Promise.all([
      api<Me>("/me"),
      api<{ cities: ReferenceItem[]; interests: ReferenceItem[] }>("/reference"),
    ])
      .then(([userData, refData]) => {
        setUser(userData);
        setReference(refData);
        setAbout(userData.about ?? "");
        setQuote(userData.quote ?? "");
        setLookingFor(userData.looking_for ?? "all");
        setGoal(userData.goal ?? "");
        setCityId(userData.city?.id ?? null);
        setSelectedInterests(userData.interests.map((i) => i.id));
        setPhoto(photoSrc(userData.photo_url));
        setLoading(false);
      })
      .catch(() => {
        setError("Не удалось загрузить профиль");
        setLoading(false);
      });
  }, []);

  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  async function changePhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoBusy(true);
    setError(null);
    try {
      const webp = await fileToWebp(file);
      const preview = URL.createObjectURL(webp);
      setPreviewUrl(preview);
      setPendingPhoto(webp);
      setPhoto(preview);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось обработать фото");
    } finally {
      setPhotoBusy(false);
      e.target.value = "";
    }
  }

  function cancelEditing() {
    if (user) {
      setAbout(user.about ?? "");
      setQuote(user.quote ?? "");
      setLookingFor(user.looking_for ?? "all");
      setGoal(user.goal ?? "");
      setCityId(user.city?.id ?? null);
      setSelectedInterests(user.interests.map((interest) => interest.id));
      setPhoto(photoSrc(user.photo_url));
    }
    setPendingPhoto(null);
    setPreviewUrl(null);
    setError(null);
    setEditing(false);
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      if (pendingPhoto) {
        const withPhoto = await uploadPhoto(pendingPhoto);
        setUser(withPhoto);
        setPendingPhoto(null);
        setPreviewUrl(null);
        setPhoto(photoSrc(withPhoto.photo_url));
      }
      const updated = await patch<Me>("/me", {
        about: about || null,
        quote: quote || null,
        looking_for: lookingFor || null,
        goal: goal || null,
        city_id: cityId,
        interest_ids: selectedInterests,
      });
      setUser(updated);
      setPhoto(photoSrc(updated.photo_url));
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить изменения");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="pad muted">Загрузка профиля…</div>;
  }

  if (!user) {
    return <div className="pad error">{error || "Пользователь не найден"}</div>;
  }

  const age = ageOf(user.birth_date);
  const fill = getProfileCompletion({
    phone: user.phone,
    city: cityId !== null ? cityId : user.city,
    about,
    interests: selectedInterests,
    photo_url: photo,
    looking_for: lookingFor,
    goal,
  });

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Мой профиль</h1>
          <p className="muted">Так вас видят другие пользователи</p>
        </div>
        <div style={{ display: "flex", gap: "12px" }}>
          {editing && (
            <button
              type="button"
              className="btn btn-light"
              onClick={cancelEditing}
              disabled={saving || photoBusy}
            >
              Отмена
            </button>
          )}
          <button
            type="button"
            className="btn btn-light"
            onClick={() => {
              if (editing) {
                handleSave();
              } else {
                setEditing(true);
              }
            }}
            disabled={saving || photoBusy}
          >
            <Icon name="edit" size={18} />{" "}
            {saving ? "Сохранение..." : editing ? "Сохранить" : "Редактировать"}
          </button>
        </div>
      </header>

      {error && (
        <p
          className="error-message"
          role="alert"
          style={{ marginBottom: "16px", color: "var(--accent)" }}
        >
          {error}
        </p>
      )}

      <div className="profile">
        <section className="panel flat" aria-label="Карточка профиля">
          <div className="photo">
            {photo ? (
              <img src={photo} alt="Ваше фото" className="profile-photo" />
            ) : (
              <span aria-hidden="true">{user.name[0]}</span>
            )}
            {editing && (
              <label className="btn btn-light upload">
                Изменить фото
                <input type="file" accept="image/*" className="sr-only" onChange={changePhoto} />
              </label>
            )}
          </div>
          <div className="pad">
            <h2>
              {user.name}, {age}
            </h2>
            <p className="muted small">
              {user.city ? user.city.name_ru : "Город не указан"}
              {user.zodiac ? ` · ${user.zodiac}` : ""}
            </p>
            {quote && <p className="small">«{quote}»</p>}
            <div className="progress">
              <p className="small">
                <strong>Профиль заполнен</strong> <span>{fill}%</span>
              </p>
              <div
                className="bar"
                role="progressbar"
                aria-label="Заполненность профиля"
                aria-valuenow={fill}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <span style={{ width: `${fill}%` }} />
              </div>
            </div>
          </div>
        </section>

        <section className="panel details">
          <h2 className="h-small">О себе</h2>
          {editing ? (
            <textarea
              rows={4}
              aria-label="О себе"
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              placeholder="Расскажите немного о себе..."
            />
          ) : (
            <p>{about || "Информация о себе пока не указана"}</p>
          )}

          <h2 className="h-small">Короткая цитата</h2>
          {editing ? (
            <input
              aria-label="Короткая цитата"
              value={quote}
              maxLength={200}
              onChange={(e) => setQuote(e.target.value)}
              placeholder="Ваша любимая цитата или девиз"
            />
          ) : (
            <p>{quote ? `«${quote}»` : "Цитата не указана"}</p>
          )}

          <h2 className="h-small">Кого ищу</h2>
          {editing ? (
            <select
              aria-label="Кого ищу"
              value={lookingFor}
              onChange={(event) => setLookingFor(event.target.value)}
            >
              <option value="all">Всех</option>
              <option value="women">Женщин</option>
              <option value="men">Мужчин</option>
            </select>
          ) : (
            <p>{lookingForLabels[lookingFor] ?? "Не указано"}</p>
          )}

          <h2 className="h-small">Цель знакомства</h2>
          {editing ? (
            <select
              aria-label="Цель знакомства"
              value={goal}
              onChange={(event) => setGoal(event.target.value)}
            >
              <option value="">Не выбрана</option>
              <option value="relationships">Серьёзные отношения</option>
              <option value="friends">Дружба</option>
              <option value="interests">Общение и интересы</option>
            </select>
          ) : (
            <p>{goalLabels[goal] ?? "Не указана"}</p>
          )}

          {editing && reference && (
            <div style={{ marginTop: "16px" }}>
              <h2 className="h-small">Город</h2>
              <select
                aria-label="Город"
                value={cityId ?? ""}
                onChange={(e) => setCityId(e.target.value ? Number(e.target.value) : null)}
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: "8px",
                  border: "1px solid var(--line)",
                }}
              >
                <option value="">Не выбран</option>
                {reference.cities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name_ru}
                  </option>
                ))}
              </select>
            </div>
          )}

          <h2 className="h-small" style={{ marginTop: "20px" }}>
            Интересы
          </h2>
          {editing && reference ? (
            <div
              className="interest-picker"
              style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}
            >
              {reference.interests.map((interest) => {
                const selected = selectedInterests.includes(interest.id);
                return (
                  <button
                    key={interest.id}
                    type="button"
                    className={`btn ${selected ? "btn-accent" : "btn-light"}`}
                    style={{ fontSize: "13px", padding: "6px 12px" }}
                    onClick={() => {
                      if (selected) {
                        setSelectedInterests(selectedInterests.filter((id) => id !== interest.id));
                      } else {
                        setSelectedInterests([...selectedInterests, interest.id]);
                      }
                    }}
                  >
                    {interest.name_ru} {selected ? "✓" : "+"}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="chips">
              {user.interests.length > 0 ? (
                user.interests.map((i) => (
                  <span key={i.id} className="chip">
                    {i.name_ru}
                  </span>
                ))
              ) : (
                <p className="muted small">Интересы не указаны</p>
              )}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
