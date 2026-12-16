/** رموز خطية رفيعة، واحد لكل موضوع. ترث لون النص المحيط بها. */
export default function TopicIcon({ id, className = "" }: { id: string; className?: string }) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.25,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true,
  };

  if (id === "interview")
    return (
      <svg {...common}>
        <rect x="2.5" y="7" width="19" height="13" rx="2.5" />
        <path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7" />
        <path d="M2.5 12.5h19" />
      </svg>
    );

  if (id === "travel")
    return (
      <svg {...common}>
        <path d="M3 13.5l8-1.5 4.5-7a1.6 1.6 0 0 1 2.8 1.6L15 13l5.5-1a1.3 1.3 0 0 1 .6 2.5l-6.4 2.2-2 3.8a1 1 0 0 1-1.8-.1l-1-3-3-1a1 1 0 0 1-.1-1.8z" />
      </svg>
    );

  if (id === "medical")
    return (
      <svg {...common}>
        <path d="M2.5 12.5h4l2-4 3.5 7.5 2.5-5 1.5 1.5h5.5" />
        <path d="M18.5 4.5v4M16.5 6.5h4" />
      </svg>
    );

  if (id === "free")
    return (
      <svg {...common}>
        <path d="M12 3.5a3 3 0 0 1 3 3v.3a3 3 0 0 1 1.8 5.1 3 3 0 0 1-2 5.1A3 3 0 0 1 12 20.5a3 3 0 0 1-2.8-3.5 3 3 0 0 1-2-5.1A3 3 0 0 1 9 7.8v-.3a3 3 0 0 1 3-4z" />
        <path d="M12 7.5v13" />
      </svg>
    );

  return (
    <svg {...common}>
      <path d="M3.5 11.5a7.5 6.5 0 1 1 4 5.8L3.5 18.5l.9-3a6.2 6.2 0 0 1-.9-4z" />
      <path d="M8.5 10.5h7M8.5 13.5h4" />
    </svg>
  );
}
