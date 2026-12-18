import { NavLink, Outlet, useLocation } from "react-router-dom";
import { Logo } from "./Logo";
import { Icon } from "./Icon";
import { Avatar } from "./Avatar";
import type { IconName } from "./Icon";
import { me } from "../data";

// [path, label, icon, badge count]. Badges are static demo values.
const links: Array<[string, string, IconName, number]> = [
  ["/app", "Знакомства", "compass", 0],
  ["/app/likes", "Симпатии", "heart", 3],
  ["/app/campfire", "У костра", "fire", 0],
  ["/app/messages", "Сообщения", "chat", 2],
  ["/app/profile", "Мой профиль", "user", 0],
  ["/app/settings", "Настройки", "gear", 0],
];

export function Layout() {
  // The chat page fills the whole width, so it has no page padding.
  const flush = useLocation().pathname.endsWith("/messages");

  return (
    <div className="shell">
      <nav className="sidebar" aria-label="Основное меню">
        <Logo />
        <ul>
          {links.map(([to, label, icon, count]) => (
            <li key={to} className={to.endsWith("settings") ? "settings" : ""}>
              <NavLink to={to} end={to === "/app"} className="nav-link">
                <Icon name={icon} />
                {label}
                {count > 0 && (
                  <span className="badge" aria-label={`новых: ${count}`}>
                    {count}
                  </span>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="me-card">
          <Avatar person={{ name: me.name, color: "#cfe3dc" }} size={40} />
          <div>
            <strong>{me.name}</strong>
            <p className="muted small">Профиль заполнен на {me.fill}%</p>
          </div>
        </div>
      </nav>
      <main className={flush ? "content flush" : "content"}>
        <Outlet />
      </main>
    </div>
  );
}

