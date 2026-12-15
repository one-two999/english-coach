import { TOPICS, topicById, promptFor, type LevelId } from "./topics";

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
  topicId?: string | null,
  level: LevelId = "intermediate"
): Promise<string | null> {
  const topic = topicById(topicId);
  const key = `${topic.id}:${level}`;

  const fromEnv = process.env.AVATAR_CONTEXT_ID;
  if (fromEnv && topic.id === TOPICS[0].id && level === "intermediate")
    return fromEnv;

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
          prompt: promptFor(topic, level),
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
