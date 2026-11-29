// أنواع محرك الأوامر — بديل سوبارو داخل التطبيق

export type CommandResult = {
  ok: boolean;
  text: string;
  /** يحتاج خدمة خارجية (ترجمة، طقس، يوتيوب…) */
  needsService?: "translate" | "weather" | "youtube" | "qr" | "shortlink";
};

export type CommandScope = "any" | "group";

export type CommandContext = {
  uid: string;
  username: string;
  displayName: string;
  /** نص الأمر بدون النقطة، ومنه يُستخرج الوسيط */
  raw: string;
  args: string;
  /** معرّف القروب إذا كان الأمر داخل قروب */
  groupId?: string;
  /** الشخص المستهدف (بديل «الرد على رسالة») */
  targetUid?: string;
  targetName?: string;
  now: number;
  api?: CommandApi;
};

/** الجسر بين المحرك وقاعدة البيانات — قابل للحقن للاختبار */
export type CommandApi = {
  ping(): Promise<number>;
  addPoints(uid: string, groupId: string, delta: number): Promise<number>;
  getPoints(uid: string, groupId: string): Promise<number>;
  schedulePost(input: {
    groupId: string;
    minutes: number;
    message: string;
    ownerId: string;
  }): Promise<string>;
  listSchedules(groupId: string): Promise<{ id: string; minutes: number; message: string; enabled: boolean }[]>;
  stopSchedule(id: string): Promise<void>;
  stopAllSchedules(groupId: string): Promise<number>;
  groupStats(groupId: string): Promise<{ members: number; admins: number; messages: number } | null>;
  listAdmins(groupId: string): Promise<string[]>;
  setWelcome(groupId: string, enabled: boolean): Promise<void>;
  removeMember(groupId: string, uid: string): Promise<void>;
  setLocked(groupId: string, locked: boolean): Promise<void>;
  log(title: string, details: string): Promise<void>;
};

export type CommandHandler = {
  name: string;
  aliases?: string[];
  category: string;
  help: string;
  scope: CommandScope;
  run: (ctx: CommandContext) => Promise<CommandResult> | CommandResult;
};

export type Category = { key: string; label: string; commands: string[] };
