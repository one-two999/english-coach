import type { Avatar } from "./types";

const g = (a: string, b: string) => `linear-gradient(135deg, ${a}, ${b})`;

function poses(prefix: string, n: number) {
  const labels = [
    "Friendly",
    "Curious",
    "Confident",
    "Explaining",
    "Listening",
    "Welcoming",
    "Thoughtful",
  ];
  return Array.from({ length: n }, (_, i) => ({
    id: `${prefix}-p${i + 1}`,
    label: labels[i] ?? `Pose ${i + 1}`,
  }));
}

/**
 * قائمة احتياطية تُستخدم في الوضع التجريبي (بدون مفتاح).
 * مع المفتاح، تُجلب الأفاتارات الحقيقية من المزوّد.
 */
export const PRESET_AVATARS: Avatar[] = [
  { id: "emma", name: "Emma", gradient: g("#fbcfe8", "#a78bfa"), poses: poses("emma", 7) },
  { id: "noor", name: "Noor", gradient: g("#fde68a", "#f59e0b"), poses: poses("noor", 5) },
  { id: "omar", name: "Omar", gradient: g("#bfdbfe", "#3b82f6"), poses: poses("omar", 4) },
  { id: "sara", name: "Sara", gradient: g("#fecaca", "#ef4444"), poses: poses("sara", 6) },
  { id: "leo", name: "Leo", gradient: g("#bbf7d0", "#10b981"), poses: poses("leo", 3) },
  { id: "maya", name: "Maya", gradient: g("#e9d5ff", "#8b5cf6"), poses: poses("maya", 6) },
  { id: "khalid", name: "Khalid", gradient: g("#cbd5e1", "#475569"), poses: poses("khalid", 2) },
  { id: "aisha", name: "Aisha", gradient: g("#fed7aa", "#fb923c"), poses: poses("aisha", 5) },
  { id: "daniel", name: "Daniel", gradient: g("#a5f3fc", "#06b6d4"), poses: poses("daniel", 1) },
  { id: "hana", name: "Hana", gradient: g("#fbcfe8", "#ec4899"), poses: poses("hana", 4) },
  { id: "yusuf", name: "Yusuf", gradient: g("#ddd6fe", "#6366f1"), poses: poses("yusuf", 3) },
  { id: "clara", name: "Clara", gradient: g("#fef08a", "#eab308"), poses: poses("clara", 2) },
  { id: "tariq", name: "Tariq", gradient: g("#99f6e4", "#14b8a6"), poses: poses("tariq", 6) },
  { id: "lina", name: "Lina", gradient: g("#fbcfe8", "#f472b6"), poses: poses("lina", 1) },
  { id: "adam", name: "Adam", gradient: g("#bae6fd", "#0ea5e9"), poses: poses("adam", 4) },
  { id: "rana", name: "Rana", gradient: g("#d9f99d", "#84cc16"), poses: poses("rana", 3) },
];

export const PRESET_TOTAL = PRESET_AVATARS.reduce((n, a) => n + a.poses.length, 0);
