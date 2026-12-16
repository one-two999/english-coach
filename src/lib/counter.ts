/**
 * عدّاد الزوّار.
 *
 * يحفظ الرقم في Upstash Redis لو كانت متغيّراته موجودة — وهذا
 * الوضع الوحيد اللي يبقى فيه العدد بعد كل نشر. بدونها يعدّ في ذاكرة
 * العملية، فيصفّر مع أي نشر ويختلف بين نسخ الخادم.
 *
 * نستعمل REST API مباشرة بدل حزمة npm: أقل اعتماديات وأسرع.
 */

const URL_ = process.env.UPSTASH_REDIS_REST_URL ?? "";
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN ?? "";

export const persistent = Boolean(URL_ && TOKEN);

const KEY = "tklm:visits";

/** احتياطي في الذاكرة لما ما يكون فيه مخزن */
let local = 0;

async function redis(command: string[]): Promise<number | null> {
  try {
    const res = await fetch(`${URL_}/${command.map(encodeURIComponent).join("/")}`, {
      headers: { Authorization: `Bearer ${TOKEN}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = await res.json();
    const n = Number(json?.result);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

/** يزيد العدّاد ويرجّع الرقم بعد الزيادة */
export async function bump(): Promise<number> {
  if (persistent) {
    const n = await redis(["incr", KEY]);
    if (n !== null) return n;
  }
  local += 1;
  return local;
}

/** يقرأ العدد بدون زيادة */
export async function peek(): Promise<number> {
  if (persistent) {
    const n = await redis(["get", KEY]);
    if (n !== null) return n;
  }
  return local;
}
