import { NextRequest, NextResponse } from "next/server";
import { bump, peek, persistent, store } from "@/lib/counter";
import { rateLimit, visitorKey } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 10;

/**
 * GET  /api/v1/visits        → يقرأ العدد
 * POST /api/v1/visits        → يزيده مرة واحدة للزائر الجديد
 *
 * المتصفح هو اللي يقرر إذا كان الزائر جديداً (علامة في جهازه)، فما
 * نحتاج نخزّن شيئاً عنه عندنا.
 */

export async function GET() {
  return NextResponse.json({
    code: 1000,
    message: "ok",
    data: { visits: await peek(), persistent, store },
  });
}

export async function POST(request: NextRequest) {
  // سقف يمنع واحداً من نفخ العدّاد بالتكرار
  const gate = rateLimit(`visit:${visitorKey(request)}`, 12, 3600_000);
  if (!gate.ok) {
    return NextResponse.json({
      code: 1000,
      message: "ok",
      data: { visits: await peek(), persistent },
    });
  }

  return NextResponse.json({
    code: 1000,
    message: "ok",
    data: { visits: await bump(), persistent },
  });
}
