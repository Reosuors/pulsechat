import { useEffect, useState } from "react";
import {
  addDoc,
  collection,
  onSnapshot,
  query,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../auth/AuthContext";

type Group = { id: string; title?: string; privacy?: "public" | "private"; memberIds?: string[] };

export default function Groups() {
  const { user } = useAuth();
  const [mine, setMine] = useState<Group[]>([]);
  const [title, setTitle] = useState("");
  const [privacy, setPrivacy] = useState<"public" | "private">("public");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!db || !user) return;
    const q = query(collection(db, "chats"), where("memberIds", "array-contains", user.uid));
    return onSnapshot(q, (snap) => {
      setMine(
        snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Group, "id">) }))
          .filter((c) => (c as unknown as { type?: string }).type === "group"),
      );
    });
  }, [user]);

  async function createGroup(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setMsg("");
    if (!db || !user) return;
    if (title.trim().length < 3) return setErr("اسم القروب 3 أحرف على الأقل");
    try {
      await addDoc(collection(db, "chats"), {
        type: "group",
        title: title.trim(),
        privacy,
        memberIds: [user.uid],
        adminIds: [user.uid],
        createdBy: user.uid,
        lastMessageAt: serverTimestamp(),
        createdAt: serverTimestamp(),
      });
      setTitle("");
      setMsg("تم إنشاء القروب ✅");
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <h1 className="page-title">القروبات</h1>

      <form className="panel" onSubmit={createGroup} style={{ display: "grid", gap: 12 }}>
        <strong>قروب جديد</strong>
        <input placeholder="اسم القروب" value={title} onChange={(e) => setTitle(e.target.value)} />
        <select value={privacy} onChange={(e) => setPrivacy(e.target.value as "public" | "private")}>
          <option value="public">عام</option>
          <option value="private">خاص (بدعوة)</option>
        </select>
        {err && <div className="error">{err}</div>}
        {msg && <div className="muted">{msg}</div>}
        <button type="submit">إنشاء</button>
      </form>

      <div className="panel">
        <strong>قروباتي</strong>
        {mine.length === 0 ? (
          <p className="muted">لا يوجد قروبات بعد.</p>
        ) : (
          <ul style={{ margin: "10px 0 0", paddingInlineStart: 18, lineHeight: 2 }}>
            {mine.map((g) => (
              <li key={g.id}>
                {g.title ?? "قروب"} · {g.privacy === "private" ? "خاص" : "عام"} · {g.memberIds?.length ?? 0} عضو
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="panel muted" style={{ lineHeight: 1.9 }}>
        روابط الدعوة وصلاحيات المشرفين وكتم الأعضاء — تُنفَّذ عبر Cloud Functions في المرحلة التالية (القواعد جاهزة لهذا في firestore.rules).
      </div>
    </div>
  );
}
