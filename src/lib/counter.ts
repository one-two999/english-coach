/**
 * عدّاد الزوّار.
 *
 * ثلاث طبقات بالترتيب:
 *   1. Upstash Redis — لو متغيّراته موجودة، وهو الأمتن.
 *   2. Abacus — خدمة عدّ مجانية مفتوحة المصدر بلا مفاتيح، نناديها من
 *      الخادم لا من متصفّح الزائر، فما يوصلها شيء عنه.
 *   3. ذاكرة العملية — آخر حل، تصفّر مع كل نشر.
 */

/**
 * Vercel يسمّي متغيّرات Redis بأسماء مختلفة حسب المزوّد، فنقبلها كلها.
 * نحتاج عنوان REST لأن الاتصال هنا عبر fetch لا عبر بروتوكول redis.
 */
const first = (...names: string[]) => {
  for (const n of names) {
    const v = process.env[n];
    if (v && v.startsWith("http")) return v;
  }
  return "";
};

const UPSTASH_URL = first(
  "UPSTASH_REDIS_REST_URL",
  "KV_REST_API_URL",
  "REDIS_REST_URL",
  "REDIS_URL"
);

const UPSTASH_TOKEN =
  process.env.UPSTASH_REDIS_REST_TOKEN ??
  process.env.KV_REST_API_TOKEN ??
  process.env.REDIS_REST_TOKEN ??
  "";

const hasUpstash = Boolean(UPSTASH_URL && UPSTASH_TOKEN);

const KEY = "tklm:visits";
const ABACUS = "https://abacus.jasoncameron.dev";
const NS = "tklm.live";

/** احتياطي أخير */
let local = 0;
/** آخر رقم ناجح من مخزن دائم — يمنع الرجوع للخلف لو تعثّرت الخدمة */
let best = 0;

/** الخدمات الخارجية ما تستاهل تعليق الصفحة */
const quick = (url: string, init?: RequestInit) =>
  fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(2500) });

async function upstash(cmd: string): Promise<number | null> {
  try {
    const res = await quick(`${UPSTASH_URL}/${cmd}/${encodeURIComponent(KEY)}`, {
      headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` },
    });
    if (!res.ok) return null;
    const n = Number((await res.json())?.result);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

async function abacus(path: "hit" | "get"): Promise<number | null> {
  try {
    const res = await quick(`${ABACUS}/${path}/${NS}/visits`);
    if (!res.ok) return null;
    const n = Number((await res.json())?.value);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

function remember(n: number): number {
  if (n > best) best = n;
  return best;
}

/** يزيد العدّاد ويرجّع الرقم بعد الزيادة */
export async function bump(): Promise<number> {
  if (hasUpstash) {
    const n = await upstash("incr");
    if (n !== null) return remember(n);
  }
  const a = await abacus("hit");
  if (a !== null) return remember(a);

  local += 1;
  return Math.max(local, best);
}

/** يقرأ العدد بدون زيادة */
export async function peek(): Promise<number> {
  if (hasUpstash) {
    const n = await upstash("get");
    if (n !== null) return remember(n);
  }
  const a = await abacus("get");
  if (a !== null) return remember(a);

  return Math.max(local, best);
}

/** هل الرقم محفوظ في مكان يبقى بعد النشر؟ */
export const persistent = true;

/** أي مخزن يُستعمل فعلاً — للتشخيص، ما يكشف أي قيمة */
export const store = hasUpstash ? "redis" : "abacus";
