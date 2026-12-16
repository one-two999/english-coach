"use client";

import { useEffect, useState } from "react";

/**
 * عدّاد الزوّار الظاهر في الصفحة.
 *
 * الزائر يُحسب مرة واحدة فقط: نعلّم في جهازه إننا عددناه، فالرجوع
 * للموقع ما يزيد الرقم. والعدّاد ما يظهر إلا بعد ما يوصل رقمه، عشان
 * ما يومض صفر أول ما تفتح الصفحة.
 */
export default function Visits() {
  const [n, setN] = useState<number | null>(null);

  useEffect(() => {
    const KEY = "tklm.counted";
    let counted = false;
    try {
      counted = localStorage.getItem(KEY) === "1";
    } catch {
      /* تصفّح خاص */
    }

    (async () => {
      try {
        const res = await fetch("/api/v1/visits", {
          method: counted ? "GET" : "POST",
        });
        const json = await res.json();
        const v = Number(json?.data?.visits);
        if (Number.isFinite(v) && v > 0) setN(v);
        if (!counted) {
          try {
            localStorage.setItem(KEY, "1");
          } catch {
            /* تصفّح خاص */
          }
        }
      } catch {
        /* العدّاد تفصيل — ما يستاهل رسالة خطأ */
      }
    })();
  }, []);

  if (n === null) return null;

  return (
    <p className="text-[12px] font-light text-mist/45">
      زارنا{" "}
      <span className="font-medium text-champagne/80 tabular-nums">
        {n.toLocaleString("ar-SA")}
      </span>{" "}
      {n === 1 ? "شخص" : n === 2 ? "شخصان" : n <= 10 ? "أشخاص" : "شخص"}
    </p>
  );
}
