import { TOPICS, topicById } from "./topics";

const API_URL = "https://api.liveavatar.com";

/** context_id لكل موضوع، يُنشأ مرة ويُعاد استخدامه */
const cache = new Map<string, string>();
const pending = new Map<string, Promise<string | null>>();

/**
 * بدون context يدخل الوجه وضعاً مقيّداً: يبث فيديو ولا يرد إطلاقاً.
 * فننشئ واحداً لكل موضوع أول مرة ونخزّنه.
 */
export async function ensureContext(
  apiKey: string,
  topicId?: string | null
): Promise<string | null> {
  const topic = topicById(topicId);
  const key = topic.id;

  const fromEnv = process.env.AVATAR_CONTEXT_ID;
  if (fromEnv && topic.id === TOPICS[0].id) return fromEnv;

  const hit = cache.get(key);
  if (hit) return hit;

  const inFlight = pending.get(key);
  if (inFlight) return inFlight;

  const job = (async () => {
    try {
      const res = await fetch(`${API_URL}/v1/contexts`, {
        method: "POST",
        headers: { "X-API-KEY": apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          name: `Alex — ${key}`,
          prompt: topic.prompt,
          opening_text: topic.opening,
        }),
      });

      if (!res.ok) return null;

      const json = await res.json();
      const id =
        json?.data?.context_id ?? json?.data?.id ?? json?.context_id ?? json?.id;

      if (typeof id === "string" && id) {
        cache.set(key, id);
        return id;
      }
      return null;
    } catch {
      return null;
    } finally {
      pending.delete(key);
    }
  })();

  pending.set(key, job);
  return job;
}

export type Line = { who: "user" | "alex"; text: string };

/** يحذف context مؤقتاً بهدوء — ما نبي أخطاء الحذف توقف الجلسة */
async function removeContext(apiKey: string, id: string) {
  try {
    await fetch(`${API_URL}/v1/contexts/${id}`, {
      method: "DELETE",
      headers: { "X-API-KEY": apiKey },
    });
  } catch {
    /* يتنظّف عندهم لاحقاً */
  }
}

/** آخر context مؤقت لكل زائر، نحذفه عند إنشاء التالي */
const temps = new Map<string, string>();

/**
 * ينشئ شخصية مؤقتة تحمل خلاصة ما قيل قبل التقطيع.
 *
 * جلسة sandbox تنقطع كل دقيقتين والجلسة التالية تبدأ من الصفر. فبدل
 * ما يرحّب أليكس من جديد، نعطيه نص الحوار ونخليه يفتح بجملة تكمل.
 * هذي ذاكرة من عندنا، ما تعتمد على ميزة الذاكرة عند المزوّد.
 */
export async function recapContext(
  apiKey: string,
  topicId: string | null | undefined,
  lines: Line[],
  visitor: string
): Promise<string | null> {
  const topic = topicById(topicId);

  // آخر اثني عشر سطراً تكفي ليمسك الخيط، وتبقي الطلب خفيفاً
  const recent = lines
    .filter((l) => l?.text && typeof l.text === "string")
    .slice(-12)
    .map((l) => `${l.who === "user" ? "Learner" : "You"}: ${l.text.slice(0, 220)}`)
    .join("\n");

  if (!recent) return null;

  const prompt = [
    topic.prompt,
    "",
    "IMPORTANT — this is a continuation, not a new conversation.",
    "You were already talking with this learner. Here is what was said:",
    "",
    recent,
    "",
    "Continue naturally from that point. Do not greet them again, do not",
    "introduce yourself, and do not restart the topic. Refer back to what",
    "they told you when it fits.",
  ].join("\n");

  try {
    const res = await fetch(`${API_URL}/v1/contexts`, {
      method: "POST",
      headers: { "X-API-KEY": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        name: `Alex — ${topic.id} — resume`,
        prompt,
        opening_text: "Right, where were we? Go on.",
      }),
    });

    if (!res.ok) return null;

    const json = await res.json();
    const id =
      json?.data?.context_id ?? json?.data?.id ?? json?.context_id ?? json?.id;

    if (typeof id !== "string" || !id) return null;

    const old = temps.get(visitor);
    if (old && old !== id) void removeContext(apiKey, old);
    temps.set(visitor, id);

    // سقف بسيط يمنع الخريطة من النمو بلا حدود
    if (temps.size > 500) {
      const first = temps.keys().next().value;
      if (first) temps.delete(first);
    }

    return id;
  } catch {
    return null;
  }
}
