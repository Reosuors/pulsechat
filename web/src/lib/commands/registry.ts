// محرك أوامر نبض — إعادة بناء لميزات سورس سوبارو داخل التطبيق نفسه
// كل أمر يعمل على حساب التطبيق وقاعدة بيانات نبض. لا تيليجرام، لا API_ID، لا رقم هاتف.

import {
  CHALLENGES,
  CONFESSIONS,
  DECOR_STYLES,
  GENERAL_QUESTIONS,
  JOKES,
  LUCK,
  PUNISHMENTS,
  QUOTES,
  RIDDLES,
  ROASTS,
  SUPERLATIVES,
  TRUTH_OR_DARE,
  VERDICTS,
} from "./data";
import type { CommandContext, CommandHandler, CommandResult } from "./types";

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

// Base64 متوافق مع المتصفح و Node (بدون Buffer)
function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

function fromBase64(code: string): string {
  const bin = atob(code.trim());
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

const ok = (text: string): CommandResult => ({ ok: true, text });
const fail = (text: string): CommandResult => ({ ok: false, text });
const noApi = fail("هذا الأمر يحتاج اتصالاً بقاعدة البيانات.");

/** يحلّل النص: «.جدولة 60 صباح الخير» → { name: "جدولة", args: "60 صباح الخير" } */
export function parseCommand(input: string): { name: string; args: string } | null {
  const text = input.trim();
  if (!text.startsWith(".")) return null;
  const body = text.slice(1).trim();
  if (!body) return null;
  const [name, ...rest] = body.split(/\s+/);
  return { name: name.toLowerCase(), args: rest.join(" ") };
}

const handlers: CommandHandler[] = [
  // ── 📜 قائمة الأوامر ────────────────────────────────────────
  {
    name: "الاوامر",
    aliases: ["مساعدة", "help"],
    category: "check",
    help: ".الاوامر — كل الأوامر بأقسامها",
    scope: "any",
    run() {
      const menu = commandMenu()
        .map((sec) => `**${sec.label}**\n${sec.items.map((i) => i.help).join("\n")}`)
        .join("\n\n");
      return ok(`📜 أوامر نبض\n\n${menu}`);
    },
  },

  // ── 🔍 الفحص والمعلومات ─────────────────────────────────────
  {
    name: "بينق",
    category: "check",
    help: ".بينق — سرعة استجابة الخدمة",
    scope: "any",
    async run(ctx) {
      if (!ctx.api) return noApi;
      const ms = await ctx.api.ping();
      return ok(`🏓 بينق: ${ms}ms`);
    },
  },
  {
    name: "وقت",
    category: "check",
    help: ".وقت — الوقت الحالي",
    scope: "any",
    run: (ctx) =>
      ok(
        `🕒 ${new Date(ctx.now).toLocaleString("ar", {
          dateStyle: "full",
          timeStyle: "short",
        })}`,
      ),
  },
  {
    name: "ايدي",
    category: "check",
    help: ".ايدي — معرّف حسابك",
    scope: "any",
    run: (ctx) => ok(`🆔 معرّفك: ${ctx.uid}`),
  },
  {
    name: "معلوماتي",
    category: "check",
    help: ".معلوماتي — معلومات حسابك",
    scope: "any",
    run: (ctx) =>
      ok(`👤 ${ctx.displayName}\n@${ctx.username}\nالمعرّف: ${ctx.uid}${ctx.groupId ? `\nالقروب: ${ctx.groupId}` : ""}`),
  },

  // ── 🎮 التسلية ──────────────────────────────────────────────
  { name: "نكتة", category: "fun", help: ".نكتة — نكتة عشوائية", scope: "any", run: () => ok(`😄 ${pick(JOKES)}`) },
  { name: "اقتباس", category: "fun", help: ".اقتباس — اقتباس تحفيزي", scope: "any", run: () => ok(`✨ ${pick(QUOTES)}`) },
  { name: "حظ", category: "fun", help: ".حظ — حظك اليوم", scope: "any", run: () => ok(`🍀 ${pick(LUCK)}`) },
  { name: "صراحة", category: "fun", help: ".صراحة — سؤال صراحة", scope: "any", run: () => ok(`💬 ${pick(CONFESSIONS)}`) },
  {
    name: "لغز",
    category: "fun",
    help: ".لغز — لغز مع الحل",
    scope: "any",
    run() {
      const r = pick(RIDDLES);
      return ok(`🧩 ${r.q}\n||الجواب: ${r.a}||`);
    },
  },
  { name: "سؤال", category: "fun", help: ".سؤال — سؤال عام", scope: "any", run: () => ok(`❓ ${pick(GENERAL_QUESTIONS)}`) },
  {
    name: "تقييم",
    category: "fun",
    help: ".تقييم — تقييم عشوائي",
    scope: "any",
    run: (ctx) => ok(`📊 ${ctx.displayName}: ${pick(ROASTS)}`),
  },
  {
    name: "نسبة",
    category: "fun",
    help: ".نسبة اسم1 اسم2 — نسبة التوافق",
    scope: "any",
    run(ctx) {
      const parts = ctx.args.split(/\s+/).filter(Boolean);
      if (parts.length < 2) return fail("الاستخدام: .نسبة أحمد سارة");
      // نتيجة ثابتة لنفس الاسمين
      const key = parts.slice(0, 2).join("|").toLowerCase();
      let h = 0;
      for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) % 1000;
      return ok(`💞 التوافق بين ${parts[0]} و${parts[1]}: ${h % 101}%`);
    },
  },
  {
    name: "عملة",
    category: "fun",
    help: ".عملة — ملك أو كتابة",
    scope: "any",
    run: () => ok(Math.random() < 0.5 ? "👑 ملك" : "🪙 كتابة"),
  },
  {
    name: "حجر",
    category: "fun",
    help: ".حجر حجر/ورقة/مقص — لعبة",
    scope: "any",
    run(ctx) {
      const mine = pick(["حجر", "ورقة", "مقص"]);
      const theirs = ctx.args.trim();
      if (!["حجر", "ورقة", "مقص"].includes(theirs)) return ok(`✊ اخترت ${mine}. جرّب: .حجر ورقة`);
      const beats: Record<string, string> = { حجر: "مقص", ورقة: "حجر", مقص: "ورقة" };
      const verdict = theirs === mine ? "تعادل 🤝" : beats[mine] === theirs ? "أنا فزت 😎" : "إنت فزت 🎉";
      return ok(`أنا: ${mine} · إنت: ${theirs}\n${verdict}`);
    },
  },

  // ── 🎉 تسلية جماعية ─────────────────────────────────────────
  { name: "احكام", aliases: ["حكم"], category: "groupfun", help: ".احكام — حكم عشوائي", scope: "any", run: () => ok(`⚖️ ${pick(VERDICTS)}`) },
  { name: "عقاب", category: "groupfun", help: ".عقاب — عقاب عشوائي", scope: "any", run: () => ok(`🔥 ${pick(PUNISHMENTS)}`) },
  { name: "تحدي", category: "groupfun", help: ".تحدي — تحدي جماعي", scope: "any", run: () => ok(`🏁 ${pick(CHALLENGES)}`) },
  {
    name: "حقيقة_او_جرأة",
    category: "groupfun",
    help: ".حقيقة_او_جرأة — حقيقة أو جرأة",
    scope: "any",
    run: () => ok(`🎲 ${pick(TRUTH_OR_DARE)}`),
  },
  {
    name: "نرد",
    category: "groupfun",
    help: ".نرد — رمي النرد",
    scope: "any",
    run: () => {
      const n = 1 + Math.floor(Math.random() * 6);
      return ok(`🎲 ${n}${n === 6 ? "\n🔥 ستة! +20 نقطة" : ""}`);
    },
  },
  {
    name: "قرعة",
    category: "groupfun",
    help: ".قرعة [خيار1 | خيار2] — اختيار عشوائي",
    scope: "any",
    run(ctx) {
      const list = ctx.args.includes("|")
        ? ctx.args.split("|").map((s) => s.trim()).filter(Boolean)
        : SUPERLATIVES;
      if (!list.length) return fail("اكتب خياراتك مفصولة بـ |");
      return ok(`🎯 ${pick(list)}`);
    },
  },
  {
    name: "نقاطي",
    category: "groupfun",
    help: ".نقاطي — نقاطك في القروب",
    scope: "group",
    async run(ctx) {
      if (!ctx.api || !ctx.groupId) return noApi;
      const p = await ctx.api.getPoints(ctx.uid, ctx.groupId);
      return ok(`⭐ نقاطك: ${p}`);
    },
  },
  {
    name: "سرقة",
    category: "groupfun",
    help: ".سرقة — اسرق نقطة من عضو (تنكشف!)",
    scope: "group",
    async run(ctx) {
      if (!ctx.api || !ctx.groupId) return noApi;
      if (!ctx.targetUid) return fail("حدّد العضو المستهدف.");
      if (Math.random() < 0.35) {
        const after = await ctx.api.addPoints(ctx.uid, ctx.groupId, -10);
        await ctx.api.log("سرقة فاشلة", `${ctx.username} حاول يسرق من ${ctx.targetUid}`);
        return ok(`🚨 انكشفت! -10 نقاط. رصيدك: ${after}`);
      }
      const after = await ctx.api.addPoints(ctx.uid, ctx.groupId, 15);
      return ok(`🕵️ نجحت السرقة: +15 نقطة. رصيدك: ${after}`);
    },
  },
  {
    name: "ضحك",
    category: "groupfun",
    help: ".ضحك — ضحكات",
    scope: "any",
    run: () => ok(pick(["🤣😂😆", "😹😹😹", "🤣🤣💀", "😂💀😂"])),
  },

  // ── ⚡ الأدوات ──────────────────────────────────────────────
  {
    name: "تشفير",
    category: "advanced",
    help: ".تشفير نص — Base64",
    scope: "any",
    run(ctx) {
      if (!ctx.args) return fail("الاستخدام: .تشفير نص");
      return ok(`🔒 ${toBase64(ctx.args)}`);
    },
  },
  {
    name: "فك_تشفير",
    category: "advanced",
    help: ".فك_تشفير كود — فك Base64",
    scope: "any",
    run(ctx) {
      try {
        return ok(`🔓 ${fromBase64(ctx.args)}`);
      } catch {
        return fail("كود غير صالح.");
      }
    },
  },
  {
    name: "كلمة_سر",
    category: "advanced",
    help: ".كلمة_سر [طول] — كلمة سر قوية",
    scope: "any",
    run(ctx) {
      const len = Math.min(Math.max(Number(ctx.args) || 16, 8), 64);
      const chars = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%&*";
      let out = "";
      for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
      return ok(`🔑 ${out}`);
    },
  },
  {
    name: "زخرفة",
    category: "advanced",
    help: ".زخرفة كلمة — زخرفة نصية",
    scope: "any",
    run(ctx) {
      if (!ctx.args) return fail("الاستخدام: .زخرفة كلمة");
      return ok(DECOR_STYLES.map((s) => `${s.name}: ${s.map(ctx.args)}`).join("\n"));
    },
  },
  {
    name: "ترجمة",
    category: "advanced",
    help: ".ترجمة en نص — يحتاج خدمة ترجمة",
    scope: "any",
    run: () => ({ ok: true, text: "🌐 الترجمة تحتاج ربط خدمة ترجمة (لم تُربط بعد).", needsService: "translate" }),
  },
  {
    name: "طقس",
    category: "advanced",
    help: ".طقس مدينة — يحتاج خدمة طقس",
    scope: "any",
    run: () => ({ ok: true, text: "🌦️ الطقس يحتاج مفتاح خدمة طقس (لم يُربط بعد).", needsService: "weather" }),
  },
  {
    name: "qr",
    category: "advanced",
    help: ".qr نص — توليد QR",
    scope: "any",
    run: () => ({ ok: true, text: "🔳 توليد QR يحتاج مكتبة صور (لم تُربط بعد).", needsService: "qr" }),
  },

  // ── 📢 النشر التلقائي ───────────────────────────────────────
  {
    name: "جدولة",
    category: "schedule",
    help: ".جدولة دقائق الرسالة — نشر تلقائي في القروب",
    scope: "group",
    async run(ctx) {
      if (!ctx.api || !ctx.groupId) return noApi;
      const m = ctx.args.match(/^(\d+)\s+([\s\S]+)$/);
      if (!m) return fail("الاستخدام: .جدولة 60 صباح الخير ☀️");
      const minutes = Number(m[1]);
      if (minutes < 5) return fail("أقل فترة مسموحة 5 دقائق.");
      const id = await ctx.api.schedulePost({
        groupId: ctx.groupId,
        minutes,
        message: m[2],
        ownerId: ctx.uid,
      });
      return ok(`📢 تم جدولة النشر كل ${minutes} دقيقة.\nالمعرّف: ${id}`);
    },
  },
  {
    name: "النشرات",
    category: "schedule",
    help: ".النشرات — عرض النشرات المجدولة",
    scope: "group",
    async run(ctx) {
      if (!ctx.api || !ctx.groupId) return noApi;
      const list = await ctx.api.listSchedules(ctx.groupId);
      if (!list.length) return ok("لا يوجد نشرات مجدولة.");
      return ok(list.map((s) => `• ${s.id} — كل ${s.minutes}د: ${s.message}`).join("\n"));
    },
  },
  {
    name: "ايقاف_النشر",
    category: "schedule",
    help: ".ايقاف_النشر معرّف — إيقاف جدولة",
    scope: "group",
    async run(ctx) {
      if (!ctx.api) return noApi;
      if (!ctx.args) return fail("الاستخدام: .ايقاف_النشر معرّف");
      await ctx.api.stopSchedule(ctx.args.trim());
      return ok("تم إيقاف الجدولة ✅");
    },
  },

  // ── 👥 الإدارة ──────────────────────────────────────────────
  {
    name: "احصائيات",
    category: "manage",
    help: ".احصائيات — إحصائيات القروب",
    scope: "group",
    async run(ctx) {
      if (!ctx.api || !ctx.groupId) return noApi;
      const s = await ctx.api.groupStats(ctx.groupId);
      if (!s) return fail("تعذّر قراءة إحصائيات القروب.");
      return ok(`📊 الأعضاء: ${s.members}\nالمشرفون: ${s.admins}\nالرسائل: ${s.messages}`);
    },
  },
  {
    name: "المشرفين",
    category: "manage",
    help: ".المشرفين — قائمة المشرفين",
    scope: "group",
    async run(ctx) {
      if (!ctx.api || !ctx.groupId) return noApi;
      const a = await ctx.api.listAdmins(ctx.groupId);
      return a.length ? ok(a.map((x) => `• ${x}`).join("\n")) : ok("لا يوجد مشرفون.");
    },
  },
  {
    name: "ترحيب",
    category: "admin",
    help: ".ترحيب تشغيل/ايقاف — الترحيب بالأعضاء",
    scope: "group",
    async run(ctx) {
      if (!ctx.api || !ctx.groupId) return noApi;
      const on = !["ايقاف", "off", "0"].includes(ctx.args.trim());
      await ctx.api.setWelcome(ctx.groupId, on);
      return ok(on ? "💛 تم تشغيل الترحيب." : "تم إيقاف الترحيب.");
    },
  },
  {
    name: "طرد",
    category: "admin",
    help: ".طرد — طرد عضو",
    scope: "group",
    async run(ctx) {
      if (!ctx.api || !ctx.groupId) return noApi;
      if (!ctx.targetUid) return fail("حدّد العضو المطلوب طرده.");
      await ctx.api.removeMember(ctx.groupId, ctx.targetUid);
      return ok("تم الطرد ✅");
    },
  },
  {
    name: "قفل",
    category: "manage",
    help: ".قفل — قفل القروب",
    scope: "group",
    async run(ctx) {
      if (!ctx.api || !ctx.groupId) return noApi;
      await ctx.api.setLocked(ctx.groupId, true);
      return ok("🔒 تم قفل القروب.");
    },
  },
  {
    name: "فتح",
    category: "manage",
    help: ".فتح — فتح القروب",
    scope: "group",
    async run(ctx) {
      if (!ctx.api || !ctx.groupId) return noApi;
      await ctx.api.setLocked(ctx.groupId, false);
      return ok("🔓 تم فتح القروب.");
    },
  },
];

/** فهرس سريع بالاسم والمترادفات */
const index = new Map<string, CommandHandler>();
for (const h of handlers) {
  index.set(h.name, h);
  for (const a of h.aliases ?? []) index.set(a, h);
}

export const ALL_COMMANDS = handlers;

export function findCommand(name: string): CommandHandler | undefined {
  return index.get(name.toLowerCase());
}

export async function runCommand(
  input: string,
  base: Omit<CommandContext, "raw" | "args">,
): Promise<CommandResult> {
  const parsed = parseCommand(input);
  if (!parsed) return fail("ليست أمراً.");
  const handler = findCommand(parsed.name);
  if (!handler) return fail(`أمر غير معروف: .${parsed.name}\nاكتب .الاوامر لعرض القائمة.`);
  if (handler.scope === "group" && !base.groupId)
    return fail(`الأمر .${handler.name} يعمل داخل القروب فقط.`);
  return handler.run({ ...base, raw: input.trim(), args: parsed.args });
}

/** قائمة الأوامر مجمّعة بأقسام — بديل أزرار .الاوامر */
export function commandMenu(): { key: string; label: string; items: { name: string; help: string }[] }[] {
  const labels: Record<string, string> = {
    check: "🔍 الفحص والمعلومات",
    fun: "🎮 التسلية",
    groupfun: "🎉 تسلية جماعية",
    advanced: "⚡ الأدوات",
    schedule: "📢 النشر التلقائي",
    admin: "👥 الإدارة",
    manage: "🛡️ إدارة متقدمة",
  };
  const out: Record<string, { name: string; help: string }[]> = {};
  for (const h of handlers) {
    (out[h.category] ??= []).push({ name: h.name, help: h.help });
  }
  return Object.entries(out).map(([key, items]) => ({ key, label: labels[key] ?? key, items }));
}
