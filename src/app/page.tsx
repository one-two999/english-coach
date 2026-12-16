"use client";

import TopicIcon from "@/components/TopicIcon";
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
          <p className="mx-auto max-w-4xl text-[12.5px] font-light leading-relaxed text-mist">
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

      <Topics onPick={setTopic} />
      <Foot />

      <LiveSessionModal topic={topic} onClose={() => setTopic(null)} />
    </div>
  );
}

/* ---------------------------------------------------------------- */

function Nav() {
  return (
    <nav className="sticky top-0 z-30 border-b border-white/5 bg-ink/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-5">
        <span className="text-[19px] font-semibold tracking-tight text-paper">
          {BRAND.name}
        </span>
        <a
          href="#topics"
          className="rounded-lg px-3 py-2 text-[12.5px] font-light text-mist transition hover:text-paper"
        >
          المواضيع
        </a>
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

function TopicCard({
  t,
  onPick,
  featured = false,
}: {
  t: Topic;
  onPick: (t: Topic) => void;
  featured?: boolean;
}) {
  return (
    <button
      onClick={() => onPick(t)}
      className={[
        "group flex w-full flex-col rounded-2xl bg-ink-2 text-start transition",
        "ring-1 ring-white/[0.06] hover:ring-champagne/35",
        featured ? "p-6 ring-champagne/25 sm:col-span-2" : "p-5",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <TopicIcon
            id={t.id}
            className={[
              "shrink-0 text-champagne/70 transition group-hover:text-champagne",
              featured ? "h-7 w-7" : "h-[22px] w-[22px]",
            ].join(" ")}
          />
          <h3
            className={[
              "font-medium text-paper",
              featured ? "text-[18px]" : "text-[16px]",
            ].join(" ")}
          >
            {t.label}
          </h3>
        </div>
        {featured ? (
          <span className="shrink-0 rounded-full bg-champagne/10 px-2.5 py-1 text-[10.5px] font-light text-champagne/90">
            الأنسب للبداية
          </span>
        ) : (
          <span className="shrink-0 pt-0.5 text-[11px] font-light text-mist/60">
            {t.level}
          </span>
        )}
      </div>

      <p
        className={[
          "font-light leading-[1.8] text-mist",
          featured ? "mt-3 text-[13.5px]" : "mt-2.5 text-[13px]",
        ].join(" ")}
      >
        {t.blurb}
      </p>

      <p
        dir="ltr"
        className={[
          "mt-auto border-s-2 border-champagne/25 ps-3 text-start font-light italic",
          "text-mist/55 transition group-hover:text-mist/80",
          featured ? "pt-0 mt-4 text-[13px]" : "mt-4 text-[12.5px]",
        ].join(" ")}
      >
        “{t.sample}”
      </p>
    </button>
  );
}

function Topics({ onPick }: { onPick: (t: Topic) => void }) {
  const [first, ...rest] = TOPICS;

  return (
    <section id="topics" className="border-y border-white/5 bg-ink-2/40 px-5 py-16">
      <div className="mx-auto max-w-4xl">
        <h2 className="text-[22px] font-semibold tracking-tight text-paper">
          على وش تتدرب اليوم؟
        </h2>
        <p className="mt-2 max-w-md text-[13.5px] font-light leading-[1.9] text-mist">
          كل موضوع يغيّر شخصية أليكس وطريقة كلامه، وتحت كل واحد أول جملة بيقولها لك.
        </p>

        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          <TopicCard t={first} onPick={onPick} featured />
          {rest.map((t) => (
            <TopicCard key={t.id} t={t} onPick={onPick} />
          ))}
        </div>
      </div>
    </section>
  );
}

function Foot() {
  return (
    <footer className="border-t border-white/5 px-5 py-10">
      <div className="mx-auto max-w-4xl space-y-1">
        <p className="text-[12px] font-light text-mist/60">
          {BRAND.name} — تدرّب متى ما تبي، بدون حساب وبدون مقابل.
        </p>
        <p className="flex items-center gap-2 text-[12px] font-light text-mist/45">
          تطوير وبرمجة
          <span dir="ltr" className="sig" aria-label="Sami">
            S
          </span>
        </p>
      </div>
    </footer>
  );
}
