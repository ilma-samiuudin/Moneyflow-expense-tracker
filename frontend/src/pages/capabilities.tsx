import { BrandMark } from "@/components/brand-mark"
import { useInspectDepth } from "@/lib/use-inspect-depth"

export function CapabilitiesPage() {
  const stageRef = useInspectDepth<HTMLDivElement>(0.3)

  return (
    <div ref={stageRef} className="about-stage inspect-depth flex min-h-[64svh] items-center px-6 py-10 sm:px-9 lg:px-12">
      <div className="about-stage-grid" aria-hidden="true" />

      <div className="relative grid w-full items-center gap-10 lg:grid-cols-[minmax(0,1fr)_188px]">
        <div className="max-w-[560px]">
          <span className="grid size-11 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-[0_16px_30px_-20px_color-mix(in_oklab,var(--primary)_90%,transparent)]">
            <BrandMark className="size-6" />
          </span>

          <p className="mt-6 font-heading text-[17px] leading-[1.62] font-medium tracking-[-0.01em] text-foreground sm:text-[18.5px]">
            MoneyFlow was built so that one person&rsquo;s money can be followed in a single place:
            income and expenses are recorded as they happen, accounts and transfers stay current,
            budgets and savings goals show how the month is going, and bills are tracked before they
            fall due.
          </p>

          <p className="mt-4 text-[14.5px] leading-[1.7] text-muted-foreground">
            Every figure on every screen is calculated from those records, so the totals always match
            what was actually entered. The screens stay plain for that reason — opening the app
            should answer one question quickly: where does this month stand?
          </p>
        </div>

        <div className="about-3d" aria-hidden="true">
          <div className="about-3d-scene">
            <span className="about-3d-ring" />
            <span className="about-slab about-slab-top" />
            <span className="about-slab about-slab-mid" />
            <span className="about-slab about-slab-base" />
            <span className="about-3d-shadow" />
          </div>
        </div>
      </div>
    </div>
  )
}
