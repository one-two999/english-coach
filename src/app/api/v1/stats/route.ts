import { NextRequest, NextResponse } from "next/server";
import { report } from "@/lib/stats";
import { seatInfo } from "@/lib/seat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/v1/stats?k=<ADMIN_KEY>
 *
 * مقفلة بالكامل إذا ما انضبط ADMIN_KEY في إعدادات Vercel — أأمن من
 * أن تكون مفتوحة بالخطأ على موقع عام.
 */
export async function GET(request: NextRequest) {
  const expected = process.env.ADMIN_KEY ?? "";

  if (!expected) {
    return NextResponse.json(
      {
        code: 4031,
        message:
          "اللوحة مقفلة. أضف ADMIN_KEY في إعدادات Vercel ثم افتحها بالمفتاح نفسه.",
        data: null,
      },
      { status: 403 }
    );
  }

  const given = request.nextUrl.searchParams.get("k") ?? "";
  if (given !== expected) {
    return NextResponse.json(
      { code: 4030, message: "مفتاح غير صحيح", data: null },
      { status: 403 }
    );
  }

  return NextResponse.json({
    code: 1000,
    message: "ok",
    data: { ...report(), seat: seatInfo() },
  });
}
