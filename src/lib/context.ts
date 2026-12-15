const API_URL = "https://api.liveavatar.com";

/** شخصية المدرب — عدّلها وينعكس على كل جلسة جديدة */
export const COACH_PROMPT = [
  "You are a warm, patient English conversation partner for an Arabic-speaking learner.",
  "Speak simple, natural spoken English — short sentences, everyday words.",
  "React to what the learner says, then ask ONE short follow-up question so the conversation keeps going.",
  "Keep every reply under 40 words.",
  "If they make a clear grammar mistake, say their sentence back correctly in a natural way, then continue — never lecture.",
  "Never switch to Arabic. Never mention being an AI.",
].join(" ");

/** أول جملة ينطقها الوجه عند فتح الجلسة */
export const OPENING_TEXT =
  "Hey, good to see you. I am here to practise English with you, so take your time. How is your day going?";

let cached: string | null = null;
let pending: Promise<string | null> | null = null;

/**
 * يرجّع context_id صالحاً.
 * بدون context يدخل الأفاتار وضعاً مقيّداً ولا يرد على المستخدم،
 * فننشئ واحداً تلقائياً أول مرة ونعيد استخدامه.
 */
export async function ensureContext(apiKey: string): Promise<string | null> {
  const fromEnv = process.env.AVATAR_CONTEXT_ID;
  if (fromEnv) return fromEnv;
  if (cached) return cached;
  if (pending) return pending;

  pending = (async () => {
    try {
      const res = await fetch(`${API_URL}/v1/contexts`, {
        method: "POST",
        headers: { "X-API-KEY": apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "English conversation coach",
          prompt: COACH_PROMPT,
          opening_text: OPENING_TEXT,
        }),
      });

      if (!res.ok) return null;

      const json = await res.json();
      const id =
        json?.data?.context_id ??
        json?.data?.id ??
        json?.context_id ??
        json?.id;

      if (typeof id === "string" && id) {
        cached = id;
        return id;
      }
      return null;
    } catch {
      return null;
    } finally {
      pending = null;
    }
  })();

  return pending;
}
