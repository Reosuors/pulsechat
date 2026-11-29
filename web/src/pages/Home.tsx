import { useEffect, useState } from "react";
import { collection, getDocs, limit, orderBy, query, where } from "firebase/firestore";
import { Link } from "react-router-dom";
import { db } from "../lib/firebase";
import { useAuth } from "../auth/AuthContext";

type Mini = { chats: number | null; stories: number | null; bots: number | null };

export default function Home() {
  const { profile, user } = useAuth();
  const [stats, setStats] = useState<Mini>({ chats: null, stories: null, bots: null });

  useEffect(() => {
    if (!db || !user) return;
    (async () => {
      try {
        const [c, b] = await Promise.all([
          getDocs(query(collection(db!, "chats"), where("memberIds", "array-contains", user.uid), limit(50))),
          getDocs(query(collection(db!, "bots"), where("ownerId", "==", user.uid), limit(50))),
        ]);
        const s = await getDocs(query(collection(db!, "stories"), orderBy("expiresAt", "desc"), limit(50)));
        const now = Date.now();
        setStats({
          chats: c.size,
          bots: b.size,
          stories: s.docs.filter((d) => (d.data().expiresAt?.toMillis?.() ?? 0) > now).length,
        });
      } catch {
        setStats({ chats: null, stories: null, bots: null });
      }
    })();
  }, [user]);

  const val = (n: number | null) => (n === null ? "—" : String(n));

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <div>
        <h1 className="page-title">أهلاً {profile?.displayName ?? "بيك"} 👋</h1>
        <p className="muted" style={{ margin: 0 }}>
          هذا نبضك اليوم — كل الأرقام هون مسحوبة مباشرة من قاعدة بياناتك.
        </p>
      </div>

      <div className="grid-2">
        <div className="panel">
          <div className="muted">محادثاتك</div>
          <div style={{ fontSize: 34, fontWeight: 800 }}>{val(stats.chats)}</div>
          <Link to="/chats" style={{ color: "var(--gold)", fontSize: 14 }}>افتح المحادثات ›</Link>
        </div>
        <div className="panel">
          <div className="muted">ستوريات نشطة</div>
          <div style={{ fontSize: 34, fontWeight: 800 }}>{val(stats.stories)}</div>
          <Link to="/stories" style={{ color: "var(--gold)", fontSize: 14 }}>شوف الستوري ›</Link>
        </div>
        <div className="panel">
          <div className="muted">بوتاتك</div>
          <div style={{ fontSize: 34, fontWeight: 800 }}>{val(stats.bots)}</div>
          <Link to="/bots" style={{ color: "var(--gold)", fontSize: 14 }}>استوديو البوتات ›</Link>
        </div>
      </div>

      <div className="panel">
        <strong>حالة البناء</strong>
        <p className="muted" style={{ marginTop: 8, lineHeight: 1.9 }}>
          المصادقة، الملف الشخصي، قوائم المحادثات والستوري، وإنشاء البوتات — مربوطة فعلياً بقاعدة البيانات.
          إرسال الرسائل الحيّة، نشر الستوري، والانضمام للقروبات عبر الدعوة — المرحلة التالية.
        </p>
      </div>
    </div>
  );
}
