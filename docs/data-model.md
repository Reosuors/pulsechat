# PulseChat — نموذج البيانات وبنية المشروع

## 1. شجرة المشروع

```
pulsechat/
├── web/                     # تطبيق React + TypeScript + Vite
│   ├── src/
│   │   ├── lib/firebase.ts      # تهيئة Firebase (Auth, Firestore, Storage)
│   │   ├── auth/AuthContext.tsx # حالة المستخدم + guards
│   │   ├── pages/               # 10 صفحات أساسية
│   │   ├── components/          # مكوّنات مشتركة
│   │   └── App.tsx              # التوجيه
│   └── .env.example
├── engine/                  # خدمة سوبارو المعزولة (FastAPI + Telethon)
│   ├── app.py
│   ├── Dockerfile
│   └── subaru/              # السورس الأصلي كقالب (نسخة لكل مستخدم)
├── firebase/
│   ├── firestore.rules
│   ├── storage.rules
│   └── firestore.indexes.json
└── docs/
```

## 2. المجموعات في Firestore

| المجموعة | الغرض | الحقول الأساسية |
|---|---|---|
| `users/{uid}` | الملف الشخصي | `username`, `displayName`, `photoURL`, `bio`, `createdAt` |
| `users/{uid}/private/{doc}` | إعدادات الخصوصية الخاصة | `lastSeen`, `storyAudience` |
| `users/{uid}/blocks/{targetUid}` | الحظر | — |
| `usernames/{handle}` | فرادة اليوزر نيم | `uid` |
| `chats/{chatId}` | محادثة فردية أو قروب | `type` (dm/group), `memberIds[]`, `adminIds[]`, `lastMessage`, `pinnedIds[]` |
| `chats/{chatId}/messages/{msgId}` | الرسائل | `senderId`, `type`, `text`, `mediaUrl`, `replyTo`, `status`, `readBy[]`, `createdAt` |
| `chats/{chatId}/typing/{uid}` | مؤشر الكتابة | `at` |
| `chats/{chatId}/members/{uid}` | أدوار الأعضاء | `role` (owner/admin/member), `muted` |
| `invites/{code}` | روابط دعوة القروبات | `chatId`, `createdBy`, `expiresAt` |
| `stories/{storyId}` | ستوري 24 ساعة | `authorId`, `type`, `mediaUrl`, `audience`, `viewerIds[]`, `expiresAt` |
| `stories/{storyId}/views/{uid}` | المشاهدات | `at` |
| `bots/{botId}` | بوتات المستخدمين | `ownerId`, `template`, `enabled`, `public`, `triggers[]` |
| `bots/{botId}/source/{doc}` | كود المستخدم (مالك فقط) | `code`, `version` |
| `bots/{botId}/logs/{logId}` | سجل نشاط البوت (Functions فقط) | `level`, `message`, `at` |
| `engineConfigs/{uid}` | إعدادات محرك سوبارو **بدون أسرار** | `enabled`, `safeMode`, `defaultLimit` |
| `users/{uid}/notifications/{nId}` | الإشعارات | `type`, `payload`, `read` |

## 3. قرارات معمارية مهمة

1. **أسرار سوبارو لا تدخل Firestore أبداً.** `api_hash` و`session string` تُرسل مرة واحدة إلى خدمة المحرك، تُخزَّن مشفّرة على القرص بصلاحية 600، ولا تُعاد للواجهة.
2. **كل مستخدم = عملية معزولة.** نسخة من مجلد السورس داخل `/data/sessions/<uid>/subaru` + حدود CPU/RAM/NPROC عبر rlimits.
3. **كود بوتات المستخدمين لا يُنفَّذ على خادم التطبيق.** يُنفَّذ في بيئة معزولة (Sandbox: Cloud Run منفصل أو Docker بلا شبكة خارجية، حدود موارد، timeout).
4. **الستوري يُخفى بالوقت.** قواعد القراءة تتحقق من `expiresAt` + مهمة مجدولة تحذف المنتهي.
5. **عدّاد الرسائل غير المقروءة** يُحدَّث في Cloud Function (trigger على `messages` إنشاء) لتفادي سباق الكتابة من العملاء.
6. **الحماية من السبام**: rate limit في Cloud Function + قواعد `affectedKeys().hasOnly([...])` لعمليات الحالة.

## 4. الفهارس المطلوبة (firestore.indexes.json)

- `chats`: `memberIds` (array-contains) + `lastMessage.at` (desc)
- `stories`: `authorId` + `expiresAt` (asc)
- `chats/{id}/messages`: `createdAt` (desc)
- `users`: `username` (prefix search عبر `usernames` collection)

## 5. خطة المراحل

| # | المرحلة | الحالة |
|---|---|---|
| 1 | تحليل سورس سوبارو | ✅ تم |
| 2 | بنية المشروع + نموذج البيانات + قواعد الأمان | ✅ تم |
| 3 | واجهات التطبيق (10 صفحات) | 🔄 جارٍ |
| 4 | المصادقة (إيميل + Phone OTP) | ⏳ يحتاج مفاتيح Firebase |
| 5 | المحادثات + الستوري + القروبات | ⏳ |
| 6 | استوديو البوتات + بيئة معزولة | ⏳ |
| 7 | دمج محرك سوبارو وتشغيله فعلياً | ⏳ يحتاج API_ID/HASH + خادم |
| 8 | الأمان + الاختبارات | ⏳ |
| 9 | تجهيز النشر | ⏳ |
