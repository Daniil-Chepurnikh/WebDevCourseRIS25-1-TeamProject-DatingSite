import { Link } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { Tile } from "../components/Tile";
import { Icon } from "../components/Icon";
import { people } from "../data";

const liked = people.filter((p) => p.liked);
const fresh = liked.filter((p) => p.isNew);

export function Likes() {
  return (
    <>
      <header className="page-head">
        <div>
          <h1>Симпатии</h1>
          <p className="muted">Люди, которым вы тоже понравились</p>
        </div>
      </header>

      <section className="panel" aria-labelledby="new-title">
        <h2 id="new-title" className="h-small">
          Новые совпадения <span className="count">{fresh.length}</span>
        </h2>
        <ul className="matches">
          {fresh.map((p) => (
            <li key={p.id}>
              <Link to={`/app/messages?with=${p.id}`} className="match">
                <Avatar person={p} size={64} />
                {p.name}
                <span className="muted small">Новое</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <h2 className="h-small spaced">Все симпатии</h2>
      <div className="grid">
        {liked.map((p) => (
          <Tile key={p.id} person={p}>
            <p className="small accent-text">
              {p.isNew ? "У вас взаимная симпатия" : "Вы понравились друг другу"}
            </p>
            <Link to={`/app/messages?with=${p.id}`} className="btn btn-light">
              <Icon name="chat" size={18} /> Написать
            </Link>
          </Tile>
        ))}
      </div>
    </>
  );
}
