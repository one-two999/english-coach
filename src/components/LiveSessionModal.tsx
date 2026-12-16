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
  const [seconds, setSeconds] = useState(0);
  const [hearing, setHearing] = useState(false);
  const [heard, setHeard] = useState("");
  const [listening, setListening] = useState(false);
  const [sttReady, setSttReady] = useState(false);
  const recRef = useRef<any>(null);
  const [log, setLog] = useState<string>("");

  useEffect(() => {
    const SR =
      typeof window !== "undefined"
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null;
    setSttReady(Boolean(SR));
  }, []);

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
    setHearing(false);
    setHeard("");
    setListening(false);
    try {
      recRef.current?.abort?.();
    } catch {
      /* انتهى */
    }
    recRef.current = null;
    setLog("");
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
        // لا نفتح ميكروفون البث إطلاقاً: على الآيفون يحجزه عن المتصفح،
        // ونحن نعتمد على التعرّف داخل متصفح الزائر.
        voiceChat: { autoStart: false, defaultMuted: true },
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

    } catch (e) {
      setError((e as Error).message || "فشل الاتصال");
      setState("idle");
    }
  }

  /** يرسل النص ليرد عليه أليكس — وليس ليردده حرفياً */
  const send = useCallback((raw: string) => {
    const t = raw.trim();
    if (!t) return;
    setHeard(t);
    try {
      const s: any = sessionRef.current;
      if (s?.message) s.message(t);
      else if (s?.repeat) s.repeat(t);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  function speak() {
    if (!running) return;
    const t = text.trim();
    if (!t) return;
    setText("");
    send(t);
  }

  /** يسمعك عبر متصفحك ويرسل كلامك لأليكس */
  function toggleListen() {
    const note = (m: string) =>
      setLog((p) => (p ? p + " ← " : "") + m);

    if (listening) {
      try {
        recRef.current?.stop?.();
      } catch {
        /* تم */
      }
      setListening(false);
      return;
    }

    setLog("");
    const SR =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      note("لا يوجد SpeechRecognition");
      setError("متصفحك ما يدعم التعرّف على الكلام. اكتب في الخانة تحت.");
      return;
    }
    note("وُجد المحرك");

    const rec = new SR();
    rec.lang = "en-US";
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    let finalText = "";

    rec.onstart = () => {
      note("بدأ");
      setListening(true);
      setHearing(true);
      setError("");
    };
    rec.onresult = (ev: any) => {
      let interim = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const r = ev.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interim += r[0].transcript;
      }
      setHeard((finalText + " " + interim).trim());
    };
    rec.onerror = (ev: any) => {
      note("خطأ: " + String(ev?.error ?? "?"));
      setListening(false);
      setHearing(false);
      if (ev?.error === "not-allowed") {
        setError("ما سمحت بالميكروفون. اسمح به من إعدادات الموقع وجرّب.");
      } else if (ev?.error !== "aborted" && ev?.error !== "no-speech") {
        setError("ما قدرت أسمعك. جرّب مرة ثانية أو اكتب في الخانة.");
      }
    };
    rec.onend = () => {
      note("انتهى");
      setListening(false);
      setHearing(false);
      if (finalText.trim()) send(finalText);
    };

    recRef.current = rec;
    try {
      note("أطلب التشغيل");
      rec.start();
      note("أُرسل الطلب");
    } catch (e) {
      note("رُفض: " + ((e as Error)?.name || "?"));
      setError(
        "تعذّر تشغيل الاستماع: " +
          ((e as Error)?.message || "غير معروف") +
          ". جرّب مرة ثانية أو اكتب في الخانة."
      );
      setListening(false);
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

        {running && sttReady && (
          <button
            onClick={toggleListen}
            className={
              "flex w-full items-center justify-center gap-2.5 rounded-xl py-3.5 text-[14.5px] font-semibold transition " +
              (listening
                ? "bg-champagne/15 text-champagne ring-1 ring-champagne/40"
                : "bg-champagne text-ink hover:bg-[#f0d6b4]")
            }
          >
            <span
              className={
                "h-2.5 w-2.5 rounded-full " +
                (listening ? "animate-pulse bg-champagne" : "bg-ink/40")
              }
            />
            {listening ? "يسمعك… اضغط لما تخلص" : "اضغط وتكلم"}
          </button>
        )}

        {running && log && (
          <p
            dir="rtl"
            className="rounded-xl border border-white/[0.07] bg-ink-3/60 px-3.5 py-2.5 text-[11.5px] font-light leading-relaxed text-mist"
          >
            {log}
          </p>
        )}

        {running && !sttReady && (
          <p className="rounded-xl border border-champagne/15 bg-champagne/[0.04] px-3.5 py-2.5 text-[12px] font-light leading-relaxed text-champagne/90">
            متصفحك ما يدعم الاستماع. اكتب في الخانة تحت وأليكس بيرد عليك.
          </p>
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
          <button
            onClick={teardown}
            className="w-full rounded-xl bg-white/[0.06] py-3 text-[13.5px] font-medium text-paper transition hover:bg-white/10"
          >
            إنهاء الجلسة
          </button>
        )}

        {running && (
          <div className="flex gap-2">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && speak()}
              placeholder="أو اكتب له…"
              className="min-w-0 flex-1 rounded-xl border border-white/10 bg-ink-3 px-3.5 py-2.5 text-[14px] font-light text-paper outline-none transition placeholder:text-mist/50 focus:border-champagne/40"
            />
            <button
              onClick={speak}
              disabled={!text.trim()}
              className="shrink-0 rounded-xl bg-champagne px-5 py-2.5 text-[13.5px] font-semibold text-ink transition hover:bg-[#f0d6b4] disabled:opacity-30"
            >
              أرسل
            </button>
          </div>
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
