import { BrandMark } from "@/components/brand-mark"

export function CapabilitiesPage() {
  return (
    <div className="flex min-h-[64svh] items-center justify-center py-8">
      <div className="w-full max-w-[620px]">
        <span className="grid size-11 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-[0_16px_30px_-20px_color-mix(in_oklab,var(--primary)_90%,transparent)]">
          <BrandMark className="size-6" />
        </span>

        <p className="mt-7 font-heading text-[17px] leading-[1.65] font-medium tracking-[-0.01em] text-foreground sm:text-[18.5px]">
          MoneyFlow was built so that one person&rsquo;s money can be followed in a single place:
          income and expenses are recorded as they happen, accounts and transfers stay current,
          budgets and savings goals show how the month is going, and bills are tracked before they
          fall due.
        </p>

        <p className="mt-5 text-[14.5px] leading-[1.7] text-muted-foreground">
          Every figure on every screen is calculated from those records, so the totals always match
          what was actually entered. The screens stay plain for that reason — opening the app should
          answer one question quickly: where does this month stand?
        </p>
      </div>
    </div>
  )
}
