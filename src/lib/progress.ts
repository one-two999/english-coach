/**
 * تقدّم الزائر، محفوظ في متصفحه وحده.
 *
 * بدون حساب ولا تسجيل ولا إرسال لأي خادم — فيه شي بسيط يستحق إنه
 * يرجّع الناس: يشوفون إنهم تدرّبوا أمس وأول أمس.
 */

const KEY = "tklm.progress";

export type Progress = {
  /** عدد الجلسات المكتملة */
  sessions: number;
  /** إجمالي الثواني */
  seconds: number;
  /** آخر يوم تدرّب فيه، بصيغة YYYY-MM-DD */
  lastDay: string;
  /** أيام متتالية */
  streak: number;
};

const EMPTY: Progress = { sessions: 0, seconds: 0, lastDay: "", streak: 0 };

/** اليوم بتوقيت الرياض، فما ينقطع التتابع عند منتصف ليل UTC */
function today(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function dayBefore(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function readProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const p = JSON.parse(raw) as Partial<Progress>;
    return {
      sessions: Number(p.sessions) || 0,
      seconds: Number(p.seconds) || 0,
      lastDay: typeof p.lastDay === "string" ? p.lastDay : "",
      streak: Number(p.streak) || 0,
    };
  } catch {
    return EMPTY;
  }
}

/** يسجّل جلسة منتهية ويرجّع الحالة بعدها */
export function addSession(seconds: number): Progress {
  const now = today();
  const before = readProgress();

  let streak = before.streak;
  if (before.lastDay === now) {
    // نفس اليوم: التتابع ما يتغيّر
  } else if (before.lastDay === dayBefore(now)) {
    streak = before.streak + 1;
  } else {
    streak = 1;
  }

  const next: Progress = {
    sessions: before.sessions + 1,
    seconds: before.seconds + Math.max(0, Math.round(seconds)),
    lastDay: now,
    streak,
  };

  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* تصفّح خاص — نرجّع الحساب بدون حفظ */
  }
  return next;
}

/** «١٢ دقيقة» أوضح من «٧٣٠ ثانية» */
export function humanMinutes(seconds: number): string {
  const m = Math.round(seconds / 60);
  if (m < 1) return "أقل من دقيقة";
  if (m === 1) return "دقيقة";
  if (m === 2) return "دقيقتين";
  if (m <= 10) return `${m} دقائق`;
  return `${m} دقيقة`;
}
