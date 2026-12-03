import { cn } from "@/lib/utils"

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      className={cn("size-[18px]", className)}
      aria-hidden="true"
    >
      <path
        d="M8 13.5A3.5 3.5 0 0 1 11.5 10H31a3 3 0 0 1 3 3v16a3 3 0 0 1-3 3H11a4 4 0 0 1-4-4V13.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M8.5 15H31" stroke="currentColor" strokeWidth="2" />
      <path
        d="M25 23.5h10v6H25a3 3 0 1 1 0-6Z"
        fill="color-mix(in oklab, currentColor 16%, transparent)"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <circle cx="27" cy="26.5" r="1" fill="var(--mint)" />
      <path d="m12 24 4-4 3 2 5-6m0 0v4m0-4h-4" stroke="var(--mint)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
