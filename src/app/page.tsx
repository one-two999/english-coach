"use client";

import { useEffect, useState } from "react";
import { BRAND } from "@/lib/brand";
import { TOPICS, type Topic } from "@/lib/topics";
import LiveSessionModal from "@/components/LiveSessionModal";
import ApiDocsModal from "@/components/ApiDocsModal";

const OPENERS = [
  "So, what did you do today?",
  "Tell me about a place you love.",
  "What are you working on these days?",
  "How was your week?",
];

export default function Page() {
  const [topic, setTopic] = useState<Topic | null>(null);
  const [docs, setDocs] = useState(false);

  return (
    <div className="min-h-screen">
      <Nav />
      <Hero onStart={() => setTopic(TOPICS[0])} />
      <Topics onPick={setTopic} />
      <HowItWorks />
      <Foot onDocs={() => setDocs(true)} />

      <LiveSessionModal topic={topic} onClose={() => setTopic(null)} />
      <ApiDocsModal open={docs} onClose={() => setDocs(false)} />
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
    <header className="halo relative overflow-hidden px-5 pb-20 pt-16 sm:pt-24">
      <div className="relative mx-auto max-w-2xl text-center">
        <div className="relative mx-auto mb-10 h-24 w-24">
          <span className="breathe absolute inset-0 rounded-full bg-champagne/20 blur-xl" />
          <span className="absolute inset-0 grid place-items-center rounded-full border border-champagne/25 bg-ink-2 text-[26px] font-light text-champagne">
            A
          </span>
        </div>

        <h1 className="text-[34px] font-semibold leading-[1.25] tracking-tight text-paper sm:text-[46px]">
          تتكلم إنجليزي
          <br />
          بدون ما أحد يسمعك
        </h1>

        <p className="mx-auto mt-5 max-w-md text-[15px] font-light leading-[1.9] text-mist">
          أليكس يسألك، ينتظر جوابك، ويرد عليك بصوته. تغلط براحتك — ما فيه أحد
          يحكم عليك هنا.
        </p>

        <div
          dir="ltr"
          className="mx-auto mt-10 max-w-md rounded-2xl border border-white/[0.07] bg-ink-2/70 px-5 py-4 text-left"
        >
          <p className="min-h-[52px] text-[16.5px] font-light leading-relaxed text-paper/90">
            {shown}
            <span className="caret ms-0.5 text-champagne">|</span>
          </p>
        </div>

        <button
          onClick={onStart}
          className="mt-9 rounded-xl bg-champagne px-8 py-3.5 text-[15px] font-semibold text-ink transition hover:bg-[#f0d6b4]"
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

function Topics({ onPick }: { onPick: (t: Topic) => void }) {
  return (
    <section id="topics" className="border-y border-white/5 bg-ink-2/40 px-5 py-16">
      <div className="mx-auto max-w-4xl">
        <h2 className="text-[22px] font-semibold tracking-tight text-paper">
          على وش تتدرب اليوم؟
        </h2>
        <p className="mt-2 max-w-md text-[13.5px] font-light leading-[1.9] text-mist">
          كل موضوع يغيّر شخصية أليكس وطريقة كلامه. اختر الموقف اللي تبي تتقنه.
        </p>

        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {TOPICS.map((t) => (
            <button
              key={t.id}
              onClick={() => onPick(t)}
              className="group rounded-2xl bg-ink-2 p-5 text-start ring-1 ring-white/[0.06] transition hover:ring-champagne/35"
            >
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-[16px] font-medium text-paper">{t.label}</h3>
                <span className="shrink-0 text-[11px] font-light text-mist/70">
                  {t.level}
                </span>
              </div>
              <p className="mt-2 text-[13px] font-light leading-[1.8] text-mist">
                {t.blurb}
              </p>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    {
      t: "تختار موقفاً",
      d: "مقابلة عمل، سفر، أو مجرد كلام عن يومك.",
    },
    {
      t: "تتكلم بصوتك",
      d: "يسمعك مثل ما أنت، بلكنتك وتردّدك وأخطائك.",
    },
    {
      t: "يرد ويصحح",
      d: "يجاوبك بصوته ويكمل الحوار، ويعيد جملتك مظبوطة بدون ما يحرجك.",
    },
  ];

  return (
    <section className="px-5 py-16">
      <div className="mx-auto max-w-2xl">
        <ol className="relative space-y-9 border-s border-white/10 ps-7">
          {steps.map((s) => (
            <li key={s.t} className="relative">
              <span className="absolute -start-[33px] top-1.5 h-2.5 w-2.5 rounded-full bg-champagne" />
              <h3 className="text-[17px] font-medium text-paper">{s.t}</h3>
              <p className="mt-1.5 text-[14px] font-light leading-[1.85] text-mist">
                {s.d}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Foot({ onDocs }: { onDocs: () => void }) {
  return (
    <footer className="border-t border-white/5 px-5 py-10">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
        <p className="text-[12px] font-light text-mist/60">
          {BRAND.name} — تدرّب متى ما تبي، بدون حساب وبدون مقابل.
        </p>
        <button
          onClick={onDocs}
          className="shrink-0 text-[12px] font-light text-mist/60 transition hover:text-mist"
        >
          للمطورين
        </button>
      </div>
    </footer>
  );
}
