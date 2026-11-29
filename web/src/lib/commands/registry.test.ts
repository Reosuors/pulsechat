import { describe, expect, test } from "bun:test";
import { commandMenu, parseCommand, runCommand } from "./registry";
import type { CommandContext } from "./types";

const base: Omit<CommandContext, "raw" | "args"> = {
  uid: "uid_test_123",
  username: "ahmed",
  displayName: "أحمد",
  now: new Date("2026-11-29T01:00:00Z").getTime(),
};

describe("parseCommand", () => {
  test("يفصل الاسم عن الوسيط", () => {
    expect(parseCommand(".جدولة 60 صباح الخير")).toEqual({ name: "جدولة", args: "60 صباح الخير" });
  });
  test("يرفض النص العادي", () => {
    expect(parseCommand("مرحبا")).toBeNull();
    expect(parseCommand(".")).toBeNull();
  });
});

describe("أوامر المعلومات", () => {
  test(".ايدي", async () => {
    const r = await runCommand(".ايدي", base);
    expect(r.ok).toBe(true);
    expect(r.text).toContain("uid_test_123");
  });
  test(".وقت يعطي وقتاً", async () => {
    const r = await runCommand(".وقت", base);
    expect(r.ok).toBe(true);
    expect(r.text.length).toBeGreaterThan(5);
  });
  test(".معلوماتي", async () => {
    const r = await runCommand(".معلوماتي", base);
    expect(r.text).toContain("@ahmed");
  });
});

describe("أوامر التسلية", () => {
  test.each([".نكتة", ".اقتباس", ".حظ", ".صراحة", ".لغز", ".نرد", ".حكم", ".احكام", ".عقاب", ".تحدي", ".ضحك"])(
    "%s يعمل",
    async (cmd) => {
      const r = await runCommand(cmd, base);
      expect(r.ok).toBe(true);
      expect(r.text.length).toBeGreaterThan(2);
    },
  );
  test(".نسبة ثابتة لنفس الاسمين", async () => {
    const a = await runCommand(".نسبة أحمد سارة", base);
    const b = await runCommand(".نسبة أحمد سارة", base);
    expect(a.text).toBe(b.text);
  });
  test(".حجر ورقة", async () => {
    const r = await runCommand(".حجر ورقة", base);
    expect(r.ok).toBe(true);
  });
});

describe("الأدوات", () => {
  test("تشفير ثم فك تشفير", async () => {
    const enc = await runCommand(".تشفير hello مرحبا", base);
    const code = enc.text.replace("🔒 ", "");
    const dec = await runCommand(`.فك_تشفير ${code}`, base);
    expect(dec.text).toBe("🔓 hello مرحبا");
  });
  test(".كلمة_سر بطول مطلوب", async () => {
    const r = await runCommand(".كلمة_سر 24", base);
    const pass = r.text.replace("🔑 ", "");
    expect(pass.length).toBe(24);
  });
  test(".زخرفة تعطي أنماطاً", async () => {
    const r = await runCommand(".زخرفة نبض", base);
    expect(r.text.split("\n").length).toBeGreaterThan(2);
  });
});

describe("حدود الصلاحيات", () => {
  test("أمر قروب بدون قروب يُرفض", async () => {
    const r = await runCommand(".احصائيات", base);
    expect(r.ok).toBe(false);
    expect(r.text).toContain("داخل القروب");
  });
  test("أمر غير معروف", async () => {
    const r = await runCommand(".شي_غير_موجود", base);
    expect(r.ok).toBe(false);
    expect(r.text).toContain("غير معروف");
  });
  test("أوامر قواعد البيانات بدون api تُرفض بأدب", async () => {
    const r = await runCommand(".نقاطي", { ...base, groupId: "g1" });
    expect(r.ok).toBe(false);
    expect(r.text).toContain("قاعدة البيانات");
  });
});

describe("قائمة الأوامر", () => {
  test(".الاوامر يعرض الأقسام", async () => {
    const r = await runCommand(".الاوامر", base);
    expect(r.ok).toBe(true);
    expect(r.text).toContain("التسلية");
    expect(r.text).toContain("الإدارة");
  });
  test("commandMenu يغطي كل أمر", () => {
    const total = commandMenu().reduce((n, s) => n + s.items.length, 0);
    expect(total).toBeGreaterThan(25);
  });
});
