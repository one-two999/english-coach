/**
 * حد معدّل بسيط بذاكرة العملية.
 *
 * ملاحظة مهمة: على Vercel كل نسخة من الدالة لها ذاكرتها، فالحد
 * تقريبي لا مطلق. يكفي لمنع الإساءة العابرة. لحد صارم عبر كل
 * النسخ تحتاج مخزناً مشتركاً مثل Upstash Redis.
 */

type Hit = { count: number; resetAt: number };

const buckets = new Map<string, Hit>();
const MAX_KEYS = 5000;

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number
): { ok: boolean; remaining: number; retryAfter: number } {
  const now = Date.now();

  // تنظيف دوري حتى لا تكبر الخريطة بلا حدود
  if (buckets.size > MAX_KEYS) {
    for (const [k, v] of buckets) if (v.resetAt < now) buckets.delete(k);
    if (buckets.size > MAX_KEYS) buckets.clear();
  }

  const hit = buckets.get(key);

  if (!hit || hit.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfter: 0 };
  }

  hit.count += 1;

  if (hit.count > limit) {
    return {
      ok: false,
      remaining: 0,
      retryAfter: Math.ceil((hit.resetAt - now) / 1000),
    };
  }

  return { ok: true, remaining: limit - hit.count, retryAfter: 0 };
}

/** عنوان الزائر خلف بروكسي Vercel */
export function visitorKey(req: Request): string {
  const h = req.headers;
  const ip =
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "unknown";
  return ip;
}
