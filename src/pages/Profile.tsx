import { useState } from "react";
import type { ChangeEvent } from "react";
import Icon from "../components/Icon";
import { me } from "../data";

export default function Profile() {
  const [about, setAbout] = useState(me.about);
  const [quote, setQuote] = useState(me.quote);
  const [editing, setEditing] = useState(false);
  const [photo, setPhoto] = useState("");

  function changePhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) setPhoto(URL.createObjectURL(file)); // preview only, nothing is uploaded
  }

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Мой профиль</h1>
          <p className="muted">Так вас видят другие пользователи</p>
        </div>
        <button type="button" className="btn btn-light" onClick={() => setEditing(!editing)}>
          <Icon name="edit" size={18} /> {editing ? "Готово" : "Редактировать"}
        </button>
      </header>

      <div className="profile">
        <section className="panel flat" aria-label="Карточка профиля">
          <div className="photo">
            {photo ? <img src={photo} alt="Ваше фото" /> : <span aria-hidden="true">{me.name[0]}</span>}
            <label className="btn btn-light upload">
              Изменить фото
              <input type="file" accept="image/*" className="sr-only" onChange={changePhoto} />
            </label>
          </div>
          <div className="pad">
            <p className="small accent-text">Фото подтверждено</p>
            <h2>
              {me.name}, {me.age}
            </h2>
            <p className="muted small">
              {me.city} · {me.job} · {me.zodiac}
            </p>
            {me.quote && <p className="small">«{me.quote}»</p>}
            <div className="progress">
              <p className="small">
                <strong>Профиль заполнен</strong> <span>{me.fill}%</span>
              </p>
              <div
                className="bar"
                role="progressbar"
                aria-label="Заполненность профиля"
                aria-valuenow={me.fill}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <span style={{ width: `${me.fill}%` }} />
              </div>
            </div>
          </div>
        </section>

        <section className="panel details">
          <h2 className="h-small">О себе</h2>
          {editing ? (
            <textarea rows={4} aria-label="О себе" value={about} onChange={(e) => setAbout(e.target.value)} />
          ) : (
            <p>{about}</p>
          )}
          <h2 className="h-small">Короткая цитата</h2>
          {editing ? (
            <input
              aria-label="Короткая цитата"
              value={quote}
              maxLength={200}
              onChange={(e) => setQuote(e.target.value)}
            />
          ) : (
            <p>{quote ? `«${quote}»` : "Цитата не указана"}</p>
          )}
          <h2 className="h-small">Ищу</h2>
          <div className="chips">
            <span className="chip">{me.goal}</span>
          </div>
          <h2 className="h-small">Интересы</h2>
          <div className="chips">
            {me.interests.map((i) => (
              <span key={i} className="chip">
                {i}
              </span>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
