import { useEffect, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../auth/AuthContext";

const TEMPLATES = [
  { id: "welcome", name: "بوت الترحيب", desc: "يرحّب بالأعضاء الجدد تلقائياً" },
  { id: "protection", name: "بوت الحماية", desc: "يمنع الروابط والملفات المشبوهة" },
  { id: "antispam", name: "مكافحة السبام", desc: "حد رسائل + منع التكرار" },
  { id: "games", name: "الألعاب والتسلية", desc: "نكت، حظ، ألغاز، عملة" },
  { id: "contact", name: "بوت التواصل", desc: "ردود تلقائية على الرسائل" },
  { id: "groupadmin", name: "إدارة القروبات", desc: "كتم، طرد، تثبيت" },
];

type Bot = { id: string; name: string; template: string; enabled: boolean };

export default function Bots() {
  const { user } = useAuth();
  const [bots, setBots] = useState<Bot[]>([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!db || !user) return;
    return onSnapshot(
      query(collection(db, "bots"), where("ownerId", "==", user.uid)),
      (snap) => setBots(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Bot, "id">) }))),
      (e) => setErr(e.message),
    );
  }, [user]);

  async function create(template: (typeof TEMPLATES)[number]) {
    if (!db || !user) return;
    setBusy(true);
    setErr("");
    try {
      await addDoc(collection(db, "bots"), {
        ownerId: user.uid,
        name: template.name,
        template: template.id,
        enabled: false,
        public: false,
        commands: [],
        createdAt: serverTimestamp(),
      });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function toggle(bot: Bot) {
    if (!db) return;
    try {
      await updateDoc(doc(db, "bots", bot.id), { enabled: !bot.enabled });
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  async function remove(bot: Bot) {
    if (!db) return;
    try {
      await deleteDoc(doc(db, "bots", bot.id));
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <h1 className="page-title">استوديو البوتات</h1>
      {err && <div className="panel error">{err}</div>}

      <div className="grid-2">
        {TEMPLATES.map((t) => (
          <div key={t.id} className="panel">
            <strong>{t.name}</strong>
            <div className="muted" style={{ margin: "6px 0 12px" }}>{t.desc}</div>
            <button disabled={busy} onClick={() => create(t)}>إضافة</button>
          </div>
        ))}
      </div>

      <div className="panel">
        <strong>بوتاتي</strong>
        {bots.length === 0 ? (
          <p className="muted">لا يوجد بوتات بعد — أضف واحد من القوالب فوق.</p>
        ) : (
          <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
            {bots.map((b) => (
              <div key={b.id} style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "space-between" }}>
                <span>{b.name} <span className="muted">· {b.enabled ? "يعمل" : "متوقف"}</span></span>
                <span style={{ display: "flex", gap: 8 }}>
                  <button className="ghost" onClick={() => toggle(b)}>{b.enabled ? "إيقاف" : "تشغيل"}</button>
                  <button className="ghost" onClick={() => remove(b)}>حذف</button>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="panel muted" style={{ lineHeight: 1.9 }}>
        محرر الأكواد وتنفيذ بوتات المستخدمين في بيئة معزولة (Sandbox بحدود موارد وبدون شبكة خارجية) — المرحلة القادمة.
        لا يوجد أي تنفيذ لكود مستخدم على خادم التطبيق الرئيسي.
      </div>
    </div>
  );
}
