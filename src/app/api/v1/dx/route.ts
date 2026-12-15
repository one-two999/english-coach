import { NextRequest, NextResponse } from "next/server";
import { TOPICS } from "@/lib/topics";
import { ensureContext } from "@/lib/context";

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
    const txt = await r.text();
    try {
      const j = JSON.parse(txt);
      out.createTopKeys = Object.keys(j);
      out.createDataKeys = j?.data && typeof j.data === "object" ? Object.keys(j.data) : null;
      out.idCandidates = {
        data_context_id: j?.data?.context_id ?? null,
        data_id: j?.data?.id ?? null,
        context_id: j?.context_id ?? null,
        id: j?.id ?? null,
      };
    } catch {
      out.createBody = txt.slice(0, 400);
    }
  } catch (e) {
    out.createErr = (e as Error).message;
  }

  out.ensureContextResult = await ensureContext(key, "daily");
  out.envContextId = process.env.AVATAR_CONTEXT_ID ?? null;

  return NextResponse.json(out);
}
