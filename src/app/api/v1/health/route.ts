import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/v1/health
 * تشخيص: هل المفتاح موجود؟ وهل المزوّد يقبله؟
 * لا يكشف المفتاح — يعرض طوله وأول حرفين فقط.
 */
export async function GET() {
  const key = process.env.AVATAR_API_KEY;

  const out: Record<string, unknown> = {
    hasKey: Boolean(key),
    keyLength: key ? key.length : 0,
    keyStartsWith: key ? key.slice(0, 2) + "…" : null,
    sandbox: process.env.AVATAR_SANDBOX !== "false",
    language: process.env.AVATAR_LANGUAGE || "en",
    envNamesSeen: Object.keys(process.env)
      .filter((k) => k.startsWith("AVATAR_"))
      .sort(),
  };

  if (!key) {
    out.verdict = "لا يوجد مفتاح في متغيرات البيئة لهذا النشر.";
    return NextResponse.json(out);
  }

  // اختبار 1: قائمة الأفاتارات
  try {
    const r = await fetch("https://api.liveavatar.com/v1/avatars/public", {
      headers: { "X-API-KEY": key, accept: "application/json" },
      cache: "no-store",
    });
    const body = await r.text();
    out.avatarsStatus = r.status;
    try {
      const j = JSON.parse(body);
      out.topKeys = Object.keys(j);
      const d = j?.data;
      out.dataIsArray = Array.isArray(d);
      out.dataKeys = d && !Array.isArray(d) ? Object.keys(d) : null;
      const arr = Array.isArray(d)
        ? d
        : Object.values(d ?? {}).find((v) => Array.isArray(v));
      out.arrayLength = Array.isArray(arr) ? arr.length : null;
      out.firstItemKeys =
        Array.isArray(arr) && arr[0] && typeof arr[0] === "object"
          ? Object.keys(arr[0] as object)
          : null;
      out.firstItem = Array.isArray(arr) ? JSON.stringify(arr[0]).slice(0, 400) : null;
    } catch {
      out.avatarsBody = body.slice(0, 300);
    }
  } catch (e) {
    out.avatarsError = (e as Error).message;
  }

  // اختبار 2: فتح جلسة Sandbox
  try {
    const r = await fetch("https://api.liveavatar.com/v1/sessions/token", {
      method: "POST",
      headers: { "X-API-KEY": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "FULL",
        avatar_id: "dd73ea75-1218-4ef3-92ce-606d5f7fbc0a",
        avatar_persona: { language: "en" },
        is_sandbox: true,
      }),
    });
    const body = await r.text();
    out.sessionStatus = r.status;
    out.sessionOk = r.ok;
    out.sessionBody = body.slice(0, 300).replace(/"session_token":"[^"]+"/, '"session_token":"<مخفي>"');
  } catch (e) {
    out.sessionError = (e as Error).message;
  }

  return NextResponse.json(out);
}
