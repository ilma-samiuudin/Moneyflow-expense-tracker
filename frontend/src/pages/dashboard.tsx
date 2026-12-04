import { Suspense, lazy, useState } from "react"
import { Activity, AlertTriangle, ArrowRight, CalendarClock, PieChart } from "lucide-react"
import { Link } from "react-router-dom"
import { StatCards } from "@/components/finance/stat-cards"

// Recharts is the heaviest dependency in the app; keep it out of the first paint.
const TrendChart = lazy(() =>
  import("@/components/finance/charts").then((module) => ({ default: module.TrendChart })),
)
const CategoryDonut = lazy(() =>
  import("@/components/finance/charts").then((module) => ({ default: module.CategoryDonut })),
)
import { BudgetPanel } from "@/components/finance/budget-panel"
import { SafeToSpendPanel } from "@/components/finance/safe-to-spend"
import { RecentTransactions } from "@/components/finance/recent-transactions"
import { TransactionDrawer } from "@/components/transaction-drawer"
import { Skeleton } from "@/components/ui/skeleton"
import { formatDate, formatMoney, formatMonth } from "@/lib/format"
import { apiErrorMessage } from "@/lib/api"
import { useCategories, useDashboard, useRecurring, useTopCategories, useTrend } from "@/lib/queries"
import type { Transaction } from "@/lib/types"
import { usePrefsStore } from "@/store/prefs"
import { useInspectDepth } from "@/hooks/use-inspect-depth"

function isDueToday(value: string) {
  const due = new Date(value)
  const today = new Date()
  return due.getFullYear() === today.getFullYear()
    && due.getMonth() === today.getMonth()
    && due.getDate() === today.getDate()
}

function daysUntilDue(value: string) {
  const due = new Date(value)
  const today = new Date()
  const dueDay = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime()
  const todayDay = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()
  return Math.round((dueDay - todayDay) / 86_400_000)
}

export function DashboardPage() {
  const month = usePrefsStore((state) => state.month)
  const dashboard = useDashboard(month)
  const trend = useTrend(6)
  const topCategories = useTopCategories(month)
  const categories = useCategories()
  const recurring = useRecurring()

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [selected, setSelected] = useState<Transaction | null>(null)
  const paymentRef = useInspectDepth<HTMLElement>()
  const trendRef = useInspectDepth<HTMLElement>()
  const donutRef = useInspectDepth<HTMLElement>()

  const openEdit = (transaction: Transaction) => {
    setSelected(transaction)
    setDrawerOpen(true)
  }

  if (dashboard.isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-[184px] rounded-2xl" />
        <div className="grid gap-4 lg:grid-cols-[1.8fr_1fr]">
          <Skeleton className="h-[300px] rounded-xl" />
          <Skeleton className="h-[300px] rounded-xl" />
        </div>
        <div className="grid gap-4 lg:grid-cols-[1.8fr_1fr]">
          <Skeleton className="h-[292px] rounded-xl" />
          <Skeleton className="h-[292px] rounded-xl" />
        </div>
      </div>
    )
  }

  if (dashboard.isError || !dashboard.data) {
    return (
      <div className="glass-card flex flex-col items-start gap-3 p-6">
        <div>
          <p className="text-[13px] font-medium">Could not load the dashboard.</p>
          <p className="mt-1 text-[13px] text-muted-foreground">
            {apiErrorMessage(dashboard.error, "Please try again in a moment.")}
          </p>
        </div>
        <button
          type="button"
          className="rounded-md border border-border px-3 py-1.5 text-[12px] font-medium transition-colors hover:bg-muted"
          onClick={() => void dashboard.refetch()}
        >
          Try again
        </button>
      </div>
    )
  }

  const { overview, recent_transactions, budget, goals, safe_to_spend } = dashboard.data
  const upcomingPayments = (recurring.data ?? [])
    .filter((rule) => rule.is_active && rule.type === "expense")
    .filter((rule) => rule.payment_status !== "paid")
    .filter((rule) => daysUntilDue(rule.next_run_date) >= 0 && daysUntilDue(rule.next_run_date) <= 30)
    .sort((a, b) => daysUntilDue(a.next_run_date) - daysUntilDue(b.next_run_date))
    .slice(0, 1)
  const nextPayment = upcomingPayments[0]
  const nextPaymentDaysLeft = nextPayment ? daysUntilDue(nextPayment.next_run_date) : 0
  const nextPaymentDueToday = nextPayment ? isDueToday(nextPayment.next_run_date) : false
  const nextPaymentDueSoon = nextPaymentDaysLeft <= 3

  return (
    <div className="flex flex-col gap-4">
      <div className="animate-in fade-in slide-in-from-bottom-1 duration-500 motion-reduce:animate-none">
        <StatCards overview={overview} />
      </div>
      <SafeToSpendPanel summary={safe_to_spend} />

      <section
        ref={paymentRef}
        className={`payment-alert-card inspect-depth dashboard-enter dashboard-enter-5 relative overflow-hidden rounded-2xl border p-4 sm:p-5 ${
          nextPayment
            ? "border-red-500/25 bg-gradient-to-br from-red-500/[0.12] via-card/95 to-card shadow-[0_18px_48px_-28px_rgba(239,68,68,0.55)]"
            : "glass-card"
        }`}
        aria-label="Next payment reminder"
      >
        {nextPayment && (
          <>
            <div className="pointer-events-none absolute -right-12 -top-20 size-56 rounded-full bg-red-500/[0.09] blur-3xl" aria-hidden="true" />
            <div className="pointer-events-none absolute -bottom-20 left-1/3 size-40 rounded-full bg-orange-400/[0.05] blur-3xl" aria-hidden="true" />
          </>
        )}
        <div className="relative flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {nextPayment ? (
              <span className="relative grid size-10 place-items-center rounded-xl border border-red-500/20 bg-red-500/10 text-red-600 dark:text-red-400">
                <span className="absolute -inset-1 rounded-2xl border border-red-500/20 animate-ping motion-reduce:animate-none" aria-hidden="true" />
                <AlertTriangle className="relative size-[18px]" aria-hidden="true" />
              </span>
            ) : (
              <CalendarClock className="size-4 text-primary" aria-hidden="true" />
            )}
            <div>
              <h2 className={`text-[13px] font-bold tracking-[0.04em] ${nextPayment ? "text-red-700 dark:text-red-300" : ""}`}>
                {nextPayment ? "PAYMENT ALERT" : "Upcoming payments"}
              </h2>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {nextPayment ? "Your next scheduled payment" : "Bills and recurring expenses due next"}
              </p>
            </div>
          </div>
          <Link to="/recurring" className="relative inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground">
            View all <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
        </div>
        {recurring.isLoading ? (
          <p className="relative mt-4 text-[12px] text-muted-foreground">Loading next payment…</p>
        ) : !nextPayment ? (
          <p className="mt-4 text-[12px] text-muted-foreground">No upcoming payments.</p>
        ) : (
          <div className="relative mt-5 flex flex-wrap items-center gap-3 rounded-xl border border-red-500/15 bg-background/45 p-3 sm:gap-4 sm:p-4">
            <div className="grid min-w-[62px] place-items-center rounded-xl border border-red-500/20 bg-red-500/[0.07] px-2.5 py-2">
              <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-red-600 dark:text-red-400">
                {new Date(nextPayment.next_run_date).toLocaleDateString("en-PK", { month: "short" })}
              </span>
              <span className="tabular text-[25px] font-bold leading-none tracking-tight">
                {new Date(nextPayment.next_run_date).getDate()}
              </span>
            </div>
            <div className="min-w-[130px] flex-1">
              <p className="truncate text-[14px] font-semibold tracking-tight">
                {nextPayment.description || "Bill or subscription"}
              </p>
              <p className="mt-1 text-[10.5px] text-muted-foreground">
                {nextPayment.kind === "subscription" ? "Subscription" : nextPayment.kind === "bill" ? "Bill" : "Expense"}
                {" · "}{formatDate(nextPayment.next_run_date)}
              </p>
            </div>
            <div className="ml-auto flex flex-col items-end gap-1.5">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ring-1 ring-inset ${
                nextPaymentDueSoon
                  ? "bg-red-500/10 text-red-700 ring-red-500/25 dark:text-red-300"
                  : "bg-amber-500/10 text-amber-700 ring-amber-500/25 dark:text-amber-300"
              }`}>
                {nextPaymentDueSoon && <AlertTriangle className="size-3" aria-hidden="true" />}
                {nextPaymentDueToday
                  ? "Due today"
                  : `Due in ${nextPaymentDaysLeft} ${nextPaymentDaysLeft === 1 ? "day" : "days"}`}
              </span>
              <p className="tabular text-[16px] font-bold tracking-tight">
                {formatMoney(Number(nextPayment.amount))}
              </p>
            </div>
          </div>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.8fr_1fr]">
        <section ref={trendRef} className="dashboard-surface inspect-depth dashboard-enter dashboard-enter-6 p-4" aria-label="Income vs expense">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-[13px] font-semibold tracking-tight">
              <span className="grid size-7 place-items-center rounded-lg border border-income/15 bg-income/10 text-income">
                <Activity className="size-3.5" aria-hidden="true" />
              </span>
              Income vs expense
            </h2>
            <div className="flex items-center gap-3 text-[11.5px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-income" aria-hidden="true" />
                Income
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-expense" aria-hidden="true" />
                Expense
              </span>
            </div>
          </div>
          <div className="mt-3 depth-child">
            {trend.data ? (
              <Suspense fallback={<Skeleton className="h-[248px] w-full rounded-lg" />}>
                <TrendChart data={trend.data} />
              </Suspense>
            ) : (
              <Skeleton className="h-[248px] w-full rounded-lg" />
            )}
          </div>
        </section>

        <section ref={donutRef} className="dashboard-surface inspect-depth dashboard-enter dashboard-enter-7 p-4" aria-label="Category breakdown">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-[13px] font-semibold tracking-tight">
              <span className="grid size-7 place-items-center rounded-lg border border-primary/15 bg-primary/10 text-primary">
                <PieChart className="size-3.5" aria-hidden="true" />
              </span>
              Categories
            </h2>
            <span className="text-[11.5px] text-muted-foreground">{formatMonth(month)}</span>
          </div>
          <div className="mt-3 depth-child">
            {topCategories.data ? (
              <Suspense fallback={<Skeleton className="h-[248px] w-full rounded-lg" />}>
                <CategoryDonut data={topCategories.data} total={overview.total_expense} />
              </Suspense>
            ) : (
              <Skeleton className="h-[248px] w-full rounded-lg" />
            )}
          </div>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.8fr_1fr]">
        <RecentTransactions
          transactions={recent_transactions}
          categories={categories.data ?? []}
          onSelect={openEdit}
        />
        <BudgetPanel budget={budget} goals={goals} month={month} />
      </div>

      <TransactionDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        categories={categories.data ?? []}
        transaction={selected}
      />
    </div>
  )
}
