import { BrandMark } from "@/components/brand-mark"
import { cn } from "@/lib/utils"

type LockupSize = "sm" | "md" | "lg"

const tileSize: Record<LockupSize, string> = {
  sm: "size-8 rounded-[11px]",
  md: "size-10 rounded-[14px]",
  lg: "size-12 rounded-2xl",
}

const markSize: Record<LockupSize, string> = {
  sm: "size-[17px]",
  md: "size-6",
  lg: "size-7",
}

const wordSize: Record<LockupSize, string> = {
  sm: "text-[13px]",
  md: "text-[13.5px]",
  lg: "text-[22px]",
}

const subtitleSize: Record<LockupSize, string> = {
  sm: "mt-0.5 text-[10.5px]",
  md: "mt-0.5 text-[10.5px]",
  lg: "mt-1 text-[12.5px]",
}

export function BrandLockup({
  size = "md",
  subtitle = null,
  className,
  markClassName,
}: {
  size?: LockupSize
  subtitle?: string | null
  className?: string
  markClassName?: string
}) {
  return (
    <div className={cn("flex min-w-0 items-center gap-2.5", className)}>
      <span
        className={cn(
          "grid shrink-0 place-items-center bg-primary text-primary-foreground",
          "shadow-[0_12px_24px_-16px_color-mix(in_oklab,var(--primary)_90%,transparent)]",
          tileSize[size],
        )}
        aria-hidden="true"
      >
        <BrandMark className={cn(markSize[size], markClassName)} />
      </span>
      <div className="min-w-0 leading-tight">
        <p className={cn("font-heading font-semibold tracking-tight", wordSize[size])}>
          MoneyFlow
        </p>
        {subtitle ? (
          <p className={cn("truncate font-medium text-muted-foreground", subtitleSize[size])}>
            {subtitle}
          </p>
        ) : null}
      </div>
    </div>
  )
}
