import { useState } from "react";

// قواعد أمان Firestore و Storage — نفس محتوى ملفي firebase/firestore.rules
// و firebase/storage.rules، مع زر نسخ لصقها في Firebase Console.
const FIRESTORE = `rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {

    function signedIn() {
      return request.auth != null;
    }
    function isSelf(uid) {
      return signedIn() && request.auth.uid == uid;
    }
    function isMember(chatId) {
      return signedIn() && request.auth.uid in get(/databases/$(database)/documents/chats/$(chatId)).data.memberIds;
    }
    function isAdmin(chatId) {
      return signedIn() && request.auth.uid in get(/databases/$(database)/documents/chats/$(chatId)).data.adminIds;
    }
    function blocked(a, b) {
      return exists(/databases/$(database)/documents/users/$(a)/blocks/$(b));
    }

    match /users/{uid} {
      allow read: if signedIn();
      allow create: if isSelf(uid)
        && request.resource.data.username is string
        && request.resource.data.username.size() >= 3
        && request.resource.data.username.size() <= 24;
      allow update: if isSelf(uid)
        && !request.resource.data.diff(resource.data).affectedKeys()
             .hasAny(['createdAt', 'role']);
      allow delete: if false;

      match /private/{docId} { allow read, write: if isSelf(uid); }
      match /blocks/{targetUid} { allow read: if signedIn(); allow write: if isSelf(uid); }
      match /devices/{deviceId} { allow read, write: if isSelf(uid); }
    }

    match /usernames/{handle} {
      allow read: if signedIn();
      allow create: if signedIn() && request.resource.data.uid == request.auth.uid;
      allow delete: if signedIn() && resource.data.uid == request.auth.uid;
    }

    match /chats/{chatId} {
      allow read: if isMember(chatId);
      allow create: if signedIn()
        && request.auth.uid in request.resource.data.memberIds
        && request.resource.data.memberIds.size() >= 2;
      allow update: if isMember(chatId);
      allow delete: if isAdmin(chatId);

      match /messages/{msgId} {
        allow read: if isMember(chatId);
        allow create: if isMember(chatId)
          && request.resource.data.senderId == request.auth.uid
          && (request.resource.data.get('peerId', '') == ''
              || !blocked(request.auth.uid, request.resource.data.get('peerId', '')));
        allow update: if isMember(chatId)
          && request.resource.data.diff(resource.data).affectedKeys()
               .hasOnly(['status', 'deliveredTo', 'readBy', 'deletedFor', 'pinned']);
        allow delete: if isMember(chatId)
          && (resource.data.senderId == request.auth.uid || isAdmin(chatId));

        match /reactions/{uid} {
          allow read: if isMember(chatId);
          allow write: if isMember(chatId) && request.auth.uid == uid;
        }
      }

      match /typing/{uid} {
        allow read: if isMember(chatId);
        allow write: if isMember(chatId) && request.auth.uid == uid;
      }

      match /members/{uid} {
        allow read: if isMember(chatId);
        allow write: if isAdmin(chatId) || request.auth.uid == uid;
      }

      match /schedules/{scheduleId} {
        allow read: if isMember(chatId);
        allow create: if isMember(chatId) && request.resource.data.ownerId == request.auth.uid;
        allow update, delete: if isMember(chatId) && resource.data.ownerId == request.auth.uid;
      }

      match /points/{memberUid} {
        allow read: if isMember(chatId);
        allow create, update: if isMember(chatId);
        allow delete: if isAdmin(chatId);
      }
    }

    match /engineLogs/{logId} {
      allow read: if signedIn() && resource.data.ownerId == request.auth.uid;
      allow create: if signedIn() && request.resource.data.ownerId == request.auth.uid;
      allow update, delete: if false;
    }

    match /invites/{code} {
      allow read: if signedIn();
      allow create: if signedIn() && request.resource.data.createdBy == request.auth.uid;
      allow update, delete: if signedIn() && resource.data.createdBy == request.auth.uid;
    }

    match /stories/{storyId} {
      allow read: if signedIn()
        && request.time.toMillis() < resource.data.expiresAt.toMillis()
        && (resource.data.audience == 'public'
            || request.auth.uid == resource.data.authorId
            || request.auth.uid in resource.data.viewerIds);
      allow create: if signedIn()
        && request.resource.data.authorId == request.auth.uid
        && request.resource.data.expiresAt.toMillis() <= request.time.toMillis() + 86400000;
      allow update: if signedIn()
        && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['viewerIds', 'viewCount'])
        && (request.auth.uid == resource.data.authorId || request.auth.uid in request.resource.data.viewerIds);
      allow delete: if signedIn() && resource.data.authorId == request.auth.uid;

      match /views/{viewerUid} {
        allow read: if signedIn() && (request.auth.uid == viewerUid || isStoryAuthor(storyId));
        allow create: if signedIn() && request.auth.uid == viewerUid;
        allow update, delete: if false;
      }
    }
    function isStoryAuthor(storyId) {
      return signedIn()
        && get(/databases/$(database)/documents/stories/$(storyId)).data.authorId == request.auth.uid;
    }

    match /bots/{botId} {
      allow read: if signedIn() && (resource.data.ownerId == request.auth.uid || resource.data.public == true);
      allow create: if signedIn() && request.resource.data.ownerId == request.auth.uid;
      allow update, delete: if signedIn() && resource.data.ownerId == request.auth.uid;

      match /source/{docId} {
        allow read, write: if signedIn()
          && get(/databases/$(database)/documents/bots/$(botId)).data.ownerId == request.auth.uid;
      }
      match /logs/{logId} {
        allow read: if signedIn()
          && get(/databases/$(database)/documents/bots/$(botId)).data.ownerId == request.auth.uid;
        allow write: if false;
      }
    }

    match /engineConfigs/{uid} {
      allow read, write: if isSelf(uid);
    }

    match /users/{uid}/notifications/{nId} {
      allow read: if isSelf(uid);
      allow update: if isSelf(uid);
      allow create, delete: if false;
    }

    match /{document=**} {
      allow read, write: if false;
    }
  }
}`;

const STORAGE = `rules_version = '2';

service firebase.storage {
  match /b/{bucket}/o {

    function signedIn() {
      return request.auth != null;
    }
    function isImage() {
      return request.resource.contentType.matches('image/.*');
    }
    function isMedia() {
      return request.resource.contentType.matches('image/.*')
          || request.resource.contentType.matches('video/.*')
          || request.resource.contentType.matches('audio/.*')
          || request.resource.contentType == 'application/pdf';
    }
    function under(limitMb) {
      return request.resource.size < limitMb * 1024 * 1024;
    }
    function ownerOf(pathSeg) {
      return signedIn() && request.auth.uid == pathSeg;
    }

    match /avatars/{uid}/{file} {
      allow read: if signedIn();
      allow write: if ownerOf(uid) && isImage() && under(5);
    }

    match /stories/{uid}/{file} {
      allow read: if signedIn();
      allow write: if ownerOf(uid) && isMedia() && under(25);
      allow delete: if ownerOf(uid);
    }

    match /chats/{chatId}/{file} {
      allow read: if signedIn() && isChatMember(chatId);
      allow write: if signedIn() && isChatMember(chatId) && isMedia() && under(50);
      allow delete: if signedIn() && isChatMember(chatId);
    }
    function isChatMember(chatId) {
      return request.auth.uid in
        firestore.get(/databases/(default)/documents/chats/$(chatId)).data.memberIds;
    }

    match /bots/{botId}/{file} {
      allow read: if signedIn();
      allow write: if signedIn() && under(10);
    }

    match /{allPaths=**} {
      allow read, write: if false;
    }
  }
}`;

const TABS = [
  { id: "fs", label: "Firestore", code: FIRESTORE, target: "Firestore Database → Rules" },
  { id: "st", label: "Storage", code: STORAGE, target: "Storage → Rules" },
];

export default function RulesSnippet() {
  const [tab, setTab] = useState("fs");
  const [copied, setCopied] = useState("");
  const current = TABS.find((t) => t.id === tab) ?? TABS[0];

  async function copy() {
    try {
      await navigator.clipboard.writeText(current.code);
      setCopied(current.id);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      setCopied("fail");
    }
  }

  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <div style={{ display: "flex", gap: 8 }}>
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={tab === t.id ? "" : "ghost"}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button type="button" onClick={copy} className="ghost">
          {copied === current.id ? "تم النسخ ✓" : "انسخ القواعد"}
        </button>
      </div>

      <p className="muted" style={{ margin: 0, fontSize: 12 }}>
        الصقها في: {current.target} ثم اضغط Publish
      </p>

      <pre
        dir="ltr"
        style={{
          margin: 0,
          maxHeight: 256,
          overflow: "auto",
          borderRadius: 12,
          border: "1px solid #2A2A3C",
          background: "#0B0B12",
          padding: 12,
          textAlign: "left",
          fontSize: 10,
          lineHeight: 1.6,
          color: "#C9C8D8",
        }}
      >
        {current.code}
      </pre>

      {copied === "fail" && (
        <p style={{ margin: 0, fontSize: 12, color: "#D94F48" }}>
          النسخ التلقائي ممنوع هنا — حدّد النص وانسخه يدويًا.
        </p>
      )}
    </div>
  );
}
