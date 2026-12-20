import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Logo } from "./Logo";
import { Icon } from "./Icon";
import { Avatar } from "./Avatar";
import { A11yToggle } from "./A11yToggle";
import { ThemeToggle } from "./ThemeToggle";
import { TextScaleToggle } from "./TextScaleToggle";
import type { IconName } from "./Icon";
import { api } from "../api";
import type { Me } from "../api";

const links: Array<[string, string, IconName]> = [
  ["/app", "Знакомства", "compass"],
  ["/app/likes", "Симпатии", "heart"],
  ["/app/campfire", "У костра", "fire"],
  ["/app/messages", "Сообщения", "chat"],
  ["/app/profile", "Мой профиль", "user"],
  ["/app/settings", "Настройки", "gear"],
];

export function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState<Me | null>(null);
  const flush = location.pathname.endsWith("/messages");

  useEffect(() => {
    let active = true;
    api<Me>("/me")
      .then((data) => {
        if (active) setUser(data);
      })
      .catch(() => {
        if (active) navigate("/login", { replace: true });
      });
    return () => {
      active = false;
    };
  }, [navigate]);

  const fill = user
    ? Math.min(
        100,
        40 +
          [user.phone, user.city, user.about, user.interests.length, user.photo_url].filter(Boolean)
            .length *
            12,
      )
    : 0;

  return (
    <div className="shell">
      <nav className="sidebar" aria-label="Основное меню">
        <Logo />
        <div className="a11y-toggle-wrap">
          <A11yToggle />
          <TextScaleToggle />
          <ThemeToggle />
        </div>
        <ul>
          {links.map(([to, label, icon]) => (
            <li key={to} className={to.endsWith("settings") ? "settings" : ""}>
              <NavLink to={to} end={to === "/app"} className="nav-link">
                <Icon name={icon} />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="me-card">
          <Avatar
            person={{
              name: user?.name ?? "…",
              color: "#cfe3dc",
              photo: user?.photo_url ?? undefined,
            }}
            size={40}
          />
          <div>
            <strong>{user?.name ?? "Загрузка…"}</strong>
            <p className="muted small">Профиль заполнен на {fill}%</p>
          </div>
        </div>
      </nav>
      <main className={flush ? "content flush" : "content"}>
        <Outlet />
      </main>
    </div>
  );
}
