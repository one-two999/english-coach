"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Modal, { ModalHead } from "./Modal";
import type { Topic } from "@/lib/topics";

type State = "idle" | "connecting" | "live" | "demo";

export default function LiveSessionModal({
  topic,
  onClose,
}: {
  topic: Topic | null;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const sessionRef = useRef<any>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [state, setState] = useState<State>("idle");
  const [error, setError] = useState("");
  const [silent, setSilent] = useState(false);
  const [text, setText] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [micOk, setMicOk] = useState<boolean | null>(null);
  const [hearing, setHearing] = useState(false);
  const [heard, setHeard] = useState("");
  const [vcState, setVcState] = useState("");

  const open = Boolean(topic);
  const running = state === "live" || state === "demo";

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
    setText("");
    setError("");
    setSilent(false);
    setMuted(false);
    setMicOk(null);
    setHearing(false);
    setHeard("");
    setVcState("");
  }, []);

  useEffect(() => {
    if (!open) teardown();
  }, [open, teardown]);

  useEffect(() => () => void teardown(), [teardown]);

  // الجلسة تبقى حية عند المزوّد لو خرج الزائر بدون إنهاء،
  // وخطة التجربة تسمح بجلسة واحدة فقط — فنغلقها عند مغادرة الصفحة.
  useEffect(() => {
    const bye = () => {
      try {
        sessionRef.current?.stop?.();
      } catch {
        /* الصفحة تُغلق على أي حال */
      }
    };
    window.addEventListener("pagehide", bye);
    window.addEventListener("beforeunload", bye);
    const onHide = () => {
      if (document.visibilityState === "hidden") bye();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", bye);
      window.removeEventListener("beforeunload", bye);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    tickRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => {
      if (tickRef.current) clearInterval(tickRef.current);
      tickRef.current = null;
    };
  }, [running]);

  async function start() {
    if (!topic) return;
    setError("");

    // نطلب إذن الميكروفون هنا مباشرة، داخل ضغطة المستخدم.
    // لو تأخرنا، متصفح الآيفون يرفض الطلب والجلسة تفتح بلا سمع.
    try {
      const probe = await navigator.mediaDevices.getUserMedia({ audio: true });
      probe.getTracks().forEach((t) => t.stop());
      setMicOk(true);
    } catch {
      setMicOk(false);
      setError(
        "لازم تسمح بالميكروفون عشان يسمعك أليكس. اضغط على أيقونة الإعدادات في شريط العنوان واسمح بالميكروفون، ثم جرّب مرة ثانية."
      );
      return;
    }

    setState("connecting");

    try {
      const res = await fetch("/api/v1/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "start", topicId: topic.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        const raw = String(json?.message ?? "");
        if (/sandbox session limit|session limit reached/i.test(raw)) {
          throw new Error(
            "فيه جلسة قديمة لسه مفتوحة عند المزوّد. خطتك تسمح بجلسة وحدة في نفس الوقت، فانتظر دقيقة لين تنتهي بنفسها ثم جرّب."
          );
        }
        throw new Error(raw || "تعذّر فتح الجلسة");
      }

      setSilent(json.data?.hasContext === false);

      if (json.data?.demo || !json.data?.sessionToken) {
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
      session.on(AgentEventsEnum.USER_SPEAK_STARTED, () => setHearing(true));
      session.on(AgentEventsEnum.USER_SPEAK_ENDED, () => setHearing(false));
      session.on(AgentEventsEnum.USER_TRANSCRIPTION, (e: any) => {
        const t = String(e?.text ?? "").trim();
        if (t) setHeard(t);
      });

      await session.start();
      if (videoRef.current) session.attach(videoRef.current);
      setState("live");

      // الـ SDK يبتلع فشل الميكروفون بصمت، فنتأكد بأنفسنا ونعيد المحاولة
      try {
        const vc: any = session.voiceChat;
        const st = String(vc?.state ?? "").toLowerCase();
        if (vc?.start && st !== "active") {
          await vc.start();
        }
        // بعض الإعدادات تحتاج طلب الاستماع صراحة
        try {
          (session as any).startListening?.();
        } catch {
          /* غير مدعومة هنا */
        }
        setVcState(String(vc?.state ?? "?") + (vc?.isMuted ? " (مكتوم)" : ""));
        setMicOk(st !== "inactive" || Boolean(vc?.start));
      } catch {
        setMicOk(false);
      }
    } catch (e) {
      setError((e as Error).message || "فشل الاتصال");
      setState("idle");
    }
  }

  async function speak() {
    const t = text.trim();
    if (!t || !running) return;
    setText("");
    try {
      if (sessionRef.current?.repeat) {
        setSpeaking(true);
        await sessionRef.current.repeat(t);
        setSpeaking(false);
      }
    } catch (e) {
      setError((e as Error).message);
      setSpeaking(false);
    }
  }

  async function toggleMic() {
    const vc = sessionRef.current?.voiceChat;
    if (!vc) return setMuted((m) => !m);
    try {
      muted ? await vc.unmute() : await vc.mute();
      setMuted((m) => !m);
    } catch {
      /* تجاهل */
    }
  }

  if (!topic) return null;

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  return (
    <Modal open={open} onClose={onClose} wide>
      <ModalHead title={topic.label} sub={topic.blurb} onClose={onClose} />

      <div className="space-y-4 px-5 py-5">
        <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-ink ring-1 ring-white/[0.06]">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            className={"h-full w-full object-cover " + (state === "live" ? "block" : "hidden")}
          />

          {running && (
            <>
              <span className="absolute start-3 top-3 flex items-center gap-1.5 rounded-full bg-ink/70 px-2.5 py-1 text-[10.5px] font-medium text-paper backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-champagne" />
                مباشر
              </span>
              <span className="absolute end-3 top-3 rounded-full bg-ink/70 px-2.5 py-1 text-[10.5px] font-light text-mist backdrop-blur">
                {mm}:{ss}
              </span>
            </>
          )}

          {state !== "live" && (
            <div className="absolute inset-0 grid place-items-center p-6 text-center">
              <div>
                <p className="text-[15px] font-medium text-paper">
                  {state === "connecting" ? "جاري فتح الجلسة…" : "جاهز تبدأ؟"}
                </p>
                <p className="mt-1.5 text-[12.5px] font-light leading-relaxed text-mist">
                  اضغط ابدأ، واسمح بالميكروفون لما يطلب منك — بدونه بيتكلم وما يسمعك.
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
                  style={{ height: 6 + ((i * 7) % 14), animationDelay: `${i * 120}ms` }}
                />
              ))}
            </div>
          )}
        </div>

        {running && (
          <div className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] px-3.5 py-2.5">
            <span className="flex items-center gap-2 text-[12.5px] font-light text-mist">
              <span
                className={
                  "h-2 w-2 shrink-0 rounded-full " +
                  (hearing ? "bg-champagne" : "bg-mist/30")
                }
              />
              {hearing ? "يسمعك الآن…" : muted ? "الميكروفون مكتوم" : "في انتظار صوتك"}
            </span>

          </div>
        )}

        {running && heard && (
          <p
            dir="ltr"
            className="rounded-xl border border-white/[0.07] bg-ink-3/60 px-3.5 py-2.5 text-left text-[13px] font-light leading-relaxed text-mist"
          >
            {heard}
          </p>
        )}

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

        {running && (
          <div className="flex gap-2">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && speak()}
              placeholder="أو اكتب بدل ما تتكلم…"
              className="min-w-0 flex-1 rounded-xl border border-white/10 bg-ink-3 px-3.5 py-2.5 text-[14px] font-light text-paper outline-none transition placeholder:text-mist/50 focus:border-champagne/40"
            />
            <button
              onClick={speak}
              disabled={!text.trim()}
              className="shrink-0 rounded-xl bg-champagne px-5 py-2.5 text-[13.5px] font-semibold text-ink transition hover:bg-[#f0d6b4] disabled:opacity-30"
            >
              انطق
            </button>
          </div>
        )}

        {running && micOk === false && (
          <p className="rounded-xl border border-red-400/20 bg-red-400/[0.07] px-3.5 py-2.5 text-[12.5px] font-light leading-relaxed text-red-300">
            الميكروفون ما اشتغل، فأليكس يتكلم وما يسمعك. اكتب له في الخانة
            تحت، أو أعد فتح الجلسة واسمح بالميكروفون.
          </p>
        )}

        {error && (
          <p className="rounded-xl border border-red-400/20 bg-red-400/[0.07] px-3.5 py-2.5 text-[12.5px] font-light text-red-300">
            {error}
          </p>
        )}

        {silent && running && (
          <p className="rounded-xl border border-champagne/15 bg-champagne/[0.04] px-3.5 py-2.5 text-[12px] font-light leading-relaxed text-champagne/90">
            الوجه يبث لكنه بدون شخصية تحاوره. جرّب موضوعاً آخر أو أعد فتح
            الجلسة.
          </p>
        )}
      </div>
    </Modal>
  );
}
