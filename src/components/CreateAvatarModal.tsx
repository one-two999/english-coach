"use client";

import { useState } from "react";
import Modal, { ModalHead } from "./Modal";
import type { Avatar } from "@/lib/types";

const VOICES = [
  { id: "warm-f", label: "دافئ — أنثى" },
  { id: "warm-m", label: "دافئ — ذكر" },
  { id: "clear-f", label: "واضح — أنثى" },
  { id: "clear-m", label: "واضح — ذكر" },
];

const GRADIENTS = [
  "linear-gradient(135deg,#fbcfe8,#a78bfa)",
  "linear-gradient(135deg,#bfdbfe,#3b82f6)",
  "linear-gradient(135deg,#bbf7d0,#10b981)",
  "linear-gradient(135deg,#fed7aa,#fb923c)",
  "linear-gradient(135deg,#ddd6fe,#6366f1)",
  "linear-gradient(135deg,#99f6e4,#14b8a6)",
];

export default function CreateAvatarModal({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (a: Avatar) => void;
}) {
  const [name, setName] = useState("");
  const [image, setImage] = useState("");
  const [voice, setVoice] = useState(VOICES[0].id);
  const [poseCount, setPoseCount] = useState(3);
  const [grad, setGrad] = useState(GRADIENTS[0]);
  const [error, setError] = useState("");

  function reset() {
    setName("");
    setImage("");
    setVoice(VOICES[0].id);
    setPoseCount(3);
    setGrad(GRADIENTS[0]);
    setError("");
  }

  function submit() {
    const n = name.trim();
    if (!n) return setError("اكتب اسماً للأفاتار.");
    if (image && !/^https:\/\//i.test(image))
      return setError("رابط الصورة لازم يبدأ بـ https://");

    onCreate({
      id: "custom-" + Date.now().toString(36),
      name: n,
      gradient: grad,
      custom: true,
      voiceId: voice,
      poses: Array.from({ length: poseCount }, (_, i) => ({
        id: `c${i}`,
        label: `Pose ${i + 1}`,
        image: image || undefined,
      })),
    });
    reset();
    onClose();
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 3_000_000) return setError("الصورة كبيرة — الحد 3 ميجا.");
    const reader = new FileReader();
    reader.onload = () => {
      setImage(String(reader.result));
      setError("");
    };
    reader.readAsDataURL(f);
  }

  return (
    <Modal open={open} onClose={onClose}>
      <ModalHead
        title="وجه جديد"
        sub="يُحفظ على جهازك وحدك"
        onClose={onClose}
      />

      <div className="space-y-4 px-5 py-5">
        <div
          className="h-32 w-full rounded-2xl bg-ink-3 bg-cover bg-center"
          style={
            image
              ? { backgroundImage: `url(${image})` }
              : { background: grad }
          }
        />

        <div>
          <label className="mb-2 block text-[12.5px] font-light text-mist">
            الاسم
          </label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="مثلاً: نورة"
            className="w-full rounded-xl border border-white/10 bg-ink-3 px-3.5 py-2.5 text-[14px] font-light text-paper outline-none transition placeholder:text-mist/40 focus:border-champagne/40"
          />
        </div>

        <div>
          <label className="mb-2 block text-[12.5px] font-light text-mist">
            صورة (رابط أو رفع)
          </label>
          <input
            value={image.startsWith("data:") ? "" : image}
            onChange={(e) => setImage(e.target.value)}
            placeholder="https://…"
            dir="ltr"
            className="w-full rounded-xl border border-white/10 bg-ink-3 px-3.5 py-2.5 text-left text-[13px] font-light text-paper outline-none transition placeholder:text-mist/40 focus:border-champagne/40"
          />
          <input
            type="file"
            accept="image/*"
            onChange={onFile}
            className="mt-2.5 block w-full text-[12px] font-light text-mist file:mr-3 file:rounded-lg file:border-0 file:bg-white/[0.07] file:px-3 file:py-2 file:text-[12px] file:font-medium file:text-paper"
          />
        </div>

        <div>
          <label className="mb-2 block text-[12.5px] font-light text-mist">
            لون البطاقة
          </label>
          <div className="flex flex-wrap gap-2">
            {GRADIENTS.map((x) => (
              <button
                key={x}
                onClick={() => setGrad(x)}
                style={{ background: x }}
                className={
                  "h-9 w-9 rounded-full ring-offset-2 ring-offset-ink-2 transition " +
                  (grad === x ? "ring-2 ring-champagne" : "ring-0")
                }
                aria-label="لون"
              />
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-2 block text-[12.5px] font-light text-mist">
              الصوت
            </label>
            <select
              value={voice}
              onChange={(e) => setVoice(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-ink-3 px-3 py-2.5 text-[13.5px] font-light text-paper outline-none focus:border-champagne/40"
            >
              {VOICES.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-[12.5px] font-light text-mist">
              عدد الأوضاع
            </label>
            <select
              value={poseCount}
              onChange={(e) => setPoseCount(Number(e.target.value))}
              className="w-full rounded-xl border border-white/10 bg-ink-3 px-3 py-2.5 text-[13.5px] font-light text-paper outline-none focus:border-champagne/40"
            >
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <p className="rounded-xl border border-red-400/20 bg-red-400/[0.07] px-3.5 py-2.5 text-[12.5px] font-light text-red-300">
            {error}
          </p>
        )}

        <button
          onClick={submit}
          className="w-full rounded-xl bg-champagne py-3.5 text-[14.5px] font-semibold text-ink transition hover:bg-[#f0d6b4]"
        >
          إضافة الوجه
        </button>
      </div>
    </Modal>
  );
}
