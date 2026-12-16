import { NextRequest, NextResponse } from "next/server";
import { beat, release, claim } from "@/lib/seat";
import { rateLimit, visitorKey } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/v1/seat
 *
 * action=join    -> يطلب المقعد أو يدخل الصف
 * action=beat    -> نبضة تبقيه في مكانه (كل 10 ثوانٍ)
 * action=leave   -> يترك المقعد فوراً ليدخل اللي بعده
 */
export async function POST(request: NextRequest) {
  let body: { action?: string; id?: string } = {};
  try {
    body = await request.json();
  } catch {
    /* جسم فارغ */
  }

  // العملية رخيصة (ذاكرة فقط) لكن نضع سقفاً يمنع الإغراق
  const gate = rateLimit(`seat:${visitorKey(request)}`, 90, 60_000);
  if (!gate.ok) {
    return NextResponse.json(
      { code: 4290, message: "طلبات كثيرة", data: null },
      { status: 429, headers: { "Retry-After": String(gate.retryAfter) } }
    );
  }

  const id = (body.id ?? "").trim();
  if (!id || id.length > 64) {
    return NextResponse.json(
      { code: 4000, message: "معرّف غير صالح", data: null },
      { status: 400 }
    );
  }

  if (body.action === "leave") {
    release(id);
    return NextResponse.json({ code: 1000, message: "ok", data: { status: "left" } });
  }

  const state = body.action === "beat" ? beat(id) : claim(id);
  return NextResponse.json({ code: 1000, message: "ok", data: state });
}
