import type { ReactNode } from "react";
import { photoSrc } from "../api";
import type { Person } from "../api";

// Horizontal person card used on the "Симпатии" page and in the "Лента" view.
interface TileProps {
  person: Person;
  children?: ReactNode;
}

export function Tile({ person, children }: TileProps) {
  return (
    <article className="tile">
      {person.photo ? (
        <img className="tile-photo" src={photoSrc(person.photo) ?? undefined} alt="" />
      ) : (
        <div className="tile-photo" style={{ background: person.color }} aria-hidden="true">
          <span>{person.name[0] ?? ""}</span>
        </div>
      )}
      <div className="tile-body">
        <h3>
          {person.name}, {person.age}
        </h3>
        <p className="muted small">{person.city}</p>
        {children}
      </div>
    </article>
  );
}
