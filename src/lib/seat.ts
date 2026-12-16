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
 * مدة المقعد تتغيّر حسب الزحام: من يتدرّب والصف فاضي يأخذ وقته
 * كاملاً، ومن يتدرّب وخلفه ناس ياخذ أقل عشان الدور يمشي. نفس المقعد
 * يخدم ضعف العدد بدون أي تكلفة.
 *
 * جلسة المزوّد في وضع sandbox تنقطع كل دقيقتين، والموقع يجدّدها
 * تلقائياً داخل المدة الممنوحة.
 */
export const SEAT_MAX_MS = 6 * 60_000;
/**
 * خمس دقائق أقل ما ينفع: جلسة المزوّد تنقطع كل دقيقتين، فهذي
 * جولتان ونصف. أقل من كذا ما يتعلّم أحد شيئاً، فالتقصير ما يبدأ
 * إلا مع ازدحام حقيقي.
 */
export const SEAT_MIN_MS = 5 * 60_000;

/** المدة المستحقة حسب عدد المنتظرين */
function durationFor(waiting: number): number {
  return waiting >= 4 ? SEAT_MIN_MS : SEAT_MAX_MS;
}

/** مهلة رحمة: ما نقطع أحداً فجأة لما يزيد الصف */
const GRACE_MS = 30_000;
/** حائز بلا نبضة هذي المدة يُعتبر غادر */
const HOLDER_STALE_MS = 35_000;
/** منتظر بلا نبضة هذي المدة يخرج من الصف */
const WAITER_STALE_MS = 25_000;
/** أطول صف نقبله — بعده نقول للزائر يرجع لاحقاً */
const MAX_QUEUE = 20;

type Holder = { id: string; startedAt: number; beatAt: number; allowanceMs: number };
type Waiter = { id: string; joinedAt: number; beatAt: number };

let holder: Holder | null = null;
let queue: Waiter[] = [];

function sweep(now: number) {
  queue = queue.filter((w) => now - w.beatAt <= WAITER_STALE_MS);

  if (holder) {
    // الصف تغيّر؟ نعيد حساب المدة. ننقصها فقط، وما نقطع أحداً
    // قبل ما تمر مهلة الرحمة على الوقت اللي قضاه.
    const spent = now - holder.startedAt;
    const due = durationFor(queue.length);
    if (due < holder.allowanceMs) {
      holder.allowanceMs = Math.max(due, Math.min(holder.allowanceMs, spent + GRACE_MS));
    }

    const expired = spent > holder.allowanceMs;
    const gone = now - holder.beatAt > HOLDER_STALE_MS;
    if (expired || gone) holder = null;
  }
}

/** يمرّر المقعد لأول واحد في الصف إذا كان فاضياً */
function promote(now: number) {
  if (holder || queue.length === 0) return;
  const next = queue.shift()!;
  holder = {
    id: next.id,
    startedAt: now,
    beatAt: now,
    allowanceMs: durationFor(queue.length),
  };
}

export type SeatState =
  | { status: "mine"; secondsLeft: number; waiting: number }
  | { status: "queued"; position: number; waitSeconds: number }
  | { status: "full" };

/** تقدير الانتظار: ما تبقّى للحائز + مدة لكل واحد قبلك */
function estimate(position: number, now: number): number {
  const current = holder
    ? Math.max(0, holder.allowanceMs - (now - holder.startedAt))
    : 0;
  // من ينتظر خلفك بيقصّر مدة من قبلك، فنقدّر بالحد الأدنى
  const each = queue.length > 0 ? SEAT_MIN_MS : SEAT_MAX_MS;
  return Math.ceil((current + (position - 1) * each) / 1000);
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
      secondsLeft: Math.max(
        0,
        Math.ceil((holder.allowanceMs - (now - holder.startedAt)) / 1000)
      ),
      waiting: queue.length,
    };
  }

  if (!holder) {
    queue = queue.filter((w) => w.id !== id);
    holder = {
      id,
      startedAt: now,
      beatAt: now,
      allowanceMs: durationFor(queue.length),
    };
    return {
      status: "mine",
      secondsLeft: Math.ceil(holder.allowanceMs / 1000),
      waiting: queue.length,
    };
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
