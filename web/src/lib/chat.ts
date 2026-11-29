// طبقة المحادثات — رسائل حيّة على Firestore
import {
  Timestamp,
  addDoc,
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "../firebase";

export type Message = {
  id: string;
  senderId: string;
  type: "text" | "image" | "video" | "audio" | "file";
  text?: string;
  mediaUrl?: string;
  createdAt?: Timestamp;
  status?: "sent" | "delivered" | "read";
};

export type ChatDoc = {
  id: string;
  type: "dm" | "group";
  memberIds: string[];
  title?: string;
  lastMessage?: { text: string };
  lastMessageAt?: Timestamp;
};

function requireDb() {
  if (!db) throw new Error("Firestore غير مهيّأ — تحقق من .env.local");
  return db;
}

/** معرّف محادثة فردية ثابت (بدون استعلامات أو فهارس) */
export function dmId(a: string, b: string): string {
  return `dm_${[a, b].sort().join("_")}`;
}

export async function findUserByUsername(handle: string) {
  const d = requireDb();
  const h = handle.trim().toLowerCase().replace(/^@/, "");
  if (!h) return null;
  const map = await getDoc(doc(d, "usernames", h));
  if (!map.exists()) return null;
  const uid = map.data().uid as string;
  const prof = await getDoc(doc(d, "users", uid));
  if (!prof.exists()) return null;
  return { uid, ...(prof.data() as { username: string; displayName: string; photoURL: string | null; bio: string }) };
}

/** ينشئ محادثة فردية إن لم تكن موجودة ويرجع معرّفها */
export async function ensureDm(myUid: string, otherUid: string): Promise<string> {
  const d = requireDb();
  if (myUid === otherUid) throw new Error("ما بتقدر تحكي مع نفسك 🙂");
  const id = dmId(myUid, otherUid);
  const ref = doc(d, "chats", id);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, {
      type: "dm",
      memberIds: [myUid, otherUid],
      adminIds: [myUid],
      createdBy: myUid,
      lastMessageAt: serverTimestamp(),
      createdAt: serverTimestamp(),
    });
  }
  return id;
}

export async function sendMessage(
  chatId: string,
  input: { senderId: string; text: string; peerId?: string; type?: Message["type"]; mediaUrl?: string },
) {
  const d = requireDb();
  if (!input.text.trim() && !input.mediaUrl) throw new Error("الرسالة فاضية");
  await addDoc(collection(d, "chats", chatId, "messages"), {
    senderId: input.senderId,
    peerId: input.peerId ?? "",
    type: input.type ?? "text",
    text: input.text.trim(),
    mediaUrl: input.mediaUrl ?? "",
    status: "sent",
    readBy: [],
    createdAt: serverTimestamp(),
  });
  await updateDoc(doc(d, "chats", chatId), {
    lastMessage: { text: input.text.trim().slice(0, 120), at: serverTimestamp() },
    lastMessageAt: serverTimestamp(),
  });
}

export function subscribeMessages(chatId: string, cb: (msgs: Message[]) => void): Unsubscribe {
  const d = requireDb();
  const q = query(collection(d, "chats", chatId, "messages"), orderBy("createdAt", "asc"), limit(200));
  return onSnapshot(
    q,
    (snap) =>
      cb(
        snap.docs.map((x) => ({
          id: x.id,
          ...(x.data() as Omit<Message, "id">),
        })),
      ),
    (e) => console.error("subscribeMessages", e.message),
  );
}

export async function subscribeChat(chatId: string, cb: (chat: ChatDoc | null) => void): Promise<Unsubscribe> {
  const d = requireDb();
  return onSnapshot(doc(d, "chats", chatId), (snap) =>
    cb(snap.exists() ? ({ id: snap.id, ...(snap.data() as Omit<ChatDoc, "id">) } as ChatDoc) : null),
  );
}

// ── الستوري ────────────────────────────────────────────────────
export async function publishStory(input: {
  authorId: string;
  type: "text" | "image" | "video";
  text?: string;
  mediaUrl?: string;
  audience?: "public" | "followers";
}) {
  const d = requireDb();
  return addDoc(collection(d, "stories"), {
    authorId: input.authorId,
    type: input.type,
    text: input.text ?? "",
    mediaUrl: input.mediaUrl ?? "",
    audience: input.audience ?? "public",
    viewerIds: [],
    viewCount: 0,
    expiresAt: Timestamp.fromMillis(Date.now() + 86_400_000),
    createdAt: serverTimestamp(),
  });
}
