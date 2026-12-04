import { useEffect, useRef, useState } from "react"
import { animate, useReducedMotion } from "motion/react"
import { BalanceSeal } from "@/components/finance/balance-seal"
import { formatMoney, formatMonth } from "@/lib/format"
import type { InsightOverview } from "@/lib/types"
import { useInspectDepth } from "@/hooks/use-inspect-depth"
import { cn } from "@/lib/utils"

function useCountUp(value: number) {
  const [display, setDisplay] = useState(value)
  const reduce = useReducedMotion()
  const previous = useRef(value)
  const mounted = useRef(false)

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true
      setDisplay(value)
      previous.current = value
      return
    }

    if (reduce) {
      setDisplay(value)
      previous.current = value
      return
    }

    const controls = animate(previous.current, value, {
      duration: 0.5,
      ease: "easeOut",
      onUpdate: (latest) => setDisplay(latest),
      onComplete: () => {
        previous.current = value
      },
    })

    return () => controls.stop()
  }, [value, reduce])

  return display
}

function Counter({ value }: { value: number }) {
  const display = useCountUp(value)
  return <>{formatMoney(display)}</>
}

type MoneyTone = "income" | "expense" | "balance"

function MoneySection({
  label,
  value,
  support,
  tone,
  negative,
  savingsRate,
  column,
}: {
  label: string
  value: number
  support?: string
  tone: MoneyTone
  negative?: boolean
  savingsRate?: number
  column: "1" | "3" | "5"
}) {
  return (
    <div
      className={cn(
        "money-summary-section",
        `money-col-${column}`,
        tone === "balance" && "money-summary-hero",
      )}
    >
      <p className="money-label">{label}</p>
      <p
        className={cn(
          "money-amount min-w-0",
          tone === "income" && "text-income",
          negative && "text-expense",
        )}
      >
        <Counter value={value} />
      </p>
      <p className="money-support">{support ?? "\u00A0"}</p>
      {tone === "balance" ? (
        <BalanceSeal savingsRate={savingsRate ?? 0} positive={!negative} />
      ) : null}
    </div>
  )
}

/**
 * Period totals. Income, expense and net balance share one container, one
 * amount size and one baseline grid, so the arithmetic reads from arrangement.
 */
export function StatCards({ overview }: { overview: InsightOverview }) {
  const depthRef = useInspectDepth<HTMLDivElement>()
  const savingsRate = overview.total_income > 0 ? `${overview.savings_rate}%` : "—"

  return (
    <section aria-label="Period totals" className="dashboard-enter dashboard-enter-1">
      <div ref={depthRef} className="dashboard-surface inspect-depth overflow-hidden">
        <div className="money-summary">
          <span className="money-summary-hero-surface" aria-hidden="true" />

          <MoneySection column="1" label="Income" tone="income" value={overview.total_income} />

          <span className="money-gutter money-col-2" aria-hidden="true">
            −
          </span>

          <MoneySection
            column="3"
            label="Expense"
            tone="expense"
            value={overview.total_expense}
            support={`Avg ${formatMoney(overview.average_daily_spend)}/day`}
          />

          <span className="money-gutter money-col-4" aria-hidden="true">
            =
          </span>

          <MoneySection
            column="5"
            label="Net balance"
            tone="balance"
            value={overview.balance}
            negative={overview.balance < 0}
            savingsRate={overview.savings_rate}
            support={`Savings rate ${savingsRate}`}
          />
        </div>

        <div className="money-summary-footer">
          <span>{overview.transaction_count} transactions</span>
          <span>{formatMonth(overview.month)}</span>
        </div>
      </div>
    </section>
  )
}
