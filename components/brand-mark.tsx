/** Nutri AI brand mark — a simple sprout in brand green. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      role="img"
      aria-label="Nutri AI"
      fill="none"
    >
      <rect width="32" height="32" rx="8" fill="#16A34A" />
      <path
        d="M16 24V14"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M16 16c0-3.3-2.7-6-6-6-.6 0-1 .4-1 1 0 3.3 2.7 6 6 6 .6 0 1-.4 1-1Z"
        fill="#FFFFFF"
      />
      <path
        d="M16 13c0-3 2.5-5.5 5.5-5.5.6 0 1 .4 1 1 0 3-2.5 5.5-5.5 5.5-.6 0-1-.4-1-1Z"
        fill="#BBF7D0"
      />
    </svg>
  );
}
