import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { collection, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../auth/AuthContext";
import { ensureDm, findUserByUsername } from "../lib/chat";

type Chat = {
  id: string;
  type?: "dm" | "group";
  title?: string;
  lastMessage?: { text?: string };
  lastMessageAt?: { toMillis: () => number };
};

export default function Chats() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [chats, setChats] = useState<Chat[]>([]);
  const [handle, setHandle] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!db || !user) return;
    const q = query(
      collection(db, "chats"),
      where("memberIds", "array-contains", user.uid),
      orderBy("lastMessageAt", "desc"),
    );
    return onSnapshot(
      q,
      (snap) => setChats(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Chat, "id">) }))),
      (e) => setErr(e.message),
    );
  }, [user]);

  async function startChat(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setErr("");
    setBusy(true);
    try {
      const found = await findUserByUsername(handle);
      if (!found) throw new Error("ما لقيت هذا اليوزر نيم");
      const id = await ensureDm(user.uid, found.uid);
      setHandle("");
      navigate(`/chats/${id}`);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <h1 className="page-title">المحادثات</h1>

      <form className="panel" onSubmit={startChat} style={{ display: "flex", gap: 8 }}>
        <input placeholder="ابدأ محادثة بـ يوزر نيم، مثال: ahmed_97" value={handle} onChange={(e) => setHandle(e.target.value)} />
        <button type="submit" disabled={busy || !handle.trim()}>{busy ? "…" : "فتح"}</button>
      </form>

      {err && <div className="panel error">{err}</div>}

      {chats.length === 0 && !err && (
        <div className="panel muted">ما عندك محادثات بعد — اكتب يوزر نيم فوق وابدأ أول رسالة.</div>
      )}

      {chats.map((c) => (
        <Link key={c.id} to={`/chats/${c.id}`} className="panel" style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
          <div>
            <strong>{c.title ?? (c.type === "group" ? "قروب" : "محادثة")}</strong>
            <div className="muted">{c.lastMessage?.text ?? "لا رسائل بعد"}</div>
          </div>
          <span className="muted" style={{ fontSize: 12 }}>
            {c.lastMessageAt ? new Date(c.lastMessageAt.toMillis()).toLocaleString("ar", { dateStyle: "short", timeStyle: "short" }) : ""}
          </span>
        </Link>
      ))}
    </div>
  );
}
