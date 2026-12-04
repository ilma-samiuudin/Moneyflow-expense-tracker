import { CalendarClock, PiggyBank, ShieldCheck, WalletCards } from "lucide-react"
import { formatMoney } from "@/lib/format"
import type { SafeToSpend } from "@/lib/types"
import { useInspectDepth } from "@/hooks/use-inspect-depth"

export function SafeToSpendPanel({ summary }: { summary: SafeToSpend }) {
  const shortfall = summary.safe_to_spend < 0
  const panelRef = useInspectDepth<HTMLElement>()

  return (
    <section ref={panelRef} className={`dashboard-surface inspect-depth dashboard-enter dashboard-enter-4 grid gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(190px,.85fr)_1.5fr] lg:items-center ${shortfall ? "border-expense/30" : ""}`}>
      <div className="min-w-0">
        <div className="flex items-center gap-2.5">
          <span className={`grid size-9 place-items-center rounded-xl border ${shortfall ? "border-expense/20 bg-expense/10 text-expense" : "border-primary/15 bg-primary/10 text-primary"}`}>
            <ShieldCheck className="size-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em]">Safe to spend</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">Next {summary.period_days} days</p>
          </div>
        </div>
        <p className={`display mt-4 max-w-full overflow-hidden text-[clamp(22px,7vw,32px)] leading-none font-semibold tabular ${shortfall ? "text-expense" : "text-foreground"}`}>
          {formatMoney(summary.safe_to_spend)}
        </p>
        <p className="mt-2.5 max-w-[360px] text-[11.5px] leading-relaxed text-muted-foreground">
          {shortfall
            ? "Bills and planned savings are above your available cash."
          : "After recurring bills and deadline-based goal savings."}
        </p>
      </div>

      <dl className="grid grid-cols-1 gap-2 border-t border-border/60 pt-4 sm:grid-cols-3 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
        <div className="min-w-0 rounded-xl border border-border/60 bg-background/45 px-3 py-2.5">
          <dt className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            <WalletCards className="size-3.5" aria-hidden="true" /> Available cash
          </dt>
          <dd className="tabular mt-1 text-[13px] font-semibold">{formatMoney(summary.available_balance)}</dd>
        </div>
        <div className="min-w-0 rounded-xl border border-border/60 bg-background/45 px-3 py-2.5">
          <dt className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            <CalendarClock className="size-3.5" aria-hidden="true" /> Recurring bills · {summary.bills_count}
          </dt>
          <dd className="tabular mt-1 text-[13px] font-semibold">− {formatMoney(summary.upcoming_bills)}</dd>
        </div>
        <div className="min-w-0 rounded-xl border border-border/60 bg-background/45 px-3 py-2.5">
          <dt className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            <PiggyBank className="size-3.5" aria-hidden="true" /> Goal savings · {summary.goals_count}
          </dt>
          <dd className="tabular mt-1 text-[13px] font-semibold">− {formatMoney(summary.planned_savings)}</dd>
        </div>
      </dl>
    </section>
  )
}
