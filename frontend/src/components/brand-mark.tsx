import { cn } from "@/lib/utils"

/**
 * MoneyFlow monogram: one filled silhouette, broad outer stems and an open
 * central channel. Reads cleanly from a 16px favicon to a 40px shell tile.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      className={cn("size-[18px]", className)}
      aria-hidden="true"
    >
      <path d="M6 31V9h6l8 12.6L28 9h6v22h-6V15.6l-8 12.6-8-12.6V31H6Z" fill="currentColor" />
    </svg>
  )
}
