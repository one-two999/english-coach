import { NextRequest, NextResponse } from "next/server";
import { rateLimit, visitorKey } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CHECKS_PER_MINUTE = 25;

/**
 * POST /api/v1/coach  { sentence }
 * يرجّع تصحيحاً واحداً مفيداً أو لا شيء.
 * بدون ANTHROPIC_API_KEY يرجّع disabled والواجهة تخفي اللوحة.
 */
export async function POST(request: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return NextResponse.json({ fix: null, disabled: true });

  const gate = rateLimit(`coach:${visitorKey(request)}`, CHECKS_PER_MINUTE, 60_000);
  if (!gate.ok) return NextResponse.json({ fix: null });

  let sentence = "";
  try {
    const body = await request.json();
    sentence = typeof body?.sentence === "string" ? body.sentence.trim() : "";
  } catch {
    return NextResponse.json({ fix: null });
  }

  if (sentence.length < 8 || sentence.split(/\s+/).length < 3) {
    return NextResponse.json({ fix: null });
  }

  const prompt =
    "You check one spoken sentence from an Arabic-speaking English learner.\n" +
    "Find the single most useful grammar, word-choice or word-order mistake.\n" +
    "Ignore spelling, punctuation and capitalisation — this came from speech recognition.\n" +
    "If the sentence is fine in natural spoken English, return nulls. Never invent a mistake.\n\n" +
    "Sentence: " +
    JSON.stringify(sentence) +
    "\n\nAnswer ONLY with JSON: " +
    '{"wrong":"their exact wrong phrase, or null","right":"the corrected phrase, or null",' +
    '"why":"one short explanation in ARABIC, or null"}';

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5",
        max_tokens: 300,
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!res.ok) return NextResponse.json({ fix: null });

    const data = await res.json();
    const raw: string = data?.content?.[0]?.text ?? "";
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return NextResponse.json({ fix: null });

    const parsed = JSON.parse(match[0]);
    const wrong = typeof parsed.wrong === "string" ? parsed.wrong.trim() : "";
    const right = typeof parsed.right === "string" ? parsed.right.trim() : "";
    if (!wrong || !right || wrong.toLowerCase() === right.toLowerCase()) {
      return NextResponse.json({ fix: null });
    }

    return NextResponse.json({
      fix: {
        wrong,
        right,
        why: typeof parsed.why === "string" ? parsed.why.trim() : "",
      },
    });
  } catch {
    return NextResponse.json({ fix: null });
  }
}
