"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BRAND } from "@/lib/brand";
import type { Avatar } from "@/lib/types";
import LiveSessionModal from "@/components/LiveSessionModal";
import CreateAvatarModal from "@/components/CreateAvatarModal";
import ApiDocsModal from "@/components/ApiDocsModal";
import PricingModal from "@/components/PricingModal";

const STORE_AVATARS = "avatar-studio:custom";
const STORE_CREDITS = "avatar-studio:credits";
const FREE_MINUTES = 10;

export default function Page() {
  const [tab, setTab] = useState<"custom" | "preset">("preset");
  const [preset, setPreset] = useState<Avatar[]>([]);
  const [custom, setCustom] = useState<Avatar[]>([]);
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState<"demo" | "live">("demo");

  const [session, setSession] = useState<Avatar | null>(null);
  const [creating, setCreating] = useState(false);
  const [docs, setDocs] = useState(false);
  const [pricing, setPricing] = useState(false);
  const [credits, setCredits] = useState(FREE_MINUTES);

  /* ---------- تحميل ما هو محفوظ على الجهاز ---------- */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE_AVATARS);
      if (raw) setCustom(JSON.parse(raw));
      const c = localStorage.getItem(STORE_CREDITS);
      if (c !== null) setCredits(Math.max(0, Number(c) || 0));
    } catch {
      /* التخزين قد يكون مقفولاً */
    }
  }, []);

  /* ---------- جلب الأفاتارات ---------- */
  useEffect(() => {
    fetch("/api/v1/avatars/public")
      .then((r) => r.json())
      .then((d) => {
        setPreset(d?.data?.avatars ?? []);
        setSource(d?.data?.source === "live" ? "live" : "demo");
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

  const spendMinute = useCallback(() => {
    setCredits((c) => {
      const next = Math.max(0, c - 1);
      try {
        localStorage.setItem(STORE_CREDITS, String(next));
      } catch {
        /* تجاهل */
      }
      return next;
    });
  }, []);

  const topUp = useCallback((minutes: number) => {
    setCredits((c) => {
      const next = c + minutes;
      try {
        localStorage.setItem(STORE_CREDITS, String(next));
      } catch {
        /* تجاهل */
      }
      return next;
    });
  }, []);

  const shown = tab === "preset" ? preset : custom;
  const presetCount = useMemo(() => preset.length, [preset]);

  return (
    <div className="mx-auto min-h-screen max-w-3xl bg-white">
      {/* ================= الهيدر ================= */}
      <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/90 backdrop-blur">
        <div className="relative flex h-14 items-center justify-center px-4">
          <h1 className="text-[17px] font-bold tracking-tight text-gray-900">
            {BRAND.name}
          </h1>

          <button
            onClick={() => setCreating(true)}
            className="absolute end-4 flex items-center gap-1 rounded-full bg-gray-900 px-3.5 py-1.5 text-[12.5px] font-bold text-white transition hover:bg-gray-800"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
            New
          </button>

          <button
            onClick={() => setPricing(true)}
            className="absolute start-4 rounded-full bg-gray-100 px-3 py-1.5 text-[12px] font-bold text-gray-700 transition hover:bg-gray-200"
            title="رصيدك"
          >
            {credits} د
          </button>
        </div>
      </header>

      {/* ============ التبويبات وشارة الواجهة ============ */}
      <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-4">
        <div className="flex">
          <Tab
            active={tab === "custom"}
            onClick={() => setTab("custom")}
            label={`Custom Avatars (${custom.length})`}
          />
          <Tab
            active={tab === "preset"}
            onClick={() => setTab("preset")}
            label={`Preset Avatars (${presetCount})`}
          />
        </div>

        <button
          onClick={() => setDocs(true)}
          className="my-2 flex shrink-0 items-center gap-2 rounded-full bg-[#1e2229] px-3 py-1.5 transition hover:bg-black"
        >
          <span className="flex flex-col items-start leading-none">
            <span className="font-mono text-[9.5px] font-bold text-emerald-400">
              GET
            </span>
            <span className="mt-0.5 font-mono text-[10px] text-gray-300" dir="ltr">
              /v1/avatars/public
            </span>
          </span>
          <svg viewBox="0 0 24 24" className="h-3 w-3 text-gray-400" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3" />
          </svg>
        </button>
      </div>

      {/* ================= الشبكة ================= */}
      <main className="px-4 py-4">
        {source === "demo" && tab === "preset" && !loading && (
          <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-[12.5px] leading-relaxed text-amber-800">
            وضع تجريبي — أضف <code className="font-mono text-[11.5px]">AVATAR_API_KEY</code>{" "}
            في Vercel وتصير الأفاتارات والبث حقيقية.
          </p>
        )}

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-60 animate-pulse rounded-2xl bg-gray-100" />
            ))}
          </div>
        ) : shown.length === 0 ? (
          <Empty
            custom={tab === "custom"}
            onCreate={() => setCreating(true)}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {shown.map((a) => (
              <AvatarCard
                key={a.id}
                avatar={a}
                onOpen={() => setSession(a)}
                onDelete={
                  a.custom
                    ? () => save(custom.filter((x) => x.id !== a.id))
                    : undefined
                }
              />
            ))}
          </div>
        )}
      </main>

      {/* ================= النوافذ ================= */}
      <LiveSessionModal
        avatar={session}
        onClose={() => setSession(null)}
        onMinuteUsed={spendMinute}
        creditsLeft={credits}
      />
      <CreateAvatarModal
        open={creating}
        onClose={() => setCreating(false)}
        onCreate={(a) => {
          save([a, ...custom]);
          setTab("custom");
        }}
      />
      <ApiDocsModal open={docs} onClose={() => setDocs(false)} />
      <PricingModal
        open={pricing}
        onClose={() => setPricing(false)}
        onTopUp={topUp}
      />
    </div>
  );
}

/* ================= مكوّنات صغيرة ================= */

function Tab({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={
        "-mb-px border-b-2 px-3 py-3.5 text-[13px] font-semibold transition " +
        (active
          ? "border-gray-900 text-gray-900"
          : "border-transparent text-gray-400 hover:text-gray-600")
      }
    >
      {label}
    </button>
  );
}

function AvatarCard({
  avatar,
  onOpen,
  onDelete,
}: {
  avatar: Avatar;
  onOpen: () => void;
  onDelete?: () => void;
}) {
  const many = avatar.poses.length > 1;
  const cover = avatar.poses[0]?.image;

  return (
    <div className="relative">
      {/* حواف البطاقات المكدّسة خلف اليمين */}
      {many && (
        <>
          <div className="absolute inset-y-3 -end-1.5 w-3 rounded-2xl bg-gray-200/70" />
          <div className="absolute inset-y-1.5 -end-0.5 w-3 rounded-2xl bg-gray-300/70" />
        </>
      )}

      <button
        onClick={onOpen}
        className="relative block w-full overflow-hidden rounded-2xl border border-gray-200 bg-white text-start transition hover:border-gray-300 hover:shadow-sm"
      >
        <div
          className="aspect-[4/3] w-full bg-gray-100 bg-cover bg-center"
          style={
            cover
              ? { backgroundImage: `url(${cover})` }
              : { background: avatar.gradient }
          }
        >
          {!cover && (
            <div className="grid h-full place-items-center">
              <span className="text-5xl font-black text-white/70">
                {avatar.name.trim().charAt(0).toUpperCase()}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 px-4 py-3">
          <span className="truncate text-[14.5px] font-bold text-gray-900">
            {avatar.name}
          </span>
          <span className="shrink-0 rounded-full bg-gray-100 px-2.5 py-1 font-mono text-[11px] font-semibold text-gray-500">
            {avatar.poses.length} {avatar.poses.length === 1 ? "pose" : "poses"}
          </span>
        </div>
      </button>

      {onDelete && (
        <button
          onClick={onDelete}
          aria-label="حذف"
          className="absolute end-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-black/45 text-white backdrop-blur transition hover:bg-black/70"
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      )}
    </div>
  );
}

function Empty({
  custom,
  onCreate,
}: {
  custom: boolean;
  onCreate: () => void;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-gray-300 px-6 py-14 text-center">
      <p className="text-[15px] font-bold text-gray-900">
        {custom ? "ما عندك أفاتارات خاصة" : "لا توجد أفاتارات"}
      </p>
      <p className="mx-auto mt-1.5 max-w-xs text-[13px] leading-relaxed text-gray-500">
        {custom
          ? "أنشئ أفاتار بصورتك وصوتك وعدد الأوضاع اللي تبيه."
          : "تحقق من اتصالك أو أعد تحميل الصفحة."}
      </p>
      {custom && (
        <button
          onClick={onCreate}
          className="mt-4 rounded-xl bg-gray-900 px-5 py-2.5 text-[13.5px] font-bold text-white transition hover:bg-gray-800"
        >
          أنشئ أفاتار
        </button>
      )}
    </div>
  );
}
