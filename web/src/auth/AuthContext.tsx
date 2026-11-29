import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  updateProfile,
  type ConfirmationResult,
  type User,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db, firebaseReady } from "../lib/firebase";

export type Profile = {
  uid: string;
  username: string;
  displayName: string;
  photoURL: string | null;
  bio: string;
};

type AuthState = {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  ready: boolean;
  signUp: (email: string, password: string, username: string, displayName: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signInGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<AuthState | null>(null);

const USERNAME_RE = /^[a-z0-9_]{3,24}$/;

async function createProfileDoc(
  uid: string,
  username: string,
  displayName: string,
  photoURL: string | null,
) {
  if (!db) return;
  // اليوزر نيم فريد: نحجزه أولاً ثم ننشئ الملف
  const handle = username.toLowerCase();
  const handleRef = doc(db, "usernames", handle);
  const existing = await getDoc(handleRef);
  if (existing.exists() && existing.data().uid !== uid) {
    throw new Error("اسم المستخدم محجوز، اختر غيره");
  }
  await setDoc(handleRef, { uid, createdAt: serverTimestamp() });
  await setDoc(
    doc(db, "users", uid),
    {
      uid,
      username: handle,
      displayName,
      photoURL,
      bio: "",
      createdAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(false);
  const [booted, setBooted] = useState(false);

  useEffect(() => {
    if (!firebaseReady || !auth) {
      setBooted(true);
      return;
    }
    return onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u && db) {
        const snap = await getDoc(doc(db, "users", u.uid));
        if (snap.exists()) {
          setProfile({ uid: u.uid, ...(snap.data() as Omit<Profile, "uid">) });
        } else {
          setProfile(null);
        }
      } else {
        setProfile(null);
      }
      setBooted(true);
    });
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      profile,
      loading,
      ready: firebaseReady && booted,
      async signUp(email, password, username, displayName) {
        if (!auth) throw new Error("Firebase غير مهيّأ");
        if (!USERNAME_RE.test(username.toLowerCase()))
          throw new Error("اسم المستخدم: 3-24 حرفاً إنجليزياً أو أرقام أو _");
        setLoading(true);
        try {
          const cred = await createUserWithEmailAndPassword(auth, email, password);
          await createProfileDoc(cred.user.uid, username, displayName, null);
          await updateProfile(cred.user, { displayName });
        } finally {
          setLoading(false);
        }
      },
      async signIn(email, password) {
        if (!auth) throw new Error("Firebase غير مهيّأ");
        setLoading(true);
        try {
          await signInWithEmailAndPassword(auth, email, password);
        } finally {
          setLoading(false);
        }
      },
      async signInGoogle() {
        if (!auth) throw new Error("Firebase غير مهيّأ");
        const provider = new GoogleAuthProvider();
        const cred = await signInWithPopup(auth, provider);
        if (db) {
          const ref = doc(db, "users", cred.user.uid);
          const snap = await getDoc(ref);
          if (!snap.exists()) {
            const base = (cred.user.email?.split("@")[0] ?? "user").toLowerCase().replace(/[^a-z0-9_]/g, "");
            const handle = `${base}_${Math.random().toString(36).slice(2, 6)}`;
            await setDoc(ref, {
              uid: cred.user.uid,
              username: handle,
              displayName: cred.user.displayName ?? base,
              photoURL: cred.user.photoURL,
              bio: "",
              createdAt: serverTimestamp(),
            });
            await setDoc(doc(db, "usernames", handle), { uid: cred.user.uid, createdAt: serverTimestamp() });
          }
        }
      },
      async signOut() {
        if (auth) await fbSignOut(auth);
      },
    }),
    [user, profile, loading, booted],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

export type { ConfirmationResult };
