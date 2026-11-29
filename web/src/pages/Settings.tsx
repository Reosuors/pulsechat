import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import RulesSnippet from "../components/RulesSnippet";

type Theme = "dark" | "light";

export default function Settings() {
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem("pulse-theme") as Theme) ?? "dark");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("pulse-theme", theme);
  }, [theme]);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <h1 className="page-title">الإعدادات</h1>

      <div className="panel">
        <strong>المظهر</strong>
        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <button className={theme === "dark" ? "" : "ghost"} onClick={() => setTheme("dark")}>داكن</button>
          <button className={theme === "light" ? "" : "ghost"} onClick={() => setTheme("light")}>فاتح</button>
        </div>
      </div>

      <div className="panel">
        <strong>الحساب</strong>
        <div className="muted" style={{ marginTop: 10, lineHeight: 2 }}>
          <div>@ {profile?.username ?? "—"}</div>
          <div>{user?.email ?? user?.phoneNumber ?? "—"}</div>
          <div>معرّف Firebase: {user?.uid.slice(0, 8)}…</div>
        </div>
      </div>

      <div className="panel">
        <strong>قواعد قاعدة البيانات</strong>
        <p className="muted" style={{ lineHeight: 1.9 }}>
          انسخ القواعد من هنا والصقها في Firebase Console ليشتغل التطبيق — بدونها لا قراءة ولا كتابة.
        </p>
        <RulesSnippet />
      </div>

      <div className="panel">
        <strong>الخصوصية</strong>
        <p className="muted" style={{ lineHeight: 1.9 }}>
          من يرى ستوريك، آخر ظهور، والحظر — موجودة كقواعد بيانات وقواعد أمان، وواجهتها في المرحلة القادمة.
        </p>
      </div>

      <button
        className="ghost"
        onClick={async () => {
          await signOut();
          navigate("/login");
        }}
      >
        تسجيل الخروج
      </button>
    </div>
  );
}
