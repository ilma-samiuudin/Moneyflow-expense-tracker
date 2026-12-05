import type { ReactNode } from "react"
import { BrandLockup } from "@/components/brand-lockup"
import { useInspectDepth } from "@/hooks/use-inspect-depth"
import { ChartNoAxesCombined, PiggyBank, WalletCards } from "lucide-react"

const POINTS = [
  { label: "Track your income and expenses", icon: WalletCards },
  { label: "Manage your budgets and saving goals", icon: PiggyBank },
  { label: "Get insights into spending habits", icon: ChartNoAxesCombined },
]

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
  const brandRef = useInspectDepth<HTMLElement>(0.22)

  return (
    <div className="auth-shell">
      <aside ref={brandRef} className="auth-brand-panel inspect-depth" aria-label="MoneyFlow">
        <span className="auth-brand-orb auth-brand-orb-one" aria-hidden="true" />
        <span className="auth-brand-orb auth-brand-orb-two" aria-hidden="true" />
        <BrandLockup size="lg" subtitle="Personal Finance" />

        <div className="auth-brand-copy">
          <p className="auth-brand-eyebrow">YOUR FINANCIAL CLARITY</p>
          <p className="max-w-[14ch] font-heading text-[30px] leading-[1.14] font-semibold tracking-[-0.035em]">
            Take control of your money.
          </p>
          <ul className="mt-7 flex flex-col gap-3">
            {POINTS.map(({ label, icon: Icon }) => (
              <li key={label} className="auth-point">
                <span className="auth-point-icon" aria-hidden="true">
                  <Icon className="size-[15px]" strokeWidth={1.9} />
                </span>
                <span>{label}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="auth-brand-footer">
          <span className="auth-brand-footer-dot" aria-hidden="true" />
          Built for everyday decisions
        </p>
      </aside>

      <div className="auth-brand-strip">
        <BrandLockup size="sm" subtitle="Personal finance, simplified." />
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
