import { useState } from "react";
import { commandMenu, runCommand } from "../lib/commands/registry";
import { firestoreApi } from "../lib/commands/firestoreApi";
import { useAuth } from "../auth/AuthContext";

type Line = { role: "user" | "bot"; text: string };

export default function Commands() {
  const { user, profile } = useAuth();
  const [input, setInput] = useState(".الاوامر");
  const [lines, setLines] = useState<Line[]>([]);
  const [busy, setBusy] = useState(false);
  const menus = commandMenu();

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !input.trim()) return;
    const cmd = input.trim();
    setLines((l) => [...l, { role: "user", text: cmd }]);
    setInput("");
    setBusy(true);
    try {
      const res = await runCommand(cmd, {
        uid: user.uid,
        username: profile?.username ?? "user",
        displayName: profile?.displayName ?? "مستخدم",
        now: Date.now(),
        api: firestoreApi,
      });
      setLines((l) => [...l, { role: "bot", text: res.text }]);
    } catch (err) {
      setLines((l) => [...l, { role: "bot", text: `⚠️ ${(err as Error).message}` }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <h1 className="page-title">الأوامر</h1>
      <p className="muted" style={{ margin: 0 }}>
        نفس أوامر سوبارو، بس تشتغل على حسابك في نبض — بدون تيليجرام.
      </p>

      <div className="panel" style={{ display: "grid", gap: 10, maxHeight: 340, overflowY: "auto" }}>
        {lines.length === 0 && <span className="muted">جرّب تكتب أمر تحت، مثل .نكتة أو .الاوامر</span>}
        {lines.map((l, i) => (
          <div
            key={i}
            style={{
              whiteSpace: "pre-wrap",
              lineHeight: 1.8,
              padding: "10px 12px",
              borderRadius: 12,
              background: l.role === "user" ? "rgba(139,108,245,0.16)" : "var(--bg-elevated)",
              fontSize: 14,
            }}
          >
            {l.role === "user" ? `🙋 ${l.text}` : l.text}
          </div>
        ))}
      </div>

      <form onSubmit={send} style={{ display: "flex", gap: 8 }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder=".الاوامر" />
        <button type="submit" disabled={busy}>{busy ? "…" : "تنفيذ"}</button>
      </form>

      <div className="grid-2">
        {menus.map((sec) => (
          <div key={sec.key} className="panel">
            <strong>{sec.label}</strong>
            <ul style={{ margin: "10px 0 0", paddingInlineStart: 18, lineHeight: 1.9, fontSize: 13 }}>
              {sec.items.map((i) => (
                <li key={i.name} className="muted">{i.help}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
