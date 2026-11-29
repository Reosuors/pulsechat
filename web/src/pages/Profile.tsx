import { useEffect, useState } from "react";
import { doc, getDoc, serverTimestamp, updateDoc } from "firebase/firestore";
import { updateProfile } from "firebase/auth";
import { db } from "../lib/firebase";
import { useAuth } from "../auth/AuthContext";

export default function Profile() {
  const { user, profile } = useAuth();
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!db || !user) return;
    (async () => {
      const snap = await getDoc(doc(db!, "users", user.uid));
      if (snap.exists()) {
        setDisplayName(snap.data().displayName ?? "");
        setBio(snap.data().bio ?? "");
      }
    })();
  }, [user]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!db || !user) return;
    setMsg("");
    setErr("");
    try {
      await updateDoc(doc(db, "users", user.uid), {
        displayName: displayName.trim(),
        bio: bio.trim(),
        updatedAt: serverTimestamp(),
      });
      await updateProfile(user, { displayName: displayName.trim() });
      setMsg("تم الحفظ ✅");
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <h1 className="page-title">ملفي الشخصي</h1>
      <div className="panel muted">
        @{profile?.username ?? "—"} · {user?.email ?? user?.phoneNumber ?? ""}
      </div>
      <form className="panel" onSubmit={save} style={{ display: "grid", gap: 12 }}>
        <input placeholder="الاسم الظاهر" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        <textarea placeholder="نبذة عنك" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} />
        {err && <div className="error">{err}</div>}
        {msg && <div className="muted">{msg}</div>}
        <button type="submit">حفظ التعديلات</button>
      </form>
      <div className="panel muted" style={{ lineHeight: 1.9 }}>
        تغيير الصورة الشخصية (رفع إلى Storage) — المرحلة التالية، القواعد جاهزة في storage.rules.
      </div>
    </div>
  );
}
