import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

export default function Signup() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError("كلمة المرور لازم 8 أحرف على الأقل");
    setBusy(true);
    try {
      await signUp(email.trim(), password, username.trim(), displayName.trim() || username.trim());
      navigate("/");
    } catch (err) {
      const msg = (err as Error).message.replace("Firebase: ", "");
      setError(msg.includes("email-already-in-use") ? "هذا البريد مستخدم مسبقاً" : msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-shell">
      <form className="auth-card" onSubmit={submit}>
        <div>
          <div className="brand">
            نَبض<span>.</span>
          </div>
          <p className="muted" style={{ margin: "6px 0 0" }}>
            حساب جديد، نبض جديد
          </p>
        </div>

        <input placeholder="اسم المستخدم (بالإنجليزي، مثال: ahmed_97)" value={username} onChange={(e) => setUsername(e.target.value)} required />
        <input placeholder="الاسم الظاهر" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        <input type="email" placeholder="البريد الإلكتروني" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input type="password" placeholder="كلمة المرور (8+ أحرف)" value={password} onChange={(e) => setPassword(e.target.value)} required />

        {error && <div className="error">{error}</div>}

        <button type="submit" disabled={busy}>
          {busy ? "جارٍ الإنشاء…" : "إنشاء الحساب"}
        </button>

        <p className="muted" style={{ textAlign: "center", margin: 0 }}>
          عندك حساب؟ <Link to="/login" style={{ color: "var(--gold)" }}>دخول</Link>
        </p>
      </form>
    </div>
  );
}
