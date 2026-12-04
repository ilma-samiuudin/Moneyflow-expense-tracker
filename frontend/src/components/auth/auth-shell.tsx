import type { ReactNode } from "react"
import { BrandLockup } from "@/components/brand-lockup"
import { useInspectDepth } from "@/hooks/use-inspect-depth"

const POINTS = ["Email and password sign-in", "Income and expense records", "Period totals"]

/**
 * Shared frame for /login and /register: a brand panel on desktop, a compact
 * strip on mobile, and one bounded credential card.
 */
export function AuthShell({
  heading,
  description,
  children,
}: {
  heading: string
  description: string
  children: ReactNode
}) {
  const cardRef = useInspectDepth<HTMLDivElement>(0.3)

  return (
    <div className="auth-shell">
      <aside className="auth-brand-panel" aria-label="MoneyFlow">
        <BrandLockup size="lg" subtitle="Personal Finance" />

        <div>
          <p className="max-w-[17ch] font-heading text-[26px] leading-[1.2] font-semibold tracking-tight">
            Track income, expenses, and balance.
          </p>
          <ul className="mt-6 flex flex-col gap-2">
            {POINTS.map((point) => (
              <li key={point} className="auth-point">
                {point}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-[12.5px] text-muted-foreground">MoneyFlow</p>
      </aside>

      <div className="auth-brand-strip">
        <BrandLockup size="sm" />
      </div>

      <main className="auth-region">
        <div ref={cardRef} className="auth-card glass-card inspect-depth p-6 sm:p-7">
          <h1 className="font-heading text-[20px] font-semibold tracking-tight">{heading}</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">{description}</p>
          <div className="mt-6 flex flex-col gap-4">{children}</div>
        </div>
      </main>
    </div>
  )
}
