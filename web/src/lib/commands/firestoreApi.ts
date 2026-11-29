// تنفيذ CommandApi على Firestore الحقيقي
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { auth, db } from "../firebase";
import type { CommandApi } from "./types";

function requireDb() {
  if (!db) throw new Error("Firestore غير مهيّأ");
  return db;
}

export const firestoreApi: CommandApi = {
  async ping() {
    const t0 = performance.now();
    await getDoc(doc(requireDb(), "system", "health")).catch(() => null);
    return Math.round(performance.now() - t0);
  },

  async getPoints(uid, groupId) {
    const snap = await getDoc(doc(requireDb(), "chats", groupId, "points", uid));
    return snap.exists() ? Number(snap.data().score ?? 0) : 0;
  },

  async addPoints(uid, groupId, delta) {
    const ref = doc(requireDb(), "chats", groupId, "points", uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, { uid, score: Math.max(0, delta), updatedAt: serverTimestamp() });
    } else {
      await updateDoc(ref, { score: increment(delta), updatedAt: serverTimestamp() });
    }
    const after = await getDoc(ref);
    return Number(after.data()?.score ?? 0);
  },

  async schedulePost({ groupId, minutes, message, ownerId }) {
    const ref = await addDoc(collection(requireDb(), "chats", groupId, "schedules"), {
      minutes,
      message,
      ownerId,
      enabled: true,
      lastRunAt: null,
      nextRunAt: new Date(Date.now() + minutes * 60_000),
      createdAt: serverTimestamp(),
    });
    return ref.id;
  },

  async listSchedules(groupId) {
    const snap = await getDocs(
      query(collection(requireDb(), "chats", groupId, "schedules"), where("enabled", "==", true), limit(50)),
    );
    return snap.docs.map((d) => {
      const v = d.data();
      return { id: d.id, minutes: Number(v.minutes), message: String(v.message ?? ""), enabled: Boolean(v.enabled) };
    });
  },

  async stopSchedule(id) {
    // نبحث في مجموعات القروبات عن الجدولة — يتم عبر مسار مباشر إذا عُرف القروب
    const d = requireDb();
    const snap = await getDocs(query(collection(d, "chats"), limit(200)));
    for (const c of snap.docs) {
      const s = await getDoc(doc(d, "chats", c.id, "schedules", id));
      if (s.exists()) {
        await updateDoc(doc(d, "chats", c.id, "schedules", id), { enabled: false });
        return;
      }
    }
    throw new Error("لم يتم العثور على الجدولة");
  },

  async stopAllSchedules(groupId) {
    const snap = await getDocs(collection(requireDb(), "chats", groupId, "schedules"));
    let n = 0;
    for (const d of snap.docs) {
      if (d.data().enabled) {
        await updateDoc(d.ref, { enabled: false });
        n++;
      }
    }
    return n;
  },

  async groupStats(groupId) {
    const d = requireDb();
    const chat = await getDoc(doc(d, "chats", groupId));
    if (!chat.exists()) return null;
    const members = (chat.data().memberIds as string[] | undefined)?.length ?? 0;
    const admins = (chat.data().adminIds as string[] | undefined)?.length ?? 0;
    const msgs = await getDocs(query(collection(d, "chats", groupId, "messages"), limit(500)));
    return { members, admins, messages: msgs.size };
  },

  async listAdmins(groupId) {
    const snap = await getDoc(doc(requireDb(), "chats", groupId));
    return (snap.data()?.adminIds as string[] | undefined) ?? [];
  },

  async setWelcome(groupId, enabled) {
    await updateDoc(doc(requireDb(), "chats", groupId), { welcomeEnabled: enabled });
  },

  async removeMember(groupId, uid) {
    const d = requireDb();
    const ref = doc(d, "chats", groupId);
    const snap = await getDoc(ref);
    const members = ((snap.data()?.memberIds as string[] | undefined) ?? []).filter((m) => m !== uid);
    await updateDoc(ref, { memberIds: members });
    await deleteDoc(doc(d, "chats", groupId, "members", uid)).catch(() => null);
  },

  async setLocked(groupId, locked) {
    await updateDoc(doc(requireDb(), "chats", groupId), { locked });
  },

  async log(title, details) {
    await addDoc(collection(requireDb(), "engineLogs"), {
      ownerId: auth?.currentUser?.uid ?? "",
      title,
      details,
      createdAt: serverTimestamp(),
    });
  },
};
