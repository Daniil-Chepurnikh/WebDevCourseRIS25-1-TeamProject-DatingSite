import type { ReactNode } from "react";
import type { Person } from "../data";

// Horizontal person card used on the "Симпатии" page and in the "Лента" view.
interface TileProps {
  person: Person;
  children?: ReactNode;
}

export function Tile({ person, children }: TileProps) {
  return (
    <article className="tile">
      {person.photo ? (
        <img className="tile-photo" src={person.photo} alt="" />
      ) : (
        <div
          className="tile-photo placeholder"
          style={{ background: person.color }}
          aria-hidden="true"
        >
          {person.name[0] ?? ""}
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
