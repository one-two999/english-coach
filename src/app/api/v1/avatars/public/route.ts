import { NextResponse } from "next/server";
import { PRESET_AVATARS } from "@/lib/avatars";
import type { Avatar } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const API_URL = "https://api.liveavatar.com";

const GRADS = [
  "linear-gradient(135deg,#fbcfe8,#a78bfa)",
  "linear-gradient(135deg,#bfdbfe,#3b82f6)",
  "linear-gradient(135deg,#bbf7d0,#10b981)",
  "linear-gradient(135deg,#fed7aa,#fb923c)",
  "linear-gradient(135deg,#ddd6fe,#6366f1)",
  "linear-gradient(135deg,#99f6e4,#14b8a6)",
  "linear-gradient(135deg,#fef08a,#eab308)",
  "linear-gradient(135deg,#fecaca,#ef4444)",
];

const str = (...xs: unknown[]) => {
  for (const x of xs) if (typeof x === "string" && x.trim()) return x.trim();
  return "";
};

/** يبحث عن أول مصفوفة كائنات داخل الرد، مهما كان اسم حقلها */
function findList(raw: unknown): Record<string, unknown>[] {
  if (Array.isArray(raw)) return raw as Record<string, unknown>[];
  if (!raw || typeof raw !== "object") return [];

  const seen = new Set<unknown>();
  const queue: unknown[] = [raw];

  while (queue.length) {
    const node = queue.shift();
    if (!node || typeof node !== "object" || seen.has(node)) continue;
    seen.add(node);

    for (const value of Object.values(node as Record<string, unknown>)) {
      if (
        Array.isArray(value) &&
        value.length &&
        typeof value[0] === "object" &&
        value[0] !== null
      ) {
        return value as Record<string, unknown>[];
      }
      if (value && typeof value === "object") queue.push(value);
    }
  }
  return [];
}

/**
 * GET /api/v1/avatars/public
 * مع AVATAR_API_KEY: أفاتارات حقيقية. بدونه: قائمة تجريبية بنفس الشكل.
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
        const list = findList(raw);

        // نجمع الأوضاع تحت اسم الشخصية الواحدة
        const byName = new Map<string, Avatar>();

        list.forEach((item, i) => {
          const id = str(item.avatar_id, item.id, item.avatarId) || `a-${i}`;
          const full = str(item.name, item.avatar_name, item.title) || `Avatar ${i + 1}`;
          const image = str(
            item.preview_image_url,
            item.preview_url,
            item.thumbnail_url,
            item.image_url,
            item.image
          );

          // "Emma (Friendly)" -> الشخصية Emma، الوضع Friendly
          const m = full.match(/^(.*?)\s*[([]\s*([^)\]]+)\s*[)\]]\s*$/);
          const person = (m ? m[1] : full).trim() || full;
          const poseLabel = (m ? m[2] : str(item.pose_name, item.pose) || "Default").trim();

          const existing = byName.get(person);
          const pose = { id, label: poseLabel, image: image || undefined };

          if (existing) {
            existing.poses.push(pose);
          } else {
            byName.set(person, {
              id,
              name: person,
              gradient: GRADS[byName.size % GRADS.length],
              poses: [pose],
            });
          }
        });

        const avatars = Array.from(byName.values());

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
