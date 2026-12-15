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
  const [json, setJson] = useState<string>("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    fetch("/api/v1/avatars/public")
      .then((r) => r.json())
      .then((d) => {
        const trimmed = {
          ...d,
          data: {
            ...d.data,
            avatars: (d.data?.avatars ?? []).slice(0, 2),
          },
        };
        setJson(JSON.stringify(trimmed, null, 2));
      })
      .catch((e) => setJson(JSON.stringify({ error: String(e) }, null, 2)))
      .finally(() => setLoading(false));
  }, [open]);

  return (
    <Modal open={open} onClose={onClose} wide>
      <ModalHead
        title="واجهة برمجية عامة"
        sub="جرّب الطلب وشوف الرد الحقيقي"
        onClose={onClose}
      />

      <div className="space-y-4 px-5 py-5">
        <div className="flex items-center gap-2 rounded-xl bg-[#1e2229] px-4 py-3">
          <span className="rounded-md bg-emerald-400/15 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-400">
            GET
          </span>
          <code className="font-mono text-[12.5px] text-gray-300" dir="ltr">
            /api/v1/avatars/public
          </code>
        </div>

        <div>
          <p className="mb-2 text-[12.5px] font-semibold text-gray-700">
            الرد (أول عنصرين)
          </p>
          <pre
            dir="ltr"
            className="thin max-h-80 overflow-auto rounded-xl bg-[#0f1115] p-4 font-mono text-[11.5px] leading-relaxed text-gray-200"
          >
            {loading ? "// جاري الجلب…" : json}
          </pre>
        </div>

        <div className="rounded-xl bg-gray-50 p-4 text-[12.5px] leading-relaxed text-gray-600">
          <p className="mb-2 font-semibold text-gray-800">ملاحظات</p>
          <p>
            <code className="font-mono text-[11.5px]">source: &quot;demo&quot;</code> يعني
            القائمة محلية تجريبية. أضف{" "}
            <code className="font-mono text-[11.5px]">AVATAR_API_KEY</code> في
            متغيرات البيئة وتتحول إلى{" "}
            <code className="font-mono text-[11.5px]">&quot;live&quot;</code> مع أفاتارات
            حقيقية.
          </p>
        </div>
      </div>
    </Modal>
  );
}
