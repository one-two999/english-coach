import { NextRequest, NextResponse } from "next/server";
import { TOPICS } from "@/lib/topics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (req.nextUrl.searchParams.get("k") !== "dx2") {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  const key = process.env.AVATAR_API_KEY;
  if (!key) return NextResponse.json({ hasKey: false });

  const out: Record<string, unknown> = {};

  // كم context موجود؟
  try {
    const r = await fetch("https://api.liveavatar.com/v1/contexts", {
      headers: { "X-API-KEY": key, accept: "application/json" },
      cache: "no-store",
    });
    out.listStatus = r.status;
    out.listBody = (await r.text()).slice(0, 600);
  } catch (e) {
    out.listErr = (e as Error).message;
  }

  // محاولة إنشاء واحد جديد
  const t = TOPICS[0];
  try {
    const r = await fetch("https://api.liveavatar.com/v1/contexts", {
      method: "POST",
      headers: { "X-API-KEY": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "dx probe",
        prompt: t.prompt,
        opening_text: t.opening,
      }),
    });
    out.createStatus = r.status;
    out.createBody = (await r.text()).slice(0, 600);
  } catch (e) {
    out.createErr = (e as Error).message;
  }

  return NextResponse.json(out);
}
