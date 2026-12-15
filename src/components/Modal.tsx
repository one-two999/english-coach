"use client";

import { useEffect } from "react";

export default function Modal({
  open,
  onClose,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/80 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className={
          "thin max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-ink-2 ring-1 ring-white/[0.08] sm:rounded-3xl " +
          (wide ? "sm:max-w-2xl" : "sm:max-w-lg")
        }
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

export function ModalHead({
  title,
  sub,
  onClose,
}: {
  title: string;
  sub?: string;
  onClose: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
      <div>
        <h2 className="text-[17px] font-medium text-paper">{title}</h2>
        {sub && <p className="mt-1 text-[12.5px] font-light text-mist">{sub}</p>}
      </div>
      <button
        onClick={onClose}
        aria-label="إغلاق"
        className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/[0.06] text-mist transition hover:bg-white/10 hover:text-paper"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}
