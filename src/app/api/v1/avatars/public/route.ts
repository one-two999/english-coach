import { NextResponse } from "next/server";
import { PRESET_AVATARS } from "@/lib/avatars";
import type { Avatar } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const API_URL = "https://api.liveavatar.com";

/**
 * GET /api/v1/avatars/public
 *
 * مع AVATAR_API_KEY: يجلب الأفاتارات الحقيقية من المزوّد.
 * بدونه: يرجّع القائمة التجريبية بنفس الشكل تماماً.
 */
export async function GET() {
  const key = process.env.AVATAR_API_KEY;

  if (key) {
    try {
      const res = await fetch(`${API_URL}/v1/avatars/public`, {
        headers: { "X-API-KEY": key, accept: "application/json" },
        cache: "no-store",
      });

      if (res.ok) {
        const raw = await res.json();
        const list: unknown[] =
          raw?.data?.avatars ?? raw?.data ?? (Array.isArray(raw) ? raw : []);

        const avatars: Avatar[] = list.map((item, i) => {
          const a = item as Record<string, unknown>;
          const id = String(a.avatar_id ?? a.id ?? `avatar-${i}`);
          const name = String(a.name ?? a.avatar_name ?? `Avatar ${i + 1}`);
          const rawPoses = Array.isArray(a.poses) ? a.poses : null;

          return {
            id,
            name,
            gradient: "linear-gradient(135deg,#e2e8f0,#94a3b8)",
            poses: rawPoses
              ? rawPoses.map((p, j) => {
                  const po = p as Record<string, unknown>;
                  return {
                    id: String(po.pose_id ?? po.id ?? `${id}-p${j + 1}`),
                    label: String(po.name ?? `Pose ${j + 1}`),
                    image:
                      typeof po.preview_image_url === "string"
                        ? po.preview_image_url
                        : undefined,
                  };
                })
              : [
                  {
                    id,
                    label: "Pose 1",
                    image:
                      typeof a.preview_image_url === "string"
                        ? a.preview_image_url
                        : undefined,
                  },
                ],
          };
        });

        if (avatars.length) {
          return NextResponse.json({
            code: 1000,
            message: "ok",
            data: { total: avatars.length, source: "live", avatars },
          });
        }
      }
    } catch {
      /* نسقط على الوضع التجريبي */
    }
  }

  return NextResponse.json({
    code: 1000,
    message: "ok",
    data: {
      total: PRESET_AVATARS.length,
      source: "demo",
      avatars: PRESET_AVATARS,
    },
  });
}
