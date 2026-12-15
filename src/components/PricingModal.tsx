"use client";

import Modal, { ModalHead } from "./Modal";

const PLANS = [
  {
    id: "free",
    name: "تجربة",
    price: "مجاناً",
    minutes: 10,
    perks: ["10 دقائق شهرياً", "أفاتارات جاهزة", "جلسة واحدة في كل مرة"],
  },
  {
    id: "starter",
    name: "مبتدئ",
    price: "٧٥ ر.س / شهرياً",
    minutes: 150,
    perks: ["150 دقيقة", "أفاتارات مخصصة", "بدون علامة مائية"],
    featured: true,
  },
  {
    id: "pro",
    name: "احترافي",
    price: "٣٧٥ ر.س / شهرياً",
    minutes: 1000,
    perks: ["1000 دقيقة", "جلسات متعددة", "أولوية في المعالجة"],
  },
];

export default function PricingModal({
  open,
  onClose,
  onTopUp,
}: {
  open: boolean;
  onClose: () => void;
  onTopUp: (minutes: number) => void;
}) {
  return (
    <Modal open={open} onClose={onClose} wide>
      <ModalHead
        title="الباقات والرصيد"
        sub="اشحن دقائقك واختر ما يناسبك"
        onClose={onClose}
      />

      <div className="space-y-3 px-5 py-5">
        {PLANS.map((p) => (
          <div
            key={p.id}
            className={
              "rounded-2xl border p-4 transition " +
              (p.featured
                ? "border-gray-900 bg-gray-900 text-white"
                : "border-gray-200 bg-white")
            }
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[15px] font-bold">{p.name}</p>
                <p
                  className={
                    "mt-0.5 text-[13px] " +
                    (p.featured ? "text-gray-300" : "text-gray-500")
                  }
                >
                  {p.price}
                </p>
              </div>
              <button
                onClick={() => {
                  onTopUp(p.minutes);
                  onClose();
                }}
                className={
                  "shrink-0 rounded-xl px-4 py-2 text-[13px] font-bold transition " +
                  (p.featured
                    ? "bg-white text-gray-900 hover:bg-gray-100"
                    : "bg-gray-900 text-white hover:bg-gray-800")
                }
              >
                {p.id === "free" ? "تفعيل" : "اشترك"}
              </button>
            </div>

            <ul
              className={
                "mt-3 space-y-1.5 text-[12.5px] " +
                (p.featured ? "text-gray-200" : "text-gray-600")
              }
            >
              {p.perks.map((x) => (
                <li key={x} className="flex items-center gap-2">
                  <svg
                    viewBox="0 0 24 24"
                    className="h-3.5 w-3.5 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                  {x}
                </li>
              ))}
            </ul>
          </div>
        ))}

        <p className="rounded-xl bg-amber-50 px-4 py-3 text-[12px] leading-relaxed text-amber-800">
          الرصيد محفوظ على هذا الجهاز فقط. لتفعيل دفع حقيقي عبر ميسر أو Stripe
          تحتاج قاعدة بيانات وحساب مستخدمين — الواجهة جاهزة للربط.
        </p>
      </div>
    </Modal>
  );
}
