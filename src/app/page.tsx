"use client";

import { useCallback, useEffect, useState } from "react";
import { BRAND } from "@/lib/brand";
import type { Avatar } from "@/lib/types";
import LiveSessionModal from "@/components/LiveSessionModal";
import CreateAvatarModal from "@/components/CreateAvatarModal";
import ApiDocsModal from "@/components/ApiDocsModal";

const STORE_AVATARS = "talk:custom";

const OPENERS = [
  "So, what did you do today?",
  "Tell me about a place you love.",
  "What are you working on these days?",
  "How was your week?",
];

export default function Page() {
  const [preset, setPreset] = useState<Avatar[]>([]);
  const [custom, setCustom] = useState<Avatar[]>([]);
  const [loading, setLoading] = useState(true);
  const [live, setLive] = useState(false);

  const [session, setSession] = useState<Avatar | null>(null);
  const [creating, setCreating] = useState(false);
  const [docs, setDocs] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE_AVATARS);
      if (raw) setCustom(JSON.parse(raw));
    } catch {
      /* التخزين قد يكون مقفولاً */
    }
  }, []);

  useEffect(() => {
    fetch("/api/v1/avatars/public")
      .then((r) => r.json())
      .then((d) => {
        setPreset(d?.data?.avatars ?? []);
        setLive(d?.data?.source === "live");
      })
      .catch(() => setPreset([]))
      .finally(() => setLoading(false));
  }, []);

  const save = useCallback((list: Avatar[]) => {
    setCustom(list);
    try {
      localStorage.setItem(STORE_AVATARS, JSON.stringify(list));
    } catch {
      /* تجاهل */
    }
  }, []);

  const all = [...custom, ...preset];

  const begin = () => {
    if (all.length) setSession(all[0]);
  };

  return (
    <div className="min-h-screen">
      <Nav onDocs={() => setDocs(true)} onNew={() => setCreating(true)} />

      <Hero onStart={begin} ready={all.length > 0} />

      <HowItWorks />

      <Gallery
        avatars={all}
        loading={loading}
        live={live}
        onPick={setSession}
        onDelete={(id) => save(custom.filter((x) => x.id !== id))}
        onCreate={() => setCreating(true)}
      />

      <Foot />

      <LiveSessionModal avatar={session} onClose={() => setSession(null)} />
      <CreateAvatarModal
        open={creating}
        onClose={() => setCreating(false)}
        onCreate={(a) => save([a, ...custom])}
      />
      <ApiDocsModal open={docs} onClose={() => setDocs(false)} />
    </div>
  );
}

/* ---------------------------------------------------------------- */

function Nav({ onDocs, onNew }: { onDocs: () => void; onNew: () => void }) {
  return (
    <nav className="sticky top-0 z-30 border-b border-white/5 bg-ink/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
        <span className="text-[19px] font-semibold tracking-tight text-paper">
          {BRAND.name}
        </span>

        <div className="flex items-center gap-2">
          <button
            onClick={onDocs}
            className="rounded-lg px-3 py-2 text-[12.5px] font-normal text-mist transition hover:text-paper"
          >
            للمطورين
          </button>
          <button
            onClick={onNew}
            className="rounded-lg border border-white/10 px-3.5 py-2 text-[12.5px] font-medium text-paper transition hover:border-champagne/40 hover:bg-white/[0.03]"
          >
            وجه جديد
          </button>
        </div>
      </div>
    </nav>
  );
}

function Hero({ onStart, ready }: { onStart: () => void; ready: boolean }) {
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
        setTimeout(() => {
          setIdx((n) => (n + 1) % OPENERS.length);
        }, 2600);
      }
    }, 45);
    return () => clearInterval(type);
  }, [idx]);

  return (
    <header className="halo relative overflow-hidden px-5 pb-20 pt-16 sm:pt-24">
      <div className="relative mx-auto max-w-2xl text-center">
        <div className="relative mx-auto mb-10 h-24 w-24">
          <span className="breathe absolute inset-0 rounded-full bg-champagne/20 blur-xl" />
          <span className="absolute inset-0 grid place-items-center rounded-full border border-champagne/25 bg-ink-2">
            <svg
              viewBox="0 0 24 24"
              className="h-9 w-9 text-champagne"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            >
              <path d="M12 3a3.2 3.2 0 0 1 3.2 3.2v5.4a3.2 3.2 0 0 1-6.4 0V6.2A3.2 3.2 0 0 1 12 3z" />
              <path d="M5.4 11.2a6.6 6.6 0 0 0 13.2 0M12 18.4V21" />
            </svg>
          </span>
        </div>

        <h1 className="text-[34px] font-semibold leading-[1.25] tracking-tight text-paper sm:text-[46px]">
          تتكلم إنجليزي
          <br />
          بدون ما أحد يسمعك
        </h1>

        <p className="mx-auto mt-5 max-w-md text-[15px] font-light leading-[1.9] text-mist">
          وجه يسألك، ينتظر جوابك، ويرد عليك بصوته. تغلط براحتك — ما فيه أحد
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
          disabled={!ready}
          className="mt-9 rounded-xl bg-champagne px-8 py-3.5 text-[15px] font-semibold text-ink transition hover:bg-[#f0d6b4] disabled:opacity-40"
        >
          {ready ? "ابدأ المحادثة" : "جاري التحميل…"}
        </button>

        <p className="mt-4 text-[12.5px] font-light text-mist/70">
          مجاني، وبدون تسجيل
        </p>
      </div>
    </header>
  );
}

function HowItWorks() {
  const steps = [
    {
      t: "تختار وجهاً",
      d: "كل وجه له طبعه وطريقته في الكلام. اختر اللي يريحك.",
    },
    {
      t: "تتكلم بصوتك",
      d: "اضغط وابدأ. يسمعك مثل ما أنت، بلكنتك وتردّدك.",
    },
    {
      t: "يرد ويصحح",
      d: "يجاوبك بصوته ويكمل الحوار، ويبيّن لك غلطك بالعربي.",
    },
  ];

  return (
    <section className="border-y border-white/5 bg-ink-2/40 px-5 py-16">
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

function Gallery({
  avatars,
  loading,
  live,
  onPick,
  onDelete,
  onCreate,
}: {
  avatars: Avatar[];
  loading: boolean;
  live: boolean;
  onPick: (a: Avatar) => void;
  onDelete: (id: string) => void;
  onCreate: () => void;
}) {
  return (
    <section id="faces" className="px-5 py-16">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-[22px] font-semibold tracking-tight text-paper">
              الوجوه
            </h2>
            <p className="mt-1 text-[13px] font-light text-mist">
              {loading
                ? "جاري التحميل"
                : `${avatars.length} وجه جاهز للمحادثة`}
            </p>
          </div>
          <button
            onClick={onCreate}
            className="shrink-0 rounded-lg border border-white/10 px-3.5 py-2 text-[12.5px] font-medium text-paper transition hover:border-champagne/40"
          >
            أضف وجهك
          </button>
        </div>

        {!live && !loading && (
          <p className="mb-7 rounded-xl border border-champagne/15 bg-champagne/[0.04] px-4 py-3 text-[12.5px] font-light leading-relaxed text-champagne/90">
            وجوه تجريبية حالياً. أضف مفتاح المزوّد في متغيرات البيئة وتصير
            وجوهاً حقيقية.
          </p>
        )}

        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <div
                key={i}
                className="aspect-[3/4] animate-pulse rounded-2xl bg-ink-2"
              />
            ))}
          </div>
        ) : avatars.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-white/10 px-6 py-14 text-center text-[14px] font-light text-mist">
            ما وصلت أي وجوه. حدّث الصفحة أو تحقق من اتصالك.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {avatars.map((a) => (
              <Face
                key={a.id}
                a={a}
                onPick={() => onPick(a)}
                onDelete={a.custom ? () => onDelete(a.id) : undefined}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function Face({
  a,
  onPick,
  onDelete,
}: {
  a: Avatar;
  onPick: () => void;
  onDelete?: () => void;
}) {
  const img = a.poses[0]?.image;

  return (
    <div className="group relative">
      <button
        onClick={onPick}
        className="block w-full overflow-hidden rounded-2xl bg-ink-2 text-start ring-1 ring-white/[0.06] transition hover:ring-champagne/35"
      >
        <div
          className="aspect-[3/4] w-full bg-cover bg-center"
          style={img ? { backgroundImage: `url(${img})` } : { background: a.gradient }}
        >
          {!img && (
            <div className="grid h-full place-items-center">
              <span className="text-4xl font-light text-ink/50">
                {a.name.trim().charAt(0).toUpperCase()}
              </span>
            </div>
          )}
        </div>

        <div className="px-3.5 py-3">
          <p className="truncate text-[13.5px] font-medium text-paper">
            {a.name}
          </p>
          {a.poses.length > 1 && (
            <p className="mt-0.5 text-[11.5px] font-light text-mist">
              {a.poses.length} أوضاع
            </p>
          )}
        </div>
      </button>

      {onDelete && (
        <button
          onClick={onDelete}
          aria-label={`حذف ${a.name}`}
          className="absolute end-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-ink/70 text-mist backdrop-blur transition hover:text-paper"
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      )}
    </div>
  );
}

function Foot() {
  return (
    <footer className="border-t border-white/5 px-5 py-10">
      <p className="mx-auto max-w-5xl text-[12px] font-light text-mist/60">
        {BRAND.name} — تدرّب متى ما تبي، بدون حساب وبدون مقابل.
      </p>
    </footer>
  );
}
