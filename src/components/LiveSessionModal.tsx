"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Modal, { ModalHead } from "./Modal";
import { LEVELS, type LevelId, type Topic } from "@/lib/topics";

type Line = { who: "me" | "alex"; text: string };
type Fix = { wrong: string; right: string; why: string };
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
  const [lines, setLines] = useState<Line[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [level, setLevel] = useState<LevelId>("intermediate");
  const [fixes, setFixes] = useState<Fix[]>([]);
  const [coachOn, setCoachOn] = useState(true);
  const [tab, setTab] = useState<"talk" | "fixes">("talk");
  const checkedRef = useRef<Set<string>>(new Set());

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
    setLines([]);
    setText("");
    setError("");
    setSilent(false);
    setMuted(false);
    setFixes([]);
    setTab("talk");
    checkedRef.current = new Set();
  }, []);

  useEffect(() => {
    if (!open) teardown();
  }, [open, teardown]);

  useEffect(() => () => void teardown(), [teardown]);

  useEffect(() => {
    if (!running) return;
    tickRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => {
      if (tickRef.current) clearInterval(tickRef.current);
      tickRef.current = null;
    };
  }, [running]);

  const check = useCallback(async (sentence: string) => {
    const k = sentence.trim().toLowerCase();
    if (!k || checkedRef.current.has(k)) return;
    checkedRef.current.add(k);
    try {
      const r = await fetch("/api/v1/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sentence }),
      });
      const d = await r.json();
      if (d?.disabled) return setCoachOn(false);
      if (d?.fix) setFixes((p) => [d.fix as Fix, ...p].slice(0, 30));
    } catch {
      /* التصحيح كمالي */
    }
  }, []);

  const addLine = useCallback((who: "me" | "alex", t: string) => {
    const clean = t.trim();
    if (!clean) return;
    setLines((p) => {
      const last = p[p.length - 1];
      if (last && last.who === who && last.text === clean) return p;
      return [...p, { who, text: clean }].slice(-40);
    });
  }, []);

  async function start() {
    if (!topic) return;
    setError("");
    setState("connecting");

    try {
      const res = await fetch("/api/v1/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "start", topicId: topic.id, level }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || "تعذّر فتح الجلسة");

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
      session.on(AgentEventsEnum.USER_TRANSCRIPTION, (e: any) => {
        const t = String(e?.text ?? "");
        addLine("me", t);
        check(t);
      });
      session.on(AgentEventsEnum.AVATAR_TRANSCRIPTION, (e: any) =>
        addLine("alex", String(e?.text ?? ""))
      );

      await session.start();
      if (videoRef.current) session.attach(videoRef.current);
      setState("live");
    } catch (e) {
      setError((e as Error).message || "فشل الاتصال");
      setState("idle");
    }
  }

  async function speak() {
    const t = text.trim();
    if (!t || !running) return;
    addLine("me", t);
    setText("");

    try {
      const res = await fetch("/api/v1/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "speak", text: t }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || "تعذّر الإرسال");
      check(t);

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
                  اضغط ابدأ واسمح بالميكروفون، وبيحييك أليكس أول ما يجهز.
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

        {!running ? (
          <>
            <div>
              <p className="mb-2.5 text-[12.5px] font-light text-mist">مستواك</p>
              <div className="flex gap-2">
                {LEVELS.map((l) => (
                  <button
                    key={l.id}
                    onClick={() => setLevel(l.id)}
                    title={l.note}
                    className={
                      "flex-1 rounded-xl border px-3 py-2.5 text-[13px] transition " +
                      (level === l.id
                        ? "border-champagne/50 bg-champagne/10 font-medium text-champagne"
                        : "border-white/10 font-light text-mist hover:text-paper")
                    }
                  >
                    {l.label}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11.5px] font-light text-mist/70">
                {LEVELS.find((l) => l.id === level)?.note}
              </p>
            </div>

            <button
              onClick={start}
              disabled={state === "connecting"}
              className="w-full rounded-xl bg-champagne py-3.5 text-[14.5px] font-semibold text-ink transition hover:bg-[#f0d6b4] disabled:opacity-40"
            >
              {state === "connecting" ? "جاري الاتصال…" : "ابدأ الجلسة"}
            </button>
          </>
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
          <div>
            <p className="mb-2 text-[11.5px] font-light text-mist/70">
              ما تدري وش تقول؟ جرّب وحدة من هذي
            </p>
            <div className="flex flex-wrap gap-2">
              {topic.starters.map((x) => (
                <button
                  key={x}
                  dir="ltr"
                  onClick={() => setText(x)}
                  className="rounded-lg border border-white/10 px-3 py-1.5 text-[12px] font-light text-mist transition hover:border-champagne/40 hover:text-paper"
                >
                  {x}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && speak()}
            placeholder="أو اكتب بدل ما تتكلم…"
            disabled={!running}
            className="min-w-0 flex-1 rounded-xl border border-white/10 bg-ink-3 px-3.5 py-2.5 text-[14px] font-light text-paper outline-none transition placeholder:text-mist/50 focus:border-champagne/40 disabled:opacity-50"
          />
          <button
            onClick={speak}
            disabled={!running || !text.trim()}
            className="shrink-0 rounded-xl bg-champagne px-5 py-2.5 text-[13.5px] font-semibold text-ink transition hover:bg-[#f0d6b4] disabled:opacity-30"
          >
            انطق
          </button>
        </div>

        {error && (
          <p className="rounded-xl border border-red-400/20 bg-red-400/[0.07] px-3.5 py-2.5 text-[12.5px] font-light text-red-300">
            {error}
          </p>
        )}

        {silent && running && (
          <p className="rounded-xl border border-champagne/15 bg-champagne/[0.04] px-3.5 py-2.5 text-[12px] font-light leading-relaxed text-champagne/90">
            الوجه يبث لكنه بدون شخصية تحاوره. تعذّر تجهيز الموضوع — جرّب
            موضوعاً آخر أو أعد فتح الجلسة.
          </p>
        )}

        {(lines.length > 0 || fixes.length > 0) && (
          <div>
            <div className="mb-2.5 flex gap-4 border-b border-white/[0.06]">
              <button
                onClick={() => setTab("talk")}
                className={
                  "-mb-px border-b-2 pb-2 text-[12.5px] transition " +
                  (tab === "talk"
                    ? "border-champagne font-medium text-paper"
                    : "border-transparent font-light text-mist")
                }
              >
                المحادثة
              </button>
              {coachOn && (
                <button
                  onClick={() => setTab("fixes")}
                  className={
                    "-mb-px border-b-2 pb-2 text-[12.5px] transition " +
                    (tab === "fixes"
                      ? "border-champagne font-medium text-paper"
                      : "border-transparent font-light text-mist")
                  }
                >
                  تصحيحاتك{fixes.length > 0 ? ` (${fixes.length})` : ""}
                </button>
              )}
            </div>

            {tab === "talk" ? (
              <div className="thin max-h-48 space-y-2 overflow-y-auto rounded-2xl bg-ink/60 p-3 ring-1 ring-white/[0.05]">
                {lines.length === 0 ? (
                  <p className="p-2 text-[12.5px] font-light text-mist/70">
                    كلامك وكلام أليكس بيظهر هنا.
                  </p>
                ) : (
                  lines.map((l, i) => (
                    <div
                      key={i}
                      dir="ltr"
                      className={
                        "max-w-[88%] rounded-xl px-3 py-2 text-[13.5px] font-light leading-relaxed " +
                        (l.who === "me"
                          ? "ms-auto bg-champagne/90 text-ink"
                          : "me-auto bg-ink-3 text-paper")
                      }
                    >
                      {l.text}
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="thin max-h-48 space-y-2.5 overflow-y-auto rounded-2xl bg-ink/60 p-3 ring-1 ring-white/[0.05]">
                {fixes.length === 0 ? (
                  <p className="p-2 text-[12.5px] font-light leading-relaxed text-mist/70">
                    لين الحين ما فيه أخطاء — كمّل كلام وأي غلطة بتظهر هنا
                    بالصح والسبب.
                  </p>
                ) : (
                  fixes.map((f, i) => (
                    <div
                      key={i}
                      className="rounded-xl border-s-2 border-champagne/60 bg-white/[0.02] px-3 py-2.5"
                    >
                      <p dir="ltr" className="text-[12.5px] font-light text-red-300/80 line-through">
                        {f.wrong}
                      </p>
                      <p dir="ltr" className="mt-1 text-[13.5px] font-medium text-champagne">
                        {f.right}
                      </p>
                      {f.why && (
                        <p className="mt-1.5 text-[12px] font-light leading-[1.8] text-mist">
                          {f.why}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
