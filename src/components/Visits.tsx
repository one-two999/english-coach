"use client";

import { useEffect, useState } from "react";

const SEEN = "tklm.counted";
const LAST = "tklm.lastCount";

/**
 * عدّاد الزوّار الظاهر في الصفحة.
 *
 * بدون مخزن دائم يصفّر العدّاد مع كل نشر، فيبقى الزائر القديم غير
 * محسوب ويشوف صفراً. نحتفظ بآخر رقم شافه، وإذا نزل رقم الخادم تحته
 * نعرف إنه صفّر فنعيد حسابه — فيتعافى العدّاد لحاله بدل ما يختفي.
 */
export default function Visits() {
  const [n, setN] = useState<number | null>(null);

  useEffect(() => {
    const read = (k: string) => {
      try {
        return localStorage.getItem(k);
      } catch {
        return null;
      }
    };
    const write = (k: string, v: string) => {
      try {
        localStorage.setItem(k, v);
      } catch {
        /* تصفّح خاص */
      }
    };

    (async () => {
      const counted = read(SEEN) === "1";
      const last = Number(read(LAST)) || 0;

      const ask = async (method: "GET" | "POST") => {
        const res = await fetch("/api/v1/visits", { method });
        const json = await res.json();
        return Number(json?.data?.visits);
      };

      try {
        let v = await ask(counted ? "GET" : "POST");

        // الخادم رجع أقل مما شفنا: صفّر، فنحسب نفسنا من جديد
        if (counted && Number.isFinite(v) && v < last) {
          v = await ask("POST");
        }

        if (!Number.isFinite(v) || v < 1) return;

        setN(v);
        write(SEEN, "1");
        write(LAST, String(v));
      } catch {
        /* العدّاد تفصيل — ما يستاهل رسالة خطأ */
      }
    })();
  }, []);

  if (n === null) return null;

  return (
    <p className="text-[12px] font-light text-mist/45">
      زارنا{" "}
      <span className="font-medium tabular-nums text-champagne/80">
        {n.toLocaleString("ar-SA")}
      </span>{" "}
      {n === 1 ? "شخص" : n === 2 ? "شخصان" : n <= 10 ? "أشخاص" : "شخص"}
    </p>
  );
}
