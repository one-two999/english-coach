"use client";

import { useCallback, useEffect, useState } from "react";
import { TOPICS } from "@/lib/topics";

type DayRow = {
  date: string;
  sessions: number;
  renewals: number;
  queued: number;
  errors: number;
  visitors: number;
  topics: Record<string, number>;
};

type Data = {
  days: DayRow[];
  total: { sessions: number; renewals: number; queued: number; errors: number };
  sinceHours: number;
  seat: { busy: boolean; waiting: number };
};

const label = (id: string) => TOPICS.find((t) => t.id === id)?.label ?? id;

export default function Admin() {
  const [key, setKey] = useState("");
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    async (k: string) => {
      if (!k) return;
      setBusy(true);
      try {
        const res = await fetch(`/api/v1/stats?k=${encodeURIComponent(k)}`);
        const json = await res.json();
        if (!res.ok) {
          setError(json?.message ?? "تعذّر الجلب");
          setData(null);
        } else {
          setError("");
          setData(json.data);
          try {
            sessionStorage.setItem("tklm.admin", k);
          } catch {
            /* تصفّح خاص */
          }
        }
      } catch {
        setError("تعذّر الاتصال");
      } finally {
        setBusy(false);
      }
    },
    []
  );

  // المفتاح يبقى داخل الجلسة فقط — ما ينحفظ على الجهاز بعد إغلاق التبويب
  useEffect(() => {
    let saved = "";
    try {
      saved = sessionStorage.getItem("tklm.admin") ?? "";
    } catch {
      /* تصفّح خاص */
    }
    if (saved) {
      setKey(saved);
      void load(saved);
    }
  }, [load]);

  // تحديث تلقائي كل نصف دقيقة ما دامت اللوحة مفتوحة
  useEffect(() => {
    if (!data || !key) return;
    const t = setInterval(() => void load(key), 30_000);
    return () => clearInterval(t);
  }, [data, key, load]);

  const t = data?.total;
  const todayRow = data?.days?.[0];

  return (
    <main className="min-h-dvh bg-ink px-5 py-10">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-[22px] font-semibold tracking-tight text-paper">
          لوحة التحكم
        </h1>
        <p className="mt-1.5 text-[12.5px] font-light leading-relaxed text-mist">
          جلسات وأخطاء اليوم. الأرقام من ذاكرة الخادم وتصفّر مع كل نشر — عدّاد الزوّار في الصفحة محفوظ بشكل دائم ومستقل عنها.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void load(key);
          }}
          className="mt-6 flex gap-2"
        >
          <input
            type="password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="المفتاح"
            className="flex-1 rounded-xl bg-ink-2 px-4 py-3 text-[14px] text-paper outline-none ring-1 ring-white/10 placeholder:text-mist/40 focus:ring-champagne/40"
          />
          <button
            type="submit"
            disabled={busy || !key}
            className="rounded-xl bg-champagne px-5 text-[14px] font-semibold text-ink transition hover:bg-[#f0d6b4] disabled:opacity-40"
          >
            {busy ? "…" : "ادخل"}
          </button>
        </form>

        {error && (
          <p className="mt-4 rounded-xl border border-red-400/20 bg-red-400/[0.06] px-3.5 py-3 text-[12.5px] font-light leading-relaxed text-red-200">
            {error}
          </p>
        )}

        {data && (
          <>
            <div className="mt-7 flex items-center gap-2.5 rounded-xl bg-ink-2 px-4 py-3 ring-1 ring-white/[0.06]">
              <span
                className={
                  "h-2 w-2 rounded-full " +
                  (data.seat.busy ? "bg-champagne" : "bg-mist/40")
                }
              />
              <p className="text-[13px] font-light text-paper">
                {data.seat.busy ? "فيه جلسة شغالة الحين" : "المقعد فاضي"}
                {data.seat.waiting > 0 && (
                  <span className="text-mist"> · {data.seat.waiting} في الدور</span>
                )}
              </p>
            </div>

            <h2 className="mt-7 text-[15px] font-medium text-paper">اليوم</h2>
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {[
                ["زوّار", todayRow?.visitors ?? 0],
                ["جلسات", todayRow?.sessions ?? 0],
                ["انتظروا", todayRow?.queued ?? 0],
                ["أخطاء", todayRow?.errors ?? 0],
              ].map(([name, value]) => (
                <div key={String(name)} className="rounded-xl bg-ink-2 p-4 ring-1 ring-white/[0.06]">
                  <p className="text-[11.5px] font-light text-mist">{name}</p>
                  <p className="mt-1 text-[22px] font-semibold text-paper">{value}</p>
                </div>
              ))}
            </div>

            {todayRow && Object.keys(todayRow.topics).length > 0 && (
              <>
                <h2 className="mt-7 text-[15px] font-medium text-paper">
                  المواضيع اليوم
                </h2>
                <ul className="mt-3 space-y-1.5">
                  {Object.entries(todayRow.topics)
                    .sort((a, b) => b[1] - a[1])
                    .map(([id, n]) => (
                      <li
                        key={id}
                        className="flex items-center justify-between rounded-xl bg-ink-2 px-4 py-2.5 ring-1 ring-white/[0.06]"
                      >
                        <span className="text-[13px] font-light text-paper">
                          {label(id)}
                        </span>
                        <span className="text-[13px] font-medium text-champagne">{n}</span>
                      </li>
                    ))}
                </ul>
              </>
            )}

            <h2 className="mt-7 text-[15px] font-medium text-paper">آخر الأيام</h2>
            <div className="mt-3 overflow-hidden rounded-xl ring-1 ring-white/[0.06]">
              <table className="w-full text-[12.5px]">
                <thead>
                  <tr className="bg-ink-2 text-mist">
                    <th className="px-3 py-2.5 text-start font-light">اليوم</th>
                    <th className="px-3 py-2.5 text-start font-light">زوّار</th>
                    <th className="px-3 py-2.5 text-start font-light">جلسات</th>
                    <th className="px-3 py-2.5 text-start font-light">تجديد</th>
                    <th className="px-3 py-2.5 text-start font-light">أخطاء</th>
                  </tr>
                </thead>
                <tbody className="text-paper">
                  {data.days.map((d) => (
                    <tr key={d.date} className="border-t border-white/5">
                      <td dir="ltr" className="px-3 py-2.5 text-start font-light">
                        {d.date}
                      </td>
                      <td className="px-3 py-2.5 font-light">{d.visitors}</td>
                      <td className="px-3 py-2.5 font-light">{d.sessions}</td>
                      <td className="px-3 py-2.5 font-light">{d.renewals}</td>
                      <td className="px-3 py-2.5 font-light">{d.errors}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {t && (
              <p className="mt-4 text-[11.5px] font-light leading-relaxed text-mist/60">
                منذ آخر نشر ({data.sinceHours} ساعة): {t.sessions} جلسة،{" "}
                {t.renewals} تجديد، {t.queued} دخلوا الدور، {t.errors} خطأ.
              </p>
            )}
          </>
        )}
      </div>
    </main>
  );
}
