import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

const NAV = [
  { to: "/", label: "الرئيسية", icon: "◎" },
  { to: "/chats", label: "المحادثات", icon: "✉" },
  { to: "/stories", label: "الستوري", icon: "◍" },
  { to: "/groups", label: "القروبات", icon: "◫" },
  { to: "/bots", label: "البوتات", icon: "⌬" },
  { to: "/commands", label: "الأوامر", icon: "⚡" },
  { to: "/engine", label: "المحرّك", icon: "✦" },
  { to: "/profile", label: "ملفي", icon: "☺" },
  { to: "/settings", label: "الإعدادات", icon: "⚙" },
];

export default function Layout() {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="app-shell">
      <nav className="sidebar">
        <div className="brand" style={{ padding: "6px 12px 14px" }}>
          نَبض<span>.</span>
        </div>
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
          >
            <span aria-hidden>{item.icon}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}
        <div style={{ flex: 1 }} />
        <button
          className="ghost"
          style={{ marginTop: 10 }}
          onClick={async () => {
            await signOut();
            navigate("/login");
          }}
        >
          خروج {profile ? `(${profile.username})` : ""}
        </button>
      </nav>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
