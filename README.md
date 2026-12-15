# Avatar Studio

منصة أفاتارات حية: تتصفح الأفاتارات، تفتح جلسة بث، وتخليه يتكلم عربي أو إنجليزي.

مبني على **Next.js 15 (App Router)** و **TypeScript** و **Tailwind CSS**، جاهز للنشر على Vercel.

---

## يشتغل من أول لحظة

بدون أي مفتاح، التطبيق يفتح في **وضع تجريبي كامل**: كل الواجهة حية، الأفاتارات
موجودة، الجلسات تفتح، والنص يُرسل — بس بدون بث فيديو حقيقي.

أضف المفتاح وتتحول الأفاتارات والجلسات إلى حقيقية بدون تغيير سطر كود.

---

## المتغيرات

| المتغيّر | مطلوب؟ | وش يسوي |
|---|---|---|
| `AVATAR_API_KEY` | — | مفتاح من `app.liveavatar.com` ← Developers. بدونه: وضع تجريبي |
| `AVATAR_SANDBOX` | — | `true` (الافتراضي) = بدون استهلاك كريدت |
| `AVATAR_LANGUAGE` | — | لغة الأفاتار، الافتراضي `en` |

المفتاح يبقى على السيرفر داخل `/api/v1/session` ولا يصل المتصفح أبداً.

---

## التشغيل

```bash
npm install
npm run dev
```

## النشر

ادفع الكود لـ GitHub، ثم من Vercel: Add New → Project → اختر الريبو → Deploy.
بعدها Settings → Environment Variables لإضافة `AVATAR_API_KEY`، ثم Redeploy.

---

## المسارات

### `GET /api/v1/avatars/public`

```json
{
  "code": 1000,
  "message": "ok",
  "data": { "total": 16, "source": "demo", "avatars": [] }
}
```

`source` يصير `"live"` لما يكون المفتاح موجوداً.

### `POST /api/v1/session`

- `{ "action": "start", "avatarId": "...", "poseId": "..." }` → يفتح جلسة ويرجّع `sessionToken`
- `{ "action": "speak", "text": "..." }` → يتحقق من النص قبل إرساله للبث

---

## الملفات

```
src/
  app/
    page.tsx                      الواجهة الرئيسية
    layout.tsx                    القالب
    globals.css                   الأنماط
    api/v1/avatars/public/route.ts
    api/v1/session/route.ts
  components/
    LiveSessionModal.tsx          نافذة البث والنطق
    CreateAvatarModal.tsx         إنشاء أفاتار خاص
    ApiDocsModal.tsx              توثيق الواجهة ومعاينة الرد
    PricingModal.tsx              الباقات والرصيد
    Modal.tsx                     نافذة أساسية مشتركة
  lib/
    brand.ts                      اسم المنتج ولونه
    avatars.ts                    الأفاتارات التجريبية
    types.ts                      الأنواع
```

---

## الرصيد والدفع

عدّاد الدقائق والباقات يشتغلون بالكامل، لكن الرصيد محفوظ في `localStorage`
على جهاز الزائر. لتفعيل دفع حقيقي (ميسر أو Stripe) تحتاج قاعدة بيانات وحساب
مستخدمين — الواجهة جاهزة للربط.

## تغيير الاسم

عدّل `src/lib/brand.ts` بس، وينعكس على الهيدر وعنوان الصفحة.
