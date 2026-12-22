import { useEffect, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { NavLink, Outlet, useLocation, useNavigate, useOutletContext } from "react-router-dom";
import { Logo } from "./Logo";
import { Icon } from "./Icon";
import { Avatar } from "./Avatar";
import { AccessibilitySwitcher } from "./AccessibilitySwitcher";
import type { IconName } from "./Icon";
import { api, getProfileCompletion } from "../api";
import type { Me } from "../api";

export interface AppOutletContext {
  me: Me | null;
  setMe: Dispatch<SetStateAction<Me | null>>;
}

export function useAppOutletContext(): AppOutletContext {
  return useOutletContext<AppOutletContext>();
}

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

  const fill = user ? getProfileCompletion(user) : 0;

  return (
    <div className="shell">
      <header className="mobile-bar">
        <div className="brand-stack">
          <Logo />
          <AccessibilitySwitcher />
        </div>
      </header>
      <nav className="sidebar" aria-label="Основное меню">
        <div className="brand-stack">
          <Logo />
          <AccessibilitySwitcher />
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
              color: "var(--avatar-4)",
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
        <Outlet context={{ me: user, setMe: setUser } satisfies AppOutletContext} />
      </main>
    </div>
  );
}
