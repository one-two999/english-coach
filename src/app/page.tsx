"use client";

import Signature from "@/components/Signature";
import Visits from "@/components/Visits";
import { useEffect, useState } from "react";
import { readProgress, humanMinutes, type Progress } from "@/lib/progress";
import { BRAND } from "@/lib/brand";
import { TOPICS, type Topic } from "@/lib/topics";
import LiveSessionModal from "@/components/LiveSessionModal";

const OPENERS = [
  "So, what did you do today?",
  "Tell me about a place you love.",
  "What are you working on these days?",
  "How was your week?",
];

export default function Page() {
  const [topic, setTopic] = useState<Topic | null>(null);
  const [me, setMe] = useState<Progress | null>(null);

  // التقدّم محفوظ في المتصفح، فنقرأه بعد ما تفتح الصفحة
  useEffect(() => {
    if (topic) return;
    const p = readProgress();
    setMe(p.sessions > 0 ? p : null);
  }, [topic]);

  return (
    <div className="min-h-screen">
      <Nav />
      <Banner />
      <Hero onStart={() => setTopic(TOPICS[0])} />
      {me && (
        <section className="border-b border-white/5 px-5 py-4">
          <p className="mx-auto max-w-4xl text-center text-[12.5px] font-light leading-relaxed text-mist">
            تدرّبت <span className="text-paper">{me.sessions}</span> جلسة،
            بمجموع <span className="text-paper">{humanMinutes(me.seconds)}</span>
            {me.streak > 1 && (
              <>
                {" "}
                · <span className="text-champagne">{me.streak} أيام</span> على
                التوالي
              </>
            )}
          </p>
        </section>
      )}

      <Foot />

      <LiveSessionModal topic={topic} onClose={() => setTopic(null)} />
    </div>
  );
}

/* ---------------------------------------------------------------- */

function Nav() {
  return (
    <nav className="sticky top-0 z-30 border-b border-white/5 bg-ink/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-4xl items-center px-5">
        <img
          src="/logo.png"
          alt={BRAND.name}
          width={286}
          height={240}
          className="h-9 w-auto"
        />
      </div>
    </nav>
  );
}

function Banner() {
  return (
    <div className="halo relative overflow-hidden">
      <img
        src="/banner-1600.jpg"
        srcSet="/banner-900.jpg 900w, /banner-1600.jpg 1600w"
        sizes="100vw"
        width={1600}
        height={900}
        alt="تكلّم — مدرّبك الشخصي للغة الإنجليزية. تتكلم إنجليزي بدون ما أحد يسمعك."
        className="block w-full"
        fetchPriority="high"
        decoding="async"
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-ink to-transparent" />
    </div>
  );
}

function Hero({ onStart }: { onStart: () => void }) {
  const [idx, setIdx] = useState(0);
  const [shown, setShown] = useState("");

  useEffect(() => {
    const full = OPENERS[idx];
    let i = 0;
    const type = setInterval(() => {
      i += 1;
      setShown(full.slice(0, i));
      if (i >= full.length) {
        clearInterval(type);
        setTimeout(() => setIdx((n) => (n + 1) % OPENERS.length), 2600);
      }
    }, 45);
    return () => clearInterval(type);
  }, [idx]);

  return (
    <header className="relative px-5 pb-16 pt-10">
      <div className="relative mx-auto max-w-2xl text-center">
        <p className="text-[14px] font-light leading-[1.9] text-mist">
          أليكس يسألك، ينتظر جوابك، ويرد عليك بصوته.
        </p>

        <div
          dir="ltr"
          className="mx-auto mt-6 max-w-md rounded-2xl border border-white/[0.07] bg-ink-2/70 px-5 py-4 text-left"
        >
          <p className="min-h-[52px] text-[16.5px] font-light leading-relaxed text-paper/90">
            {shown}
            <span className="caret ms-0.5 text-champagne">|</span>
          </p>
        </div>

        <button
          onClick={onStart}
          className="mt-7 rounded-xl bg-champagne px-8 py-3.5 text-[15px] font-semibold text-ink transition hover:bg-[#f0d6b4]"
        >
          ابدأ المحادثة
        </button>

        <p className="mt-4 text-[12.5px] font-light text-mist/70">
          مجاني، وبدون تسجيل
        </p>
      </div>
    </header>
  );
}

function Foot() {
  return (
    <footer className="border-t border-white/5 px-5 py-10">
      <div className="mx-auto max-w-4xl space-y-2 text-center">
        <Visits />
        <a
          href="https://www.snapchat.com/add/dr-smart"
          target="_blank"
          rel="noopener noreferrer"
          className="group mx-auto flex w-fit items-center gap-2.5 rounded-full border border-white/10 px-4 py-2.5 text-[12.5px] font-light text-mist transition hover:border-champagne/40 hover:text-paper"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.4}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
            className="h-[17px] w-[17px] text-champagne/70 transition group-hover:text-champagne"
          >
            <path d="M20.5 11.5a7.8 8.5 0 0 1-11.2 7.7L4 20.5l1.4-4.8a8.5 8.5 0 1 1 15.1-4.2z" />
          </svg>
          مراسلة المبرمج
        </a>

        <div className="flex justify-center pt-1">
          <Signature className="h-8 w-auto" />
        </div>
      </div>
    </footer>
  );
}
