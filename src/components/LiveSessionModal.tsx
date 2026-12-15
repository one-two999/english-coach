"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Modal, { ModalHead } from "./Modal";
import type { Avatar } from "@/lib/types";

type Line = { who: "me" | "avatar"; text: string };

export default function LiveSessionModal({
  avatar,
  onClose,
}: {
  avatar: Avatar | null;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const sessionRef = useRef<any>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [pose, setPose] = useState(0);
  const [state, setState] = useState<"idle" | "connecting" | "live" | "demo">("idle");
  const [demo, setDemo] = useState(false);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [silent, setSilent] = useState(false);
  const [sandboxFace, setSandboxFace] = useState(false);

  const open = Boolean(avatar);

  /* ---------- إنهاء الجلسة وتنظيف كل شيء ---------- */
  const teardown = useCallback(async () => {
    if (tickRef.current) {
      clearInterval(tickRef.current);
      tickRef.current = null;
    }
    try {
      await sessionRef.current?.stop?.();
    } catch {
      /* انتهت */
    }
    sessionRef.current = null;
    setState("idle");
    setSpeaking(false);
    setSeconds(0);
    setLines([]);
    setText("");
    setError("");
    setPose(0);
  }, []);

  useEffect(() => {
    if (!open) teardown();
  }, [open, teardown]);

  useEffect(() => () => void teardown(), [teardown]);

  /* ---------- عدّاد الدقائق ---------- */
  useEffect(() => {
    if (state !== "live" && state !== "demo") return;
    tickRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => {
      if (tickRef.current) clearInterval(tickRef.current);
      tickRef.current = null;
    };
  }, [state]);

  /* ---------- بدء الجلسة ---------- */
  async function start() {
    if (!avatar) return;
    setError("");
    setState("connecting");

    try {
      const res = await fetch("/api/v1/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "start",
          avatarId: avatar.id,
          poseId: avatar.poses[pose]?.id,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || "تعذّر فتح الجلسة");

      setSilent(json.data?.hasContext === false);
      setSandboxFace(json.data?.sandbox === true);

      if (json.data?.demo || !json.data?.sessionToken) {
        setDemo(true);
        setState("demo");
        return;
      }

      const sdk = await import("@heygen/liveavatar-web-sdk");
      const { LiveAvatarSession, SessionEvent, SessionState, AgentEventsEnum } = sdk;

      const session = new LiveAvatarSession(json.data.sessionToken, {
        apiUrl: "https://api.liveavatar.com",
        autoKeepAlive: true,
      } as any);
      sessionRef.current = session;

      session.on(SessionEvent.SESSION_STREAM_READY, () => {
        if (videoRef.current) session.attach(videoRef.current);
        setState("live");
      });
      session.on(SessionEvent.SESSION_STATE_CHANGED, (s: any) => {
        if (s === SessionState.DISCONNECTED) setState("idle");
      });
      session.on(AgentEventsEnum.AVATAR_SPEAK_STARTED, () => setSpeaking(true));
      session.on(AgentEventsEnum.AVATAR_SPEAK_ENDED, () => setSpeaking(false));
      session.on(AgentEventsEnum.USER_TRANSCRIPTION, (e: any) =>
        setLines((p) => [...p, { who: "me", text: String(e?.text ?? "") }])
      );
      session.on(AgentEventsEnum.AVATAR_TRANSCRIPTION, (e: any) =>
        setLines((p) => [...p, { who: "avatar", text: String(e?.text ?? "") }])
      );

      await session.start();
      if (videoRef.current) session.attach(videoRef.current);
      setDemo(false);
      setState("live");
    } catch (e) {
      setError((e as Error).message || "فشل الاتصال");
      setState("idle");
    }
  }

  /* ---------- إنطاق نص ---------- */
  async function speak() {
    const t = text.trim();
    if (!t) return;

    setLines((p) => [...p, { who: "me", text: t }]);
    setText("");

    try {
      const res = await fetch("/api/v1/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "speak", text: t }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || "تعذّر الإرسال");

      if (sessionRef.current?.repeat) {
        setSpeaking(true);
        await sessionRef.current.repeat(t);
        setSpeaking(false);
      } else {
        // وضع تجريبي: نحاكي النطق
        setSpeaking(true);
        setLines((p) => [...p, { who: "avatar", text: t }]);
        setTimeout(() => setSpeaking(false), Math.min(4000, 400 + t.length * 55));
      }
    } catch (e) {
      setError((e as Error).message);
      setSpeaking(false);
    }
  }

  async function toggleMic() {
    const vc = sessionRef.current?.voiceChat;
    if (!vc) {
      setMuted((m) => !m);
      return;
    }
    try {
      muted ? await vc.unmute() : await vc.mute();
      setMuted((m) => !m);
    } catch {
      /* تجاهل */
    }
  }

  if (!avatar) return null;

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  const running = state === "live" || state === "demo";
  const poseImg = avatar.poses[pose]?.image;

  return (
    <Modal open={open} onClose={onClose} wide>
      <ModalHead
        title={avatar.name}
        sub={
          avatar.poses.length > 1
            ? `${avatar.poses.length} أوضاع`
            : "جلسة صوتية مباشرة"
        }
        onClose={onClose}
      />

      <div className="space-y-4 px-5 py-5">
        {/* ---- شاشة البث ---- */}
        <div
          className="relative aspect-video w-full overflow-hidden rounded-2xl bg-ink ring-1 ring-white/[0.06]"
          style={
            !running || demo
              ? poseImg
                ? { backgroundImage: `url(${poseImg})`, backgroundSize: "cover", backgroundPosition: "center" }
                : { background: avatar.gradient }
              : undefined
          }
        >
          <video
            ref={videoRef}
            autoPlay
            playsInline
            className={
              "h-full w-full object-cover " +
              (state === "live" && !demo ? "block" : "hidden")
            }
          />

          {running && (
            <span className="absolute start-3 top-3 flex items-center gap-1.5 rounded-full bg-ink/70 px-2.5 py-1 text-[10.5px] font-medium text-paper backdrop-blur">
              <span
                className={
                  "h-1.5 w-1.5 rounded-full " +
                  (demo ? "bg-champagne/60" : "bg-champagne")
                }
              />
              {demo ? "تجريبي" : "مباشر"}
            </span>
          )}

          {running && (
            <span className="absolute end-3 top-3 rounded-full bg-ink/70 px-2.5 py-1 text-[10.5px] font-light text-mist backdrop-blur">
              {mm}:{ss}
            </span>
          )}

          {!running && (
            <div className="absolute inset-0 grid place-items-center bg-ink/55 p-6 text-center">
              <div>
                <p className="text-[15px] font-medium text-paper">
                  {state === "connecting" ? "جاري فتح الجلسة…" : "جاهز للبدء"}
                </p>
                <p className="mt-1.5 text-[12.5px] font-light text-mist">
                  اضغط «ابدأ الجلسة» ثم اكتب أو تكلم
                </p>
              </div>
            </div>
          )}

          {speaking && (
            <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-end gap-1 rounded-full bg-ink/70 px-3 py-2 backdrop-blur">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className="w-1 animate-pulse rounded-full bg-champagne"
                  style={{
                    height: 6 + ((i * 7) % 14),
                    animationDelay: `${i * 120}ms`,
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {/* ---- اختيار الوضع ---- */}
        {avatar.poses.length > 1 && (
          <div className="flex items-center gap-2">
            <label className="shrink-0 text-[12.5px] font-light text-mist">
              الوضع
            </label>
            <select
              value={pose}
              onChange={(e) => setPose(Number(e.target.value))}
              className="flex-1 rounded-xl border border-white/10 bg-ink-3 px-3 py-2.5 text-[13.5px] font-light text-paper outline-none focus:border-champagne/40"
            >
              {avatar.poses.map((p, i) => (
                <option key={p.id} value={i}>
                  Pose #{i + 1} — {p.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* ---- أزرار الجلسة ---- */}
        {!running ? (
          <button
            onClick={start}
            disabled={state === "connecting"}
            className="w-full rounded-xl bg-champagne py-3.5 text-[14.5px] font-semibold text-ink transition hover:bg-[#f0d6b4] disabled:opacity-40"
          >
            {state === "connecting" ? "جاري الاتصال…" : "ابدأ الجلسة"}
          </button>
        ) : (
          <div className="flex gap-2">
            <button
              onClick={toggleMic}
              className="flex-1 rounded-xl border border-white/10 py-3 text-[13.5px] font-medium text-paper transition hover:bg-white/[0.04]"
            >
              {muted ? "تشغيل الميكروفون" : "كتم الميكروفون"}
            </button>
            <button
              onClick={teardown}
              className="flex-1 rounded-xl bg-white/[0.06] py-3 text-[13.5px] font-medium text-paper transition hover:bg-white/10"
            >
              إنهاء
            </button>
          </div>
        )}

        {/* ---- إدخال النص ---- */}
        <div className="flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && running && speak()}
            placeholder="اكتب نصاً عربي أو إنجليزي…"
            disabled={!running}
            className="min-w-0 flex-1 rounded-xl border border-white/10 bg-ink-3 px-3.5 py-2.5 text-[14px] font-light text-paper outline-none transition placeholder:text-mist/50 focus:border-champagne/40 disabled:opacity-50"
          />
          <button
            onClick={speak}
            disabled={!running || !text.trim()}
            className="shrink-0 rounded-xl bg-champagne px-5 py-2.5 text-[13.5px] font-semibold text-ink transition hover:bg-[#f0d6b4] disabled:opacity-30"
          >
            Speak
          </button>
        </div>

        {error && (
          <p className="rounded-xl border border-red-400/20 bg-red-400/[0.07] px-3.5 py-2.5 text-[12.5px] font-light text-red-300">
            {error}
          </p>
        )}

        {sandboxFace && running && (
          <p className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5 text-[12px] font-light leading-relaxed text-mist">
            الوجه الظاهر هو وجه التجربة المجاني، مو الوجه اللي اخترته — عشان
            الجلسات تبقى بدون تكلفة. الصوت والمحادثة شغّالة عادي.
          </p>
        )}

        {silent && running && !demo && (
          <p className="rounded-xl border border-champagne/15 bg-champagne/[0.04] px-3.5 py-2.5 text-[12px] font-light leading-relaxed text-champagne/90">
            الوجه يبث لكنه بدون شخصية تحاوره، فما بيرد عليك. تعذّر إنشاء
            الـ context تلقائياً — أنشئه من لوحة المزوّد وضع معرّفه في
            المتغير <span className="text-champagne">AVATAR_CONTEXT_ID</span>.
          </p>
        )}

        {demo && running && (
          <p className="rounded-xl border border-champagne/15 bg-champagne/[0.04] px-3.5 py-2.5 text-[12px] font-light leading-relaxed text-champagne/90">
            وضع تجريبي — الواجهة كاملة بدون بث حقيقي. أضف{" "}
            <span className="text-champagne">AVATAR_API_KEY</span> في
            Vercel ويتحول لوجه حي.
          </p>
        )}

        {/* ---- سجل المحادثة ---- */}
        {lines.length > 0 && (
          <div className="thin max-h-48 space-y-2 overflow-y-auto rounded-2xl bg-ink/60 p-3 ring-1 ring-white/[0.05]">
            {lines.map((l, i) => (
              <div
                key={i}
                dir="auto"
                className={
                  "max-w-[88%] rounded-xl px-3 py-2 text-[13.5px] leading-relaxed " +
                  (l.who === "me"
                    ? "ms-auto bg-champagne/90 text-ink"
                    : "me-auto bg-ink-3 text-paper")
                }
              >
                {l.text}
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
