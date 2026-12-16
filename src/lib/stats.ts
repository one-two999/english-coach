/**
 * عدّادات بسيطة لما يصير في الموقع.
 *
 * الحالة في ذاكرة العملية: تصفّر مع كل إعادة تشغيل، ومع الضغط العالي
 * تشغّل Vercel أكثر من نسخة ولكل وحدة أرقامها. فهي مؤشر اتجاه لا
 * محاسبة دقيقة. لأرقام مضمونة تحتاج مخزناً مشتركاً.
 */

type Day = {
  /** جلسات بدأت فعلاً (بدون التجديد التلقائي) */
  sessions: number;
  /** تجديدات داخل جلسة قائمة */
  renewals: number;
  /** مرات دخل فيها زائر الصف */
  queued: number;
  /** أخطاء رجّعها المزوّد */
  errors: number;
  /** جلسات لكل موضوع */
  topics: Record<string, number>;
  /** زوّار مختلفون (تقريبي — حسب معرّف المتصفح) */
  visitors: Set<string>;
};

const days = new Map<string, Day>();
const startedAt = Date.now();

/** التاريخ بتوقيت الرياض، فاليوم يبدأ وينتهي مثل ما يعيشه سامي */
function today(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function dayOf(key: string): Day {
  const hit = days.get(key);
  if (hit) return hit;
  const fresh: Day = {
    sessions: 0,
    renewals: 0,
    queued: 0,
    errors: 0,
    topics: {},
    visitors: new Set(),
  };
  days.set(key, fresh);
  // نحتفظ بآخر أربعة عشر يوماً فقط
  if (days.size > 14) {
    const oldest = [...days.keys()].sort()[0];
    days.delete(oldest);
  }
  return fresh;
}

export type Event =
  | { kind: "session"; topic: string; visitor: string; renewal: boolean }
  | { kind: "queued"; visitor: string }
  | { kind: "error" };

export function track(e: Event) {
  const d = dayOf(today());
  if (e.kind === "session") {
    if (e.renewal) {
      d.renewals += 1;
    } else {
      d.sessions += 1;
      d.topics[e.topic] = (d.topics[e.topic] ?? 0) + 1;
    }
    if (e.visitor) d.visitors.add(e.visitor);
  } else if (e.kind === "queued") {
    d.queued += 1;
    if (e.visitor) d.visitors.add(e.visitor);
  } else {
    d.errors += 1;
  }
}

export function report() {
  const rows = [...days.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([date, d]) => ({
      date,
      sessions: d.sessions,
      renewals: d.renewals,
      queued: d.queued,
      errors: d.errors,
      visitors: d.visitors.size,
      topics: d.topics,
    }));

  const total = rows.reduce(
    (acc, r) => ({
      sessions: acc.sessions + r.sessions,
      renewals: acc.renewals + r.renewals,
      queued: acc.queued + r.queued,
      errors: acc.errors + r.errors,
    }),
    { sessions: 0, renewals: 0, queued: 0, errors: 0 }
  );

  return {
    days: rows,
    total,
    sinceHours: Math.round((Date.now() - startedAt) / 36e5 * 10) / 10,
  };
}
