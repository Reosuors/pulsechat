import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { RecaptchaVerifier, signInWithPhoneNumber, type ConfirmationResult } from "firebase/auth";
import { auth } from "../lib/firebase";
import { useAuth } from "../auth/AuthContext";

export default function Login() {
  const { signIn, signInGoogle } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState<"email" | "phone">("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("+");
  const [code, setCode] = useState("");
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const recaptchaRef = useRef<HTMLDivElement>(null);

  async function submitEmail(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await signIn(email.trim(), password);
      navigate("/");
    } catch (err) {
      setError((err as Error).message.replace("Firebase: ", ""));
    } finally {
      setBusy(false);
    }
  }

  async function sendOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!auth) return setError("Firebase غير مهيّأ");
    setError("");
    setBusy(true);
    try {
      if (!recaptchaRef.current?.dataset.ready) {
        const verifier = new RecaptchaVerifier(auth, recaptchaRef.current!, { size: "invisible" });
        recaptchaRef.current!.dataset.ready = "1";
        // @ts-expect-error نحتفظ بالمرجع للتنظيف
        window.__recaptcha = verifier;
      }
      const verifier = (window as unknown as { __recaptcha: RecaptchaVerifier }).__recaptcha;
      const result = await signInWithPhoneNumber(auth, phone.trim(), verifier);
      setConfirmation(result);
    } catch (err) {
      setError((err as Error).message.replace("Firebase: ", ""));
    } finally {
      setBusy(false);
    }
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!confirmation) return;
    setError("");
    setBusy(true);
    try {
      await confirmation.confirm(code.trim());
      navigate("/");
    } catch (err) {
      setError((err as Error).message.replace("Firebase: ", ""));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-shell">
      <form className="auth-card" onSubmit={tab === "email" ? submitEmail : confirmation ? verifyOtp : sendOtp}>
        <div>
          <div className="brand">
            نَبض<span>.</span>
          </div>
          <p className="muted" style={{ margin: "6px 0 0" }}>
            سجّل دخولك وتابع نبض الناس
          </p>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className={tab === "email" ? "" : "ghost"} onClick={() => setTab("email")} style={{ flex: 1 }}>
            إيميل
          </button>
          <button type="button" className={tab === "phone" ? "" : "ghost"} onClick={() => setTab("phone")} style={{ flex: 1 }}>
            رقم هاتف
          </button>
        </div>

        {tab === "email" ? (
          <>
            <input type="email" placeholder="البريد الإلكتروني" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <input type="password" placeholder="كلمة المرور" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </>
        ) : confirmation ? (
          <input inputMode="numeric" placeholder="رمز التحقق (6 أرقام)" value={code} onChange={(e) => setCode(e.target.value)} required />
        ) : (
          <input type="tel" placeholder="+9647xxxxxxxxx" value={phone} onChange={(e) => setPhone(e.target.value)} required />
        )}

        <div ref={recaptchaRef} />

        {error && <div className="error">{error}</div>}

        <button type="submit" disabled={busy}>
          {busy ? "لحظة…" : tab === "email" ? "دخول" : confirmation ? "تأكيد الرمز" : "أرسل رمز التحقق"}
        </button>

        <div className="divider">أو</div>

        <button
          type="button"
          className="ghost"
          onClick={async () => {
            setError("");
            try {
              await signInGoogle();
              navigate("/");
            } catch (err) {
              setError((err as Error).message.replace("Firebase: ", ""));
            }
          }}
        >
          متابعة بحساب Google
        </button>

        <p className="muted" style={{ textAlign: "center", margin: 0 }}>
          ما عندك حساب؟ <Link to="/signup" style={{ color: "var(--gold)" }}>أنشئ واحد</Link>
        </p>
      </form>
    </div>
  );
}
