/**
 * مقعد واحد + صف انتظار.
 *
 * خطة LiveAvatar الحالية تسمح بجلسة واحدة في نفس الوقت، فبدل ما
 * يطلع للزائر الثاني خطأ، يدخل صفاً ويعرف دوره ووقته.
 *
 * ملاحظة: الحالة في ذاكرة العملية. على Vercel كل نسخة لها ذاكرتها،
 * فالصف تقريبي لا مطلق — يكفي للحركة الخفيفة. لصف صارم عبر كل
 * النسخ تحتاج مخزناً مشتركاً مثل Upstash Redis.
 */

/**
 * أطول وقت للمقعد الواحد. جلسة المزوّد في وضع sandbox تنقطع كل
 * دقيقتين، فالموقع يجدّدها تلقائياً داخل هذي المدة.
 */
export const SEAT_MS = 6 * 60_000;
/** حائز بلا نبضة هذي المدة يُعتبر غادر */
const HOLDER_STALE_MS = 35_000;
/** منتظر بلا نبضة هذي المدة يخرج من الصف */
const WAITER_STALE_MS = 25_000;
/** أطول صف نقبله — بعده نقول للزائر يرجع لاحقاً */
const MAX_QUEUE = 20;

type Holder = { id: string; startedAt: number; beatAt: number };
type Waiter = { id: string; joinedAt: number; beatAt: number };

let holder: Holder | null = null;
let queue: Waiter[] = [];

function sweep(now: number) {
  if (holder) {
    const expired = now - holder.startedAt > SEAT_MS;
    const gone = now - holder.beatAt > HOLDER_STALE_MS;
    if (expired || gone) holder = null;
  }
  queue = queue.filter((w) => now - w.beatAt <= WAITER_STALE_MS);
}

/** يمرّر المقعد لأول واحد في الصف إذا كان فاضياً */
function promote(now: number) {
  if (holder || queue.length === 0) return;
  const next = queue.shift()!;
  holder = { id: next.id, startedAt: now, beatAt: now };
}

export type SeatState =
  | { status: "mine"; secondsLeft: number }
  | { status: "queued"; position: number; waitSeconds: number }
  | { status: "full" };

/** تقدير الانتظار: ما تبقّى للحائز + خمس دقائق لكل واحد قبلك */
function estimate(position: number, now: number): number {
  const current = holder
    ? Math.max(0, SEAT_MS - (now - holder.startedAt))
    : 0;
  return Math.ceil((current + (position - 1) * SEAT_MS) / 1000);
}

/** يطلب المقعد، أو يدخل الصف إن كان مشغولاً */
export function claim(id: string): SeatState {
  const now = Date.now();
  sweep(now);
  promote(now);

  if (holder?.id === id) {
    holder.beatAt = now;
    return {
      status: "mine",
      secondsLeft: Math.max(0, Math.ceil((SEAT_MS - (now - holder.startedAt)) / 1000)),
    };
  }

  if (!holder) {
    holder = { id, startedAt: now, beatAt: now };
    queue = queue.filter((w) => w.id !== id);
    return { status: "mine", secondsLeft: Math.ceil(SEAT_MS / 1000) };
  }

  const at = queue.findIndex((w) => w.id === id);
  if (at >= 0) {
    queue[at].beatAt = now;
    return { status: "queued", position: at + 1, waitSeconds: estimate(at + 1, now) };
  }

  if (queue.length >= MAX_QUEUE) return { status: "full" };

  queue.push({ id, joinedAt: now, beatAt: now });
  const pos = queue.length;
  return { status: "queued", position: pos, waitSeconds: estimate(pos, now) };
}

/** نبضة: تبقي الحائز حائزاً والمنتظر في مكانه */
export function beat(id: string): SeatState {
  return claim(id);
}

/** يترك المقعد أو يخرج من الصف */
export function release(id: string) {
  const now = Date.now();
  if (holder?.id === id) holder = null;
  queue = queue.filter((w) => w.id !== id);
  sweep(now);
  promote(now);
}

/** للتشخيص فقط */
export function seatInfo() {
  const now = Date.now();
  sweep(now);
  return { busy: Boolean(holder), waiting: queue.length };
}
