import type { CSSProperties } from "react";
import { photoSrc } from "../api";
import type { Person } from "../api";

export type AvatarPerson = Pick<Person, "name" | "color" | "photo">;

interface AvatarProps {
  person: AvatarPerson;
  size?: number;
}

export function Avatar({ person, size = 40 }: AvatarProps) {
  const style: CSSProperties = {
    width: size,
    height: size,
    background: person.color,
    fontSize: size * 0.4,
  };

  if (person.photo) {
    return (
      <img className="avatar" src={photoSrc(person.photo) ?? undefined} alt="" style={style} />
    );
  }

  return (
    <span className="avatar" style={style} aria-hidden="true">
      {person.name[0] ?? ""}
    </span>
  );
}
