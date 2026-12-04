import { BrandLockup } from "@/components/brand-lockup"
import { useInspectDepth } from "@/hooks/use-inspect-depth"

export function CapabilitiesPage() {
  const stageRef = useInspectDepth<HTMLDivElement>(0.2)

  return (
    <div
      ref={stageRef}
      className="about-stage inspect-depth flex min-h-[56svh] items-center justify-center px-6 py-12 sm:px-10 lg:py-14"
    >
      <div className="about-stage-grid" aria-hidden="true" />

      <div className="relative flex w-full max-w-[620px] flex-col items-center text-center">
        <BrandLockup size="lg" subtitle="Personal Finance" className="justify-center" />

        <p className="mt-7 max-w-[54ch] font-heading text-[17px] leading-[1.6] font-medium tracking-[-0.01em] text-foreground sm:text-[18px]">
          MoneyFlow was built so that one person&rsquo;s money can be followed in a single place:
          income and expenses are recorded as they happen, accounts and transfers stay current,
          budgets and savings goals show how the month is going, and bills are tracked before they
          fall due.
        </p>

        <p className="mt-5 max-w-[50ch] text-[14px] leading-[1.7] text-muted-foreground">
          Every figure on every screen is calculated from those records, so the totals always match
          what was actually entered. The screens stay plain for that reason — opening the app should
          answer one question quickly: where does this month stand?
        </p>

        <span className="mt-8 h-px w-16 bg-border" aria-hidden="true" />
      </div>
    </div>
  )
}
