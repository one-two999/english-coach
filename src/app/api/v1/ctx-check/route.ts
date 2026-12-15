import { NextRequest, NextResponse } from "next/server";
import { COACH_PROMPT } from "@/lib/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** فحص مؤقت — يتطلب ?k=diag1 ويُحذف بعد التشخيص */
export async function GET(req: NextRequest) {
  if (req.nextUrl.searchParams.get("k") !== "diag1") {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  const key = process.env.AVATAR_API_KEY;
  if (!key) return NextResponse.json({ hasKey: false });

  const out: Record<string, unknown> = { hasKey: true };

  // 1) إنشاء context
  try {
    const r = await fetch("https://api.liveavatar.com/v1/contexts", {
      method: "POST",
      headers: { "X-API-KEY": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "English conversation coach",
        prompt: COACH_PROMPT,
      }),
    });
    out.ctxStatus = r.status;
    out.ctxBody = (await r.text()).slice(0, 500);
  } catch (e) {
    out.ctxError = (e as Error).message;
  }

  // 2) سرد الـ contexts الموجودة
  try {
    const r = await fetch("https://api.liveavatar.com/v1/contexts", {
      headers: { "X-API-KEY": key, accept: "application/json" },
    });
    out.listStatus = r.status;
    out.listBody = (await r.text()).slice(0, 500);
  } catch (e) {
    out.listError = (e as Error).message;
  }

  return NextResponse.json(out);
}
