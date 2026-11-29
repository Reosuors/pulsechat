import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { getDownloadURL, ref as storageRef, uploadBytes } from "firebase/storage";
import { storage } from "../lib/firebase";
import { sendMessage, subscribeChat, subscribeMessages, type ChatDoc, type Message } from "../lib/chat";
import { useAuth } from "../auth/AuthContext";

export default function ChatRoom() {
  const { chatId = "" } = useParams();
  const { user } = useAuth();
  const [chat, setChat] = useState<ChatDoc | null>(null);
  const [msgs, setMsgs] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!chatId) return;
    const unsubPromise = subscribeChat(chatId, setChat);
    const unsubMsgs = subscribeMessages(chatId, setMsgs);
    return () => {
      unsubMsgs();
      unsubPromise.then((u) => u()).catch(() => null);
    };
  }, [chatId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs.length]);

  const peerId = chat?.memberIds.find((m) => m !== user?.uid);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !text.trim()) return;
    setErr("");
    setSending(true);
    try {
      await sendMessage(chatId, { senderId: user.uid, peerId, text });
      setText("");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSending(false);
    }
  }

  async function sendFile(file: File) {
    if (!user || !storage) return;
    setErr("");
    setSending(true);
    try {
      const path = `chats/${chatId}/${user.uid}_${Date.now()}_${file.name}`;
      const r = storageRef(storage, path);
      await uploadBytes(r, file);
      const url = await getDownloadURL(r);
      const type = file.type.startsWith("image/")
        ? "image"
        : file.type.startsWith("video/")
          ? "video"
          : file.type.startsWith("audio/")
            ? "audio"
            : "file";
      await sendMessage(chatId, { senderId: user.uid, peerId, text: file.name, type, mediaUrl: url });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSending(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="panel" style={{ display: "grid", gap: 12, minHeight: "60vh" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <strong>{chat?.type === "group" ? (chat.title ?? "قروب") : "محادثة فردية"}</strong>
        <span className="muted" style={{ fontSize: 12 }}>{chat?.memberIds.length ?? 0} عضو</span>
      </div>

      <div style={{ display: "grid", gap: 8, maxHeight: "52vh", overflowY: "auto", padding: "4px 2px" }}>
        {msgs.length === 0 && <span className="muted">لا رسائل بعد — ابدأ إنت 👋</span>}
        {msgs.map((m) => {
          const mine = m.senderId === user?.uid;
          return (
            <div
              key={m.id}
              style={{
                alignSelf: mine ? "flex-start" : "flex-end",
                maxWidth: "82%",
                background: mine ? "rgba(139,108,245,0.18)" : "var(--bg-elevated)",
                border: "1px solid var(--line)",
                borderRadius: 14,
                padding: "9px 12px",
                fontSize: 14,
                lineHeight: 1.7,
                whiteSpace: "pre-wrap",
              }}
            >
              {m.type === "image" && m.mediaUrl && (
                <img src={m.mediaUrl} alt="" style={{ maxWidth: "100%", borderRadius: 10, display: "block", marginBottom: 6 }} />
              )}
              {m.type === "video" && m.mediaUrl && (
                <video src={m.mediaUrl} controls style={{ maxWidth: "100%", borderRadius: 10, display: "block", marginBottom: 6 }} />
              )}
              {m.type === "audio" && m.mediaUrl && <audio src={m.mediaUrl} controls style={{ maxWidth: "100%" }} />}
              {m.type === "file" && m.mediaUrl && (
                <a href={m.mediaUrl} target="_blank" rel="noreferrer" style={{ color: "var(--gold)" }}>📎 {m.text || "ملف"}</a>
              )}
              {m.type === "text" && m.text}
              <div className="muted" style={{ fontSize: 10, marginTop: 4, opacity: 0.7 }}>
                {m.createdAt ? new Date(m.createdAt.toMillis()).toLocaleTimeString("ar", { hour: "2-digit", minute: "2-digit" }) : "…"}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {err && <div className="error">{err}</div>}

      <form onSubmit={send} style={{ display: "flex", gap: 8 }}>
        <button type="button" className="ghost" disabled={sending} onClick={() => fileRef.current?.click()} title="إرفاق ملف">📎</button>
        <input
          ref={fileRef}
          type="file"
          hidden
          accept="image/*,video/*,audio/*,application/pdf"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) sendFile(f);
          }}
        />
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="اكتب رسالة…" />
        <button type="submit" disabled={sending || !text.trim()}>إرسال</button>
      </form>
    </div>
  );
}
