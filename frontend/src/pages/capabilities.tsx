import { BrandMark } from "@/components/brand-mark"
import { useInspectDepth } from "@/lib/use-inspect-depth"

export function CapabilitiesPage() {
  const stageRef = useInspectDepth<HTMLDivElement>(0.22)

  return (
    <div
      ref={stageRef}
      className="about-stage inspect-depth flex min-h-[68svh] items-center justify-center px-6 py-12 sm:px-10 lg:py-16"
    >
      <div className="about-stage-grid" aria-hidden="true" />

      <div className="relative flex w-full max-w-[660px] flex-col items-center text-center">
        <span className="grid size-11 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-[0_16px_30px_-20px_color-mix(in_oklab,var(--primary)_90%,transparent)]">
          <BrandMark className="size-6" />
        </span>

        <div className="about-figure" aria-hidden="true">
          <div className="about-figure-scene">
            <div className="about-figure-bars">
              <span className="about-bar about-bar-one" />
              <span className="about-bar about-bar-two" />
              <span className="about-bar about-bar-three" />
            </div>
            <span className="about-figure-plate" />
          </div>
        </div>

        <p className="mt-2 max-w-[56ch] font-heading text-[17px] leading-[1.6] font-medium tracking-[-0.01em] text-foreground sm:text-[18px]">
          MoneyFlow was built so that one person&rsquo;s money can be followed in a single place:
          income and expenses are recorded as they happen, accounts and transfers stay current,
          budgets and savings goals show how the month is going, and bills are tracked before they
          fall due.
        </p>

        <p className="mt-5 max-w-[52ch] text-[14px] leading-[1.7] text-muted-foreground">
          Every figure on every screen is calculated from those records, so the totals always match
          what was actually entered. The screens stay plain for that reason — opening the app should
          answer one question quickly: where does this month stand?
        </p>
      </div>
    </div>
  )
}
