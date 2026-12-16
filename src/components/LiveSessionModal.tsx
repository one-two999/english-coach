"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { addSession, humanMinutes } from "@/lib/progress";
import Modal, { ModalHead } from "./Modal";
import type { Topic } from "@/lib/topics";

type State = "idle" | "waiting" | "connecting" | "live" | "demo";

/** أطول وقت للمقعد — يطابق SEAT_MAX_MS في src/lib/seat.ts.
 *  الوقت الفعلي يجي من الخادم لأنه يتغيّر حسب الزحام. */
const SEAT_SECONDS = 6 * 60;

/** يحوّل رسائل المزوّد الإنجليزية إلى عربي مفهوم */
function arabicError(raw: string): string {
  const t = String(raw ?? "").trim();
  if (!t) return "تعذّر فتح الجلسة. جرّب مرة ثانية.";
  if (/sandbox session limit|session limit reached|1 sandbox session/i.test(t))
    return "فيه جلسة قديمة لسه مفتوحة. انتظر دقيقة وجرّب، أو أقفل التبويبات الثانية للموقع.";
  if (/no credits|insufficient credit/i.test(t))
    return "رصيد المزوّد خلص. راجع لوحة LiveAvatar.";
  if (/rate limit|too many/i.test(t))
    return "طلبات كثيرة بسرعة. خذ نفَساً وجرّب بعد شوي.";
  if (/unauthorized|invalid api key|forbidden/i.test(t))
    return "مفتاح المزوّد غير صالح. حدّثه في إعدادات Vercel.";
  return t;
}

/** معرّف ثابت للزائر داخل هذا المتصفح، يحجز له مكانه في الصف */
function visitorId(): string {
  const KEY = "tklm.seat.id";
  try {
    const found = localStorage.getItem(KEY);
    if (found) return found;
    const made = Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem(KEY, made);
    return made;
  } catch {
    return Math.random().toString(36).slice(2);
  }
}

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
  const beatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const queueRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idRef = useRef<string>("");
  const leftRef = useRef(false);
  /** كم مرة جدّدنا جلسة المزوّد داخل نفس المقعد */
  const renewRef = useRef(0);
  /** معرّف جلسة المزوّد الحالية — نمرّره للتالية لتبني منه ذاكرة */
  const lastSessionRef = useRef<string>("");
  /** نص الحوار، نبني منه شخصية تكمل بعد التقطيع */
  const linesRef = useRef<{ who: "user" | "alex"; text: string }[]>([]);
  /** آخر إطار من الفيديو، نعرضه أثناء التجديد بدل الشاشة السوداء */
  const freezeRef = useRef<HTMLCanvasElement | null>(null);
  /** هل التجديد جارٍ الآن — يمنع تجديدين في نفس اللحظة */
  const renewingRef = useRef(false);
  /** آخر وقت متبقٍ، يقرأه معالج الانقطاع بدون ما يعيد بناء الجلسة */
  const leftRef2 = useRef(SEAT_SECONDS);

  const [state, setState] = useState<State>("idle");
  const [error, setError] = useState("");
  const [silent, setSilent] = useState(false);
  const [text, setText] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [hearing, setHearing] = useState(false);
  const [heard, setHeard] = useState("");
  const [muted, setMuted] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [left, setLeft] = useState(SEAT_SECONDS);
  const [waiting, setWaiting] = useState(0);
  const [shrunk, setShrunk] = useState(false);
  const [place, setPlace] = useState(0);
  const [wait, setWait] = useState(0);
  const [ended, setEnded] = useState(false);
  const [renewing, setRenewing] = useState(false);
  const [remembered, setRemembered] = useState(false);
  /** إشارة قصيرة بعد كل جولة: هل أليكس يتذكر اللي قبلها */
  const [resumeNote, setResumeNote] = useState<"" | "ok" | "fail">("");
  /** تقدّم الزائر بعد ما تنتهي جلسته */
  const [done, setDone] = useState<ReturnType<typeof addSession> | null>(null);
  /** آخر جملة قالها أليكس — تظهر مكتوبة تحت الفيديو */
  const [said, setSaid] = useState("");
  /** جملك في الجولة الحالية، تُعرض في الوقفة */
  const [roundLines, setRoundLines] = useState<string[]>([]);

  const open = Boolean(topic);
  const running = state === "live" || state === "demo";
  leftRef2.current = left;

  /** يبلّغ السيرفر أن المقعد صار فاضياً ليدخل اللي بعده فوراً */
  const leaveSeat = useCallback(() => {
    const id = idRef.current;
    if (!id || leftRef.current) return;
    leftRef.current = true;
    const payload = JSON.stringify({ action: "leave", id });
    try {
      // sendBeacon يصل حتى لو أُغلقت الصفحة في نفس اللحظة
      if (navigator.sendBeacon) {
        navigator.sendBeacon("/api/v1/seat", new Blob([payload], { type: "application/json" }));
        return;
      }
    } catch {
      /* نكمل بالطريقة العادية */
    }
    fetch("/api/v1/seat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  }, []);

  const teardown = useCallback(async () => {
    for (const r of [tickRef, beatRef]) {
      if (r.current) {
        clearInterval(r.current);
        r.current = null;
      }
    }
    if (queueRef.current) {
      clearTimeout(queueRef.current);
      queueRef.current = null;
    }
    leaveSeat();
    try {
      await sessionRef.current?.stop?.();
    } catch {
      /* انتهت */
    }
    sessionRef.current = null;
    setState("idle");
    setSpeaking(false);
    setHearing(false);
    setHeard("");
    setSeconds(0);
    setText("");
    setError("");
    setSilent(false);
    setMuted(false);
    setPlace(0);
    setWait(0);
    setRenewing(false);
    setRemembered(false);
    setSaid("");
    setRoundLines([]);
    setResumeNote("");
    setWaiting(0);
    setShrunk(false);
    renewRef.current = 0;
    renewingRef.current = false;
    linesRef.current = [];
  }, [leaveSeat]);

  useEffect(() => {
    if (!open) teardown();
  }, [open, teardown]);

  useEffect(() => () => void teardown(), [teardown]);

  // نغلق الجلسة عند إغلاق الصفحة فقط — لا عند تبديل التطبيقات،
  // لأن حدث pagehide على الآيفون يُطلق مع كل خروج مؤقت ويقطع المحادثة.
  useEffect(() => {
    const bye = () => {
      try {
        sessionRef.current?.stop?.();
      } catch {
        /* الصفحة تُغلق على أي حال */
      }
      leaveSeat();
    };
    window.addEventListener("beforeunload", bye);
    return () => window.removeEventListener("beforeunload", bye);
  }, [leaveSeat]);

  useEffect(() => {
    if (!running) return;
    tickRef.current = setInterval(() => {
      setSeconds((s) => s + 1);
      setLeft((l) => Math.max(0, l - 1));
    }, 1000);
    // نبضة تقول للسيرفر إن المقعد لا يزال مستعملاً
    beatRef.current = setInterval(() => {
      fetch("/api/v1/seat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "beat", id: idRef.current }),
      })
        .then((r) => r.json())
        .then((j) => {
          const d = j?.data;
          if (d?.status !== "mine") return;
          const n = Number(d.secondsLeft);
          if (!Number.isFinite(n)) return;
          // الخادم ينقص المدة لما يجي ناس — ننبّه بدل ما ينتهي فجأة
          setLeft((prev) => {
            if (n < prev - 12) setShrunk(true);
            return n;
          });
          setWaiting(Number(d.waiting) || 0);
        })
        .catch(() => {});
    }, 10_000);
    return () => {
      for (const r of [tickRef, beatRef]) {
        if (r.current) clearInterval(r.current);
        r.current = null;
      }
    };
  }, [running]);

  // المقعد مشترك، فننهي الجلسة تلقائياً عند انتهاء وقتها
  useEffect(() => {
    if (!running || left > 0) return;
    setEnded(true);
    setDone(addSession(seconds));
    void teardown();
  }, [running, left, seconds, teardown]);

  /**
   * يلتقط آخر إطار ظاهر من الفيديو.
   *
   * لحظة التجديد تنطفئ الصورة تماماً وتبان كأن الجلسة انتهت. فنرسم
   * آخر إطار على لوحة ونعرضه مكانها — يصير وقفة قصيرة لأليكس بدل
   * شاشة سوداء.
   */
  const freeze = useCallback(() => {
    const v = videoRef.current;
    const c = freezeRef.current;
    if (!v || !c || !v.videoWidth) return;
    try {
      c.width = v.videoWidth;
      c.height = v.videoHeight;
      c.getContext("2d")?.drawImage(v, 0, 0, c.width, c.height);
    } catch {
      /* الصورة محمية أو غير جاهزة */
    }
  }, []);

  /** يعيد تشغيل الفيديو ويرفع صوته — الآيفون يكتمه عند فتح الميكروفون */
  const revive = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    try {
      v.muted = false;
      v.volume = 1;
      const p = v.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch {
      /* تجاهل */
    }
  }, []);

  /** يطلب المقعد. يرجّع true إذا صار لنا، أو false ودخلنا الصف */
  const takeSeat = useCallback(async (): Promise<boolean> => {
    if (!idRef.current) idRef.current = visitorId();
    leftRef.current = false;

    const res = await fetch("/api/v1/seat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "join", id: idRef.current }),
    });
    const json = await res.json();
    const seat = json?.data;

    if (seat?.status === "mine") {
      const n = Number(seat.secondsLeft);
      if (Number.isFinite(n)) setLeft(n);
      setWaiting(Number(seat.waiting) || 0);
      return true;
    }

    if (seat?.status === "full") {
      throw new Error("الصف ممتلئ الحين. جرّب بعد عشر دقائق.");
    }

    setPlace(seat?.position ?? 1);
    setWait(seat?.waitSeconds ?? 0);
    setState("waiting");
    return false;
  }, []);

  /**
   * يفتح البث فعلياً — يُستدعى بعد ما يصير المقعد لنا.
   *
   * جلسة المزوّد في وضع sandbox تنقطع كل دقيقتين تقريباً. فبدل ما
   * تنتهي محادثة الزائر، نفتح له جلسة جديدة فوراً ونكمل داخل نفس
   * المقعد. أليكس ما يتذكر اللي قبل التجديد — الجلسات معزولة.
   */
  const connect = useCallback(async function open(isRenewal = false): Promise<void> {
    if (!topic) return;

    if (isRenewal) {
      freeze();
      try {
        await sessionRef.current?.stop?.();
      } catch {
        /* انتهت أصلاً */
      }
      sessionRef.current = null;
    } else {
      setState("connecting");
    }

    const sentLines_ = isRenewal ? linesRef.current.slice(-12) : [];

    const res = await fetch("/api/v1/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "start",
        topicId: topic.id,
        id: idRef.current,
        // عند التجديد فقط: اربط الجلسة الجديدة بذاكرة السابقة،
        // وابعث الحوار ليكمل أليكس من حيث وقف
        prevSessionId: isRenewal ? lastSessionRef.current : "",
        recap: isRenewal ? sentLines_ : [],
      }),
    });
    const json = await res.json();

    if (!res.ok) {
      throw new Error(arabicError(String(json?.message ?? "")));
    }

    setSilent(json.data?.hasContext === false);
    lastSessionRef.current = String(json.data?.sessionId ?? "");
    if (isRenewal) {
      const kept = Boolean(json.data?.recapUsed);
      setRemembered(kept);
      setResumeNote(kept ? "ok" : "fail");
      setTimeout(() => setResumeNote(""), 6000);
    }

    if (json.data?.demo || !json.data?.sessionToken) {
      setState("demo");
      return;
    }

    const sdk = await import("@heygen/liveavatar-web-sdk");
    const { LiveAvatarSession, SessionEvent, SessionState, AgentEventsEnum } = sdk;

    // إعدادات بسيطة: المكتبة تفتح الميكروفون وتدير الاستماع بنفسها
    const session = new LiveAvatarSession(json.data.sessionToken, {
      apiUrl: "https://api.liveavatar.com",
      autoKeepAlive: true,
    } as any);
    sessionRef.current = session;

    session.on(SessionEvent.SESSION_STREAM_READY, () => {
      if (videoRef.current) {
        session.attach(videoRef.current);
        revive();
      }
      setState("live");
    });
    session.on(SessionEvent.SESSION_STATE_CHANGED, (st: any) => {
      if (st !== SessionState.DISCONNECTED) return;
      // حدث متأخر من جلسة استبدلناها؟ نتجاهله
      if (sessionRef.current !== session) return;
      if (renewingRef.current) return;

      // باقي وقت في المقعد؟ نكمل بجلسة جديدة بدل ما تنتهي المحادثة
      if (leftRef2.current > 15 && renewRef.current < 4) {
        renewingRef.current = true;
        renewRef.current += 1;
        setRenewing(true);
        void open(true)
          .catch(() => setState("idle"))
          .finally(() => {
            renewingRef.current = false;
            setRenewing(false);
            // الجولة الجديدة تبدأ بصفحة بيضاء
            setRoundLines([]);
            setSaid("");
          });
        return;
      }

      setState("idle");
    });
    session.on(AgentEventsEnum.AVATAR_SPEAK_STARTED, () => setSpeaking(true));
    session.on(AgentEventsEnum.AVATAR_SPEAK_ENDED, () => setSpeaking(false));
    session.on(AgentEventsEnum.USER_SPEAK_STARTED, () => setHearing(true));
    session.on(AgentEventsEnum.USER_SPEAK_ENDED, () => setHearing(false));
    session.on(AgentEventsEnum.USER_TRANSCRIPTION, (e: any) => {
      const t = String(e?.text ?? "").trim();
      if (!t) return;
      setHeard(t);
      linesRef.current.push({ who: "user", text: t });
      setRoundLines((r) => [...r, t].slice(-6));
    });
    session.on(AgentEventsEnum.AVATAR_TRANSCRIPTION, (e: any) => {
      const t = String(e?.text ?? "").trim();
      if (!t) return;
      setSaid(t);
      linesRef.current.push({ who: "alex", text: t });
    });

    await session.start();
    if (videoRef.current) session.attach(videoRef.current);
    setState("live");

    // الآيفون يوقف التشغيل ويخفض الصوت لحظة فتح الميكروفون،
    // فنعيد تشغيله عدة مرات بعد أن يستقر وضع الصوت.
    revive();
    [400, 1200, 2500].forEach((ms) => setTimeout(revive, ms));
  }, [topic, revive, freeze]);

  /** محاولة واحدة: مقعد ثم بث. في الصف نعيدها كل خمس ثوانٍ. */
  const attempt = useCallback(async function run(): Promise<void> {
    try {
      setError("");
      setEnded(false);
      const mine = await takeSeat();
      if (!mine) {
        queueRef.current = setTimeout(() => void run(), 5000);
        return;
      }
      await connect();
    } catch (e) {
      // ما نخلي المقعد محجوزاً على فشل — نرجّعه فوراً لمن بعدنا
      leaveSeat();
      setError(arabicError((e as Error).message));
      setState("idle");
    }
  }, [takeSeat, connect, leaveSeat]);

  function start() {
    setError("");
    setSeconds(0);
    setLeft(SEAT_SECONDS);
    setWaiting(0);
    setShrunk(false);
    renewRef.current = 0;
    renewingRef.current = false;
    lastSessionRef.current = "";
    linesRef.current = [];
    setRenewing(false);
    setRemembered(false);
    setSaid("");
    setRoundLines([]);
    setResumeNote("");
    setDone(null);
    void attempt();
  }

  /** يخرج من الصف ويرجع للبداية */
  function leaveQueue() {
    if (queueRef.current) {
      clearTimeout(queueRef.current);
      queueRef.current = null;
    }
    leaveSeat();
    setPlace(0);
    setWait(0);
    setState("idle");
  }

  /** يرسل النص ليرد عليه أليكس — وليس ليردده حرفياً */
  function send() {
    const t = text.trim();
    if (!t || !running) return;
    setText("");
    setHeard(t);
    try {
      const s: any = sessionRef.current;
      if (s?.message) s.message(t);
      else if (s?.repeat) s.repeat(t);
    } catch (e) {
      setError(arabicError((e as Error).message));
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

  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  const lastMinute = running && left <= 60;

  /** «دقيقتين» أوضح من «١٢٠ ثانية» */
  const human = (sec: number) => {
    if (sec <= 60) return "أقل من دقيقة";
    const m = Math.ceil(sec / 60);
    if (m === 2) return "دقيقتين تقريباً";
    return `${m} دقائق تقريباً`;
  };

  return (
    <Modal open={open} onClose={onClose} wide>
      <ModalHead title={topic.label} sub={topic.blurb} onClose={onClose} />

      <div className="space-y-4 px-5 py-5">
        <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-ink ring-1 ring-white/[0.06]">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            className={
              "h-full w-full object-cover " +
              (state === "live" || renewing ? "block" : "hidden")
            }
          />

          {running && (
            <>
              <span className="absolute start-3 top-3 flex items-center gap-1.5 rounded-full bg-ink/70 px-2.5 py-1 text-[10.5px] font-medium text-paper backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-champagne" />
                مباشر
              </span>

              {resumeNote && !renewing && (
                <span
                  className={
                    "absolute start-3 top-11 rounded-full bg-ink/75 px-2.5 py-1 text-[10.5px] font-light backdrop-blur " +
                    (resumeNote === "ok" ? "text-champagne/90" : "text-mist/70")
                  }
                >
                  {resumeNote === "ok"
                    ? "يتذكر اللي قلته"
                    : "بدأ من جديد — ما تذكّر"}
                </span>
              )}
              <span
                className={
                  "absolute end-3 top-3 rounded-full bg-ink/70 px-2.5 py-1 text-[10.5px] font-light backdrop-blur " +
                  (lastMinute ? "text-champagne" : "text-mist")
                }
              >
                باقي {mm}:{ss}
              </span>
            </>
          )}

          {state === "waiting" && (
            <div className="absolute inset-0 grid place-items-center p-6 text-center">
              <div>
                <div className="mx-auto mb-3 flex items-end justify-center gap-1">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className="h-1.5 w-1.5 animate-pulse rounded-full bg-champagne/70"
                      style={{ animationDelay: `${i * 220}ms` }}
                    />
                  ))}
                </div>
                <p className="text-[15px] font-medium text-paper">
                  فيه شخص يتدرب الحين
                </p>
                <p className="mt-1.5 text-[12.5px] font-light leading-relaxed text-mist">
                  {place <= 1
                    ? "إنت التالي على الدور."
                    : `قدامك ${place - 1} ${place - 1 === 1 ? "شخص" : "أشخاص"}.`}
                </p>
                <p className="mt-1 text-[12.5px] font-light text-champagne/80">
                  دورك بعد {human(wait)}
                </p>
                <p className="mt-3 text-[11.5px] font-light leading-relaxed text-mist/60">
                  خلّ الصفحة مفتوحة — بندخلك تلقائياً أول ما يخلص.
                </p>
              </div>
            </div>
          )}

          {state !== "live" && state !== "waiting" && (
            <div className="absolute inset-0 grid place-items-center p-6 text-center">
              <div>
                <p className="text-[15px] font-medium text-paper">
                  {state === "connecting" ? "جاري فتح الجلسة…" : "جاهز تبدأ؟"}
                </p>
                <p className="mt-1.5 text-[12.5px] font-light leading-relaxed text-mist">
                  اضغط ابدأ واسمح بالميكروفون، وبعدها تكلم على طبيعتك.
                </p>
                <p className="mt-2 text-[11.5px] font-light leading-relaxed text-mist/60">
                  لك ست دقائق إذا الدور فاضي، وثلاث إذا فيه منتظرون. وكل
                  دقيقتين وقفة قصيرة ويكمل.
                </p>
              </div>
            </div>
          )}

          <canvas
            ref={freezeRef}
            aria-hidden
            className={
              "absolute inset-0 h-full w-full object-cover " +
              (renewing ? "block" : "hidden")
            }
          />

          {renewing && (
            <div className="absolute inset-0 overflow-y-auto bg-ink/85 px-5 py-4 backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium text-champagne">
                  خلصت الجولة {renewRef.current}
                </span>
                <span className="flex items-end gap-1">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className="h-1 w-1 animate-pulse rounded-full bg-champagne/70"
                      style={{ animationDelay: `${i * 200}ms` }}
                    />
                  ))}
                </span>
              </div>

              {roundLines.length > 0 ? (
                <>
                  <p className="mt-2.5 text-[11.5px] font-light text-mist/70">
                    اللي قلته في هالجولة:
                  </p>
                  <ul dir="ltr" className="mt-1.5 space-y-1 text-left">
                    {roundLines.map((l, i) => (
                      <li
                        key={i}
                        className="border-s-2 border-champagne/25 ps-2.5 text-[12.5px] font-light leading-snug text-paper/90"
                      >
                        {l}
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="mt-3 text-[12.5px] font-light leading-relaxed text-mist">
                  ما سجّلنا لك كلام في هالجولة. قرّب الجوال وتكلم بصوت أوضح
                  في الجولة الجاية.
                </p>
              )}

              <p className="mt-3 text-[11px] font-light text-mist/55">
                الجولة الجاية تبدأ بعد ثواني…
              </p>
            </div>
          )}

          {state === "live" && said && !renewing && (
            <p
              dir="ltr"
              className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/95 via-ink/80 to-transparent px-4 pb-3.5 pt-10 text-center text-[13.5px] font-light leading-snug text-paper"
            >
              {said}
            </p>
          )}

          {speaking && !said && (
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

        {running && shrunk && (
          <p className="rounded-xl border border-champagne/20 bg-champagne/[0.05] px-3.5 py-2.5 text-[12px] font-light leading-relaxed text-champagne/90">
            فيه ناس ينتظرون دورهم، فوقتك صار أقصر عشان الدور يمشي.
          </p>
        )}

        {running && !shrunk && waiting > 0 && (
          <p className="text-center text-[11.5px] font-light text-mist/50">
            {waiting === 1 ? "فيه شخص ينتظر دوره" : `فيه ${waiting} ينتظرون دورهم`}
          </p>
        )}

        {running && (
          <button
            onClick={revive}
            className="w-full rounded-xl border border-white/10 py-2.5 text-[12.5px] font-medium text-mist transition hover:border-champagne/40 hover:text-paper"
          >
            ما تسمع صوته؟ اضغط هنا
          </button>
        )}

        {running && (
          <div className="flex items-center gap-2 rounded-xl bg-white/[0.03] px-3.5 py-2.5">
            <span
              className={
                "h-2 w-2 shrink-0 rounded-full " +
                (hearing ? "animate-pulse bg-champagne" : "bg-mist/30")
              }
            />
            <span className="text-[12.5px] font-light text-mist">
              {hearing
                ? "يسمعك الآن…"
                : muted
                  ? "الميكروفون مكتوم"
                  : "تكلم وهو يسمعك"}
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

        {!running && state !== "waiting" && (
          <div className="flex items-start gap-3 rounded-xl border border-champagne/15 bg-champagne/[0.04] px-3.5 py-3">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.3}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
              className="mt-0.5 h-[18px] w-[18px] shrink-0 text-champagne/80"
            >
              <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
              <rect x="2.5" y="14" width="4.5" height="6.5" rx="2" />
              <rect x="17" y="14" width="4.5" height="6.5" rx="2" />
            </svg>
            <p className="text-[12.5px] font-light leading-[1.85] text-champagne/90">
              عندك سماعة بلوتوث أو AirPods؟ افصلها قبل ما تبدأ.
              <span className="text-mist"> الآيفون يحوّلها لوضع مكالمة ويوقف البث.</span>
            </p>
          </div>
        )}

        {state === "waiting" ? (
          <button
            onClick={leaveQueue}
            className="w-full rounded-xl border border-white/10 py-3.5 text-[14px] font-medium text-mist transition hover:border-white/25 hover:text-paper"
          >
            اخرج من الصف
          </button>
        ) : !running ? (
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
              onClick={() => {
                // جلسة قصيرة جداً ما تُحسب تدريباً
                if (seconds > 20) setDone(addSession(seconds));
                void teardown();
              }}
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
              onKeyDown={(e) => e.key === "Enter" && send()}
              placeholder="أو اكتب له…"
              className="min-w-0 flex-1 rounded-xl border border-white/10 bg-ink-3 px-3.5 py-2.5 text-[14px] font-light text-paper outline-none transition placeholder:text-mist/50 focus:border-champagne/40"
            />
            <button
              onClick={send}
              disabled={!text.trim()}
              className="shrink-0 rounded-xl bg-champagne px-5 py-2.5 text-[13.5px] font-semibold text-ink transition hover:bg-[#f0d6b4] disabled:opacity-30"
            >
              أرسل
            </button>
          </div>
        )}

        {done && !running && (
          <div className="rounded-xl border border-champagne/15 bg-champagne/[0.04] px-4 py-3.5">
            {ended && (
              <p className="text-[12.5px] font-light leading-relaxed text-champagne/90">
                خلص وقتك ودخل اللي بعدك في الدور.
              </p>
            )}
            <p
              className={
                "text-[12.5px] font-light leading-[1.9] text-mist " +
                (ended ? "mt-2" : "")
              }
            >
              صار لك <span className="text-paper">{done.sessions}</span> جلسة،
              ومجموع تدريبك{" "}
              <span className="text-paper">{humanMinutes(done.seconds)}</span>.
              {done.streak > 1 && (
                <>
                  {" "}
                  وتدرّبت{" "}
                  <span className="text-champagne">{done.streak} أيام</span> على
                  التوالي — لا تكسرها بكرة.
                </>
              )}
            </p>
          </div>
        )}

        {error && !running && (
          <p className="rounded-xl border border-red-400/20 bg-red-400/[0.07] px-3.5 py-2.5 text-[12.5px] font-light leading-relaxed text-red-300">
            {error}
          </p>
        )}

        {silent && running && (
          <p className="rounded-xl border border-champagne/15 bg-champagne/[0.04] px-3.5 py-2.5 text-[12px] font-light leading-relaxed text-champagne/90">
            الوجه يبث لكنه بدون شخصية تحاوره. جرّب موضوعاً آخر أو أعد فتح الجلسة.
          </p>
        )}
      </div>
    </Modal>
  );
}
