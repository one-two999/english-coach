import { NextRequest, NextResponse } from "next/server";
import { rateLimit, visitorKey } from "@/lib/ratelimit";
import { ensureContext, recapContext, type Line } from "@/lib/context";
import { claim } from "@/lib/seat";
import { track } from "@/lib/stats";
import { topicById } from "@/lib/topics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const API_URL = "https://api.liveavatar.com";
const SANDBOX_AVATAR = "dd73ea75-1218-4ef3-92ce-606d5f7fbc0a";

type Body = {
  action?: "start" | "speak";
  topicId?: string;
  text?: string;
  /** معرّف الزائر في هذه الجلسة — يحجز المقعد الوحيد */
  id?: string;
  /** جلسة المزوّد السابقة — تُمرَّر ليتذكّر أليكس ما قيل قبل التجديد */
  prevSessionId?: string;
  /** خلاصة الحوار قبل التقطيع، يبني منها الموقع شخصية تكمل */
  recap?: Line[];
};

/**
 * POST /api/v1/session
 *
 * action=start  -> ينشئ جلسة بث ويرجّع session token.
 * action=speak  -> ينطق نصاً. في وضع البث الحقيقي ينفّذه المتصفح
 *                  عبر الـ SDK، فهنا نتحقق فقط ونرجّع تأكيداً.
 *
 * بدون AVATAR_API_KEY يعمل في وضع تجريبي كامل: الواجهة كلها حية،
 * والجلسة وهمية بدل البث.
 */
/**
 * حدود الاستخدام — عدّلها من هنا.
 * الرقم عالٍ لأن كل تجديد تلقائي يُحسب طلباً جديداً.
 */
const SESSIONS_PER_HOUR = 40;
const SPEAKS_PER_MINUTE = 20;

export async function POST(request: NextRequest) {
  let body: Body = {};
  try {
    body = (await request.json()) as Body;
  } catch {
    /* جسم فارغ */
  }

  const action = body.action ?? "start";
  const key = process.env.AVATAR_API_KEY;
  const who = visitorKey(request);

  // حماية من الإساءة: سقف لكل زائر
  const gate =
    action === "speak"
      ? rateLimit(`speak:${who}`, SPEAKS_PER_MINUTE, 60_000)
      : rateLimit(`start:${who}`, SESSIONS_PER_HOUR, 60 * 60_000);

  if (!gate.ok) {
    return NextResponse.json(
      {
        code: 4290,
        message:
          action === "speak"
            ? "أرسلت رسائل كثيرة بسرعة. خذ نفَساً وأعد المحاولة."
            : `وصلت الحد المسموح من الجلسات. جرّب بعد ${Math.ceil(gate.retryAfter / 60)} دقيقة.`,
        data: { retryAfter: gate.retryAfter },
      },
      { status: 429, headers: { "Retry-After": String(gate.retryAfter) } }
    );
  }

  if (action === "speak") {
    const text = (body.text ?? "").trim();
    if (!text) {
      return NextResponse.json(
        { code: 4000, message: "النص فارغ", data: null },
        { status: 400 }
      );
    }
    if (text.length > 1000) {
      return NextResponse.json(
        { code: 4001, message: "النص طويل جداً (الحد 1000 حرف)", data: null },
        { status: 400 }
      );
    }
    return NextResponse.json({
      code: 1000,
      message: "ok",
      data: { accepted: true, text, demo: !key },
    });
  }

  // ---- start ----
  // مقعد واحد فقط متاح في الخطة الحالية: لا نفتح جلسة عند المزوّد
  // إلا لمن يملك المقعد، وإلا يدخل الصف بدل ما يطلع له خطأ.
  const seatId = (body.id ?? "").trim();
  if (seatId) {
    const seat = claim(seatId);
    if (seat.status === "queued") {
      track({ kind: "queued", visitor: seatId });
      return NextResponse.json(
        {
          code: 4091,
          message: "فيه شخص يتدرب الحين",
          data: seat,
        },
        { status: 409 }
      );
    }
    if (seat.status === "full") {
      return NextResponse.json(
        {
          code: 4092,
          message: "الصف ممتلئ الحين. جرّب بعد شوي.",
          data: seat,
        },
        { status: 409 }
      );
    }
  }

  if (!key) {
    return NextResponse.json({
      code: 1000,
      message: "demo",
      data: {
        demo: true,
        sessionToken: null,
        topicId: body.topicId ?? null,
        note: "وضع تجريبي: أضف AVATAR_API_KEY لتشغيل البث الحي.",
      },
    });
  }

  const sandbox = process.env.AVATAR_SANDBOX !== "false";
  const avatarId = process.env.AVATAR_ID || SANDBOX_AVATAR;

  // بدون context يبقى الوجه صامتاً ولا يرد — ننشئه تلقائياً لكل موضوع.
  // وإذا جاءنا حوار سابق، نبني شخصية تكمل منه بدل ما ترحّب من جديد.
  const recap = Array.isArray(body.recap) ? body.recap : [];
  const resumeId = recap.length
    ? await recapContext(key, body.topicId, recap, who)
    : null;
  const contextId = resumeId ?? (await ensureContext(key, body.topicId));

  const persona: Record<string, string> = {
    language: process.env.AVATAR_LANGUAGE || "en",
  };
  if (contextId) persona.context_id = contextId;
  if (process.env.AVATAR_VOICE_ID) persona.voice_id = process.env.AVATAR_VOICE_ID;

  // جلسة المزوّد تنقطع كل دقيقتين في وضع sandbox. عند فتح البديلة
  // نمرّر معرّف السابقة ليبني منها ذاكرة، فيكمل أليكس بدل ما يبدأ من
  // الصفر. غير موثّق أنها تعمل في sandbox، فنعيد المحاولة بدونها
  // إذا رفضها المزوّد بدل ما تفشل الجلسة كلها.
  const prevSessionId = (body.prevSessionId ?? "").trim();

  const tokenBody = (withMemory: boolean) => {
    const payload: Record<string, unknown> = {
      mode: "FULL",
      avatar_id: avatarId,
      avatar_persona: persona,
      is_sandbox: sandbox,
    };
    if (withMemory && prevSessionId) {
      payload.memory = { prev_session_id: prevSessionId };
    }
    return JSON.stringify(payload);
  };

  const ask = (withMemory: boolean) =>
    fetch(`${API_URL}/v1/sessions/token`, {
      method: "POST",
      headers: { "X-API-KEY": key, "Content-Type": "application/json" },
      body: tokenBody(withMemory),
    });

  try {
    let remembered = Boolean(prevSessionId);
    let res = await ask(remembered);

    if (!res.ok && remembered) {
      // الذاكرة هي الشك الأول — نجرّب بدونها قبل ما نستسلم
      remembered = false;
      res = await ask(false);
    }

    const text = await res.text();

    if (!res.ok) {
      let message = text || "تعذّر فتح الجلسة";
      try {
        const p = JSON.parse(text);
        message = p?.data?.[0]?.message || p?.error || p?.message || message;
      } catch {
        /* ليس JSON */
      }
      track({ kind: "error" });
      return NextResponse.json(
        { code: res.status, message, data: null },
        { status: res.status }
      );
    }

    const parsed = JSON.parse(text);
    const sessionToken = parsed?.data?.session_token;

    if (!sessionToken) {
      return NextResponse.json(
        { code: 5000, message: "لم يصل session_token", data: null },
        { status: 500 }
      );
    }

    track({
      kind: "session",
      topic: topicById(body.topicId).id,
      visitor: seatId,
      renewal: recap.length > 0,
    });

    return NextResponse.json({
      code: 1000,
      message: "ok",
      data: {
        demo: false,
        sessionToken,
        sessionId: parsed?.data?.session_id ?? null,
        sandbox,
        hasContext: Boolean(contextId),
        remembered: remembered || Boolean(resumeId),
        recapUsed: Boolean(resumeId),
      },
    });
  } catch (err) {
    return NextResponse.json(
      { code: 5000, message: (err as Error).message, data: null },
      { status: 500 }
    );
  }
}
