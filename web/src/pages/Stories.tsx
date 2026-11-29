import { useEffect, useRef, useState } from "react";
import { collection, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { getDownloadURL, ref as storageRef, uploadBytes } from "firebase/storage";
import { db, storage } from "../lib/firebase";
import { publishStory } from "../lib/chat";
import { useAuth } from "../auth/AuthContext";

type Story = {
  id: string;
  authorId: string;
  type: string;
  mediaUrl?: string;
  text?: string;
  audience?: string;
  viewCount?: number;
  expiresAt?: { toMillis: () => number };
};

export default function Stories() {
  const { user } = useAuth();
  const [stories, setStories] = useState<Story[]>([]);
  const [text, setText] = useState("");
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [err, setErr] = useState("");
  const [okMsg, setOkMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!db) return;
    const q = query(collection(db, "stories"), orderBy("expiresAt", "desc"), limit(40));
    return onSnapshot(
      q,
      (snap) => {
        const now = Date.now();
        setStories(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Story, "id">) }))
            .filter((s) => (s.expiresAt?.toMillis?.() ?? 0) > now),
        );
      },
      (e) => setErr(e.message),
    );
  }, []);

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setErr("");
    setOkMsg("");
    if (!text.trim() && !mediaFile) return setErr("اكتب نص أو اختر صورة/فيديو");
    setBusy(true);
    try {
      let mediaUrl = "";
      let type: "text" | "image" | "video" = "text";
      if (mediaFile) {
        if (!storage) throw new Error("Storage غير مهيّأ");
        const r = storageRef(storage, `stories/${user.uid}/${Date.now()}_${mediaFile.name}`);
        await uploadBytes(r, mediaFile);
        mediaUrl = await getDownloadURL(r);
        type = mediaFile.type.startsWith("video/") ? "video" : "image";
      }
      await publishStory({ authorId: user.uid, type, text: text.trim(), mediaUrl });
      setText("");
      setMediaFile(null);
      if (fileRef.current) fileRef.current.value = "";
      setOkMsg("نُشرت الستوري — بتنتهي بعد 24 ساعة ⏳");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <h1 className="page-title">الستوري</h1>

      <form className="panel" onSubmit={publish} style={{ display: "grid", gap: 10 }}>
        <strong>ستوري جديدة</strong>
        <input placeholder="نص الستوري…" value={text} onChange={(e) => setText(e.target.value)} />
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button type="button" className="ghost" onClick={() => fileRef.current?.click()}>📷 صورة/فيديو</button>
          <span className="muted" style={{ fontSize: 13 }}>{mediaFile ? mediaFile.name : "ولا ملف مختار"}</span>
          <input
            ref={fileRef}
            type="file"
            hidden
            accept="image/*,video/*"
            onChange={(e) => setMediaFile(e.target.files?.[0] ?? null)}
          />
        </div>
        {err && <div className="error">{err}</div>}
        {okMsg && <div className="muted">{okMsg}</div>}
        <button type="submit" disabled={busy}>{busy ? "جارٍ النشر…" : "نشر"}</button>
      </form>

      {stories.length === 0 ? (
        <div className="panel muted">لا يوجد ستوري نشط الآن.</div>
      ) : (
        <div className="grid-2">
          {stories.map((s) => (
            <div key={s.id} className="panel">
              <div className="muted" style={{ fontSize: 12 }}>
                {s.authorId === user?.uid ? "ستوريك" : s.authorId.slice(0, 8) + "…"} · {s.type}
                {s.authorId === user?.uid && ` · 👁 ${s.viewCount ?? 0}`}
              </div>
              {s.mediaUrl ? (
                s.type === "video" ? (
                  <video src={s.mediaUrl} controls style={{ width: "100%", borderRadius: 12, marginTop: 8 }} />
                ) : (
                  <img src={s.mediaUrl} alt="" style={{ width: "100%", borderRadius: 12, marginTop: 8 }} />
                )
              ) : (
                <p style={{ marginTop: 8 }}>{s.text || "—"}</p>
              )}
              {s.mediaUrl && s.text && <p style={{ marginTop: 8 }}>{s.text}</p>}
              <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>
                ينتهي: {s.expiresAt ? new Date(s.expiresAt.toMillis()).toLocaleString("ar", { dateStyle: "short", timeStyle: "short" }) : "—"}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
