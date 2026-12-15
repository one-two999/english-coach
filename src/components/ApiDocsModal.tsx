"use client";

import { useEffect, useState } from "react";
import Modal, { ModalHead } from "./Modal";

export default function ApiDocsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [json, setJson] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    fetch("/api/v1/avatars/public")
      .then((r) => r.json())
      .then((d) =>
        setJson(
          JSON.stringify(
            { ...d, data: { ...d.data, avatars: (d.data?.avatars ?? []).slice(0, 1) } },
            null,
            2
          )
        )
      )
      .catch((e) => setJson(JSON.stringify({ error: String(e) }, null, 2)))
      .finally(() => setLoading(false));
  }, [open]);

  return (
    <Modal open={open} onClose={onClose} wide>
      <ModalHead title="الواجهة البرمجية" sub="عامة، بدون مفتاح" onClose={onClose} />

      <div className="space-y-5 px-5 py-5">
        <div className="flex items-center gap-2.5 rounded-xl bg-ink-3 px-4 py-3">
          <span className="rounded-md bg-champagne/15 px-2 py-0.5 text-[11px] font-semibold text-champagne">
            GET
          </span>
          <code className="text-[12.5px] font-light text-mist" dir="ltr">
            /api/v1/avatars/public
          </code>
        </div>

        <pre
          dir="ltr"
          className="thin max-h-80 overflow-auto rounded-xl bg-ink px-4 py-4 text-[11.5px] font-light leading-relaxed text-mist ring-1 ring-white/[0.05]"
        >
          {loading ? "جاري الجلب…" : json}
        </pre>

        <p className="text-[12.5px] font-light leading-[1.9] text-mist">
          ترجع قائمة الوجوه المتاحة. قيمة <span className="text-champagne">source</span>{" "}
          تبيّن إن كانت الوجوه حقيقية من المزوّد أو تجريبية محلية.
        </p>
      </div>
    </Modal>
  );
}
