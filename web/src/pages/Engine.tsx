import { useState } from "react";
import { ALL_COMMANDS, commandMenu, runCommand } from "../lib/commands/registry";
import { firestoreApi } from "../lib/commands/firestoreApi";
import { useAuth } from "../auth/AuthContext";

type Line = { role: "user" | "bot"; text: string };

// صفحة محرّك سوبارو داخل التطبيق: حالة المحرك + تجربة سريعة للأوامر.
export default function Engine() {
  const { user, profile } = useAuth();
  const [input, setInput] = useState(".نرد");
  const [lines, setLines] = useState<Line[]>([]);
  const [busy, setBusy] = useState(false);
  const menus = commandMenu();
  const engineUrl = import.meta.env.VITE_ENGINE_URL as string | undefined;
  const external = Boolean(engineUrl && !engineUrl.includes("localhost"));
  const totalCommands = ALL_COMMANDS.length;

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
      <h1 className="page-title">محرّك سوبارو ⚙️</h1>
      <p className="muted" style={{ margin: 0 }}>
        محرك الأوامر يعمل داخل التطبيق على حسابك في نبض — بدون تيليجرام.
      </p>

      <div className="grid-2">
        <div className="panel">
          <strong>الحالة</strong>
          <p className="muted" style={{ margin: "8px 0 0", lineHeight: 1.9, fontSize: 14 }}>
            {external ? `متصل بخدمة خارجية: ${engineUrl}` : "✅ المحرك المحلي شغال"}
            <br />
            الأوامر المتاحة: {totalCommands} أمر في {menus.length} أقسام
          </p>
        </div>
        <div className="panel">
          <strong>جرّب أمراً</strong>
          <p className="muted" style={{ margin: "8px 0 0", lineHeight: 1.9, fontSize: 14 }}>
            اكتب أمراً تحت مثل ‎.نرد‎ أو ‎.حظ‎ وشاهد النتيجة فوراً.
            القائمة الكاملة في صفحة الأوامر.
          </p>
        </div>
      </div>

      <div className="panel" style={{ display: "grid", gap: 10, maxHeight: 300, overflowY: "auto" }}>
        {lines.length === 0 && <span className="muted">لا نتائج بعد — جرّب أمراً تحت.</span>}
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
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder=".نرد" />
        <button type="submit" disabled={busy}>{busy ? "…" : "تنفيذ"}</button>
      </form>
    </div>
  );
}
