import { useState, type ReactNode } from "react"
import { motion, useReducedMotion } from "motion/react"
import { Check, Pencil, Target, WalletCards } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { formatMoney, formatMonth } from "@/lib/format"
import { CHART_COLORS, EXPENSE_COLOR, INCOME_COLOR } from "@/lib/palette"
import { useSetBudget } from "@/lib/queries"
import type { BudgetStatus, Goal } from "@/lib/types"
import { useInspectDepth } from "@/hooks/use-inspect-depth"

function Ring({
  percent,
  size,
  stroke,
  color,
  children,
}: {
  percent: number
  size: number
  stroke: number
  color: string
  children: ReactNode
}) {
  const reduce = useReducedMotion()
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const clamped = Math.min(Math.max(percent, 0), 100)
  const offset = circumference - (clamped / 100) * circumference

  return (
    <div className="budget-panel-ring relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--border)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: reduce ? 0 : 0.6, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  )
}

export function BudgetPanel({
  budget,
  goals,
  month,
}: {
  budget: BudgetStatus | null
  goals: Goal[]
  month: string
}) {
  const [editing, setEditing] = useState(false)
  const [limit, setLimit] = useState("")
  const setBudget = useSetBudget()
  const panelRef = useInspectDepth<HTMLElement>()

  const spent = budget ? Number(budget.total_spent) : 0
  const monthlyLimit = budget ? Number(budget.monthly_limit) : 0
  const percent = monthlyLimit > 0 ? (spent / monthlyLimit) * 100 : 0
  const overBudget = monthlyLimit > 0 && spent > monthlyLimit

  const submitBudget = () => {
    const value = Number(limit)
    if (!value || value <= 0) return
    setBudget.mutate(
      { month, limit: value },
      {
        onSuccess: () => {
          setEditing(false)
          setLimit("")
        },
      },
    )
  }

  return (
    <section ref={panelRef} className="dashboard-surface inspect-depth dashboard-enter dashboard-enter-9 flex h-full flex-col p-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-[13px] font-semibold">
          <span className="grid size-7 place-items-center rounded-lg border border-amber-500/20 bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <WalletCards className="size-3.5" aria-hidden="true" />
          </span>
          Budget <span className="text-muted-foreground">· {formatMonth(month)}</span>
        </h2>
        {!editing && (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 gap-1.5 px-2 text-[11px] text-muted-foreground"
            onClick={() => {
              setEditing(true)
              setLimit(monthlyLimit ? String(monthlyLimit) : "")
            }}
          >
            <Pencil className="size-3" />
            {budget ? "Edit" : "Set budget"}
          </Button>
        )}
      </div>

      {editing ? (
        <div className="mt-4 flex items-center gap-2">
          <Input
            type="number"
            inputMode="decimal"
            min={1}
            step="0.01"
            placeholder="Monthly limit"
            value={limit}
            onChange={(event) => setLimit(event.target.value)}
            className="h-9"
            aria-label="Monthly budget limit"
          />
          <Button
            size="icon"
            className="size-9 shrink-0"
            onClick={submitBudget}
            disabled={setBudget.isPending}
            aria-label="Save budget"
          >
            <Check className="size-4" />
          </Button>
        </div>
      ) : null}

      <div className="mt-4 mb-5 flex flex-col items-center gap-4 rounded-xl border border-border/60 bg-background/35 px-3 py-4">
        <Ring
          percent={percent}
          size={116}
          stroke={9}
          color={overBudget ? EXPENSE_COLOR : INCOME_COLOR}
        >
          <p className="tabular text-[17px] font-semibold leading-none">
            {monthlyLimit > 0 ? `${Math.round(percent)}%` : "—"}
          </p>
          <p className="mt-1 text-[10px] text-muted-foreground">used</p>
        </Ring>

        <div className="grid w-full min-w-0 grid-cols-2 gap-2 text-center">
          {monthlyLimit > 0 ? (
            <>
              <div className="rounded-lg border border-border/50 bg-card/55 px-2 py-2">
                <p className="text-[11px] text-muted-foreground">Spent</p>
                <p className="tabular text-[15px] font-semibold">{formatMoney(spent)}</p>
              </div>
              <div className="rounded-lg border border-border/50 bg-card/55 px-2 py-2">
              <p className="text-[11px] text-muted-foreground">
                {overBudget ? "Over by" : "Remaining"}
              </p>
              <p
                className={
                  overBudget
                    ? "tabular text-[13px] font-medium text-expense"
                    : "tabular text-[13px] font-medium"
                }
              >
                {formatMoney(Math.abs(monthlyLimit - spent))}
              </p>
              </div>
              <p className="col-span-2 text-[11px] text-muted-foreground">
                Limit <span className="tabular">{formatMoney(monthlyLimit)}</span>
              </p>
            </>
          ) : (
            <>
              <p className="col-span-2 text-[12.5px] text-muted-foreground">No budget set for this month.</p>
              <p className="col-span-2 tabular text-[15px] font-semibold">{formatMoney(spent)} spent</p>
            </>
          )}
        </div>
      </div>

      {goals.length > 0 && (
        <div className="mt-auto border-t border-border/60 pt-4">
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Target className="size-3" />
            Goals
          </div>
          <ul className="mt-2 flex items-center gap-4">
            {goals.slice(0, 2).map((goal) => (
              <li key={goal.id} className="flex items-center gap-2">
                <Ring
                  percent={goal.progress_percent}
                  size={46}
                  stroke={4}
                  color={CHART_COLORS[0]}
                >
                  <span className="tabular text-[9px] font-semibold">
                    {Math.round(goal.progress_percent)}%
                  </span>
                </Ring>
                <div className="min-w-0">
                  <p className="truncate text-[11.5px] font-medium">{goal.name}</p>
                  <p className="tabular text-[10.5px] text-muted-foreground">
                    {formatMoney(goal.saved_amount)} / {formatMoney(goal.target_amount)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
