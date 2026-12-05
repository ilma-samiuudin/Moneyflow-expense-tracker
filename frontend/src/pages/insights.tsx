import { Suspense, lazy, useMemo, useState } from "react"
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { formatMoney, formatMonth } from "@/lib/format"

// Charts load after the page shell paints, keeping Recharts off the critical path.
const TrendChart = lazy(() =>
  import("@/components/finance/charts").then((module) => ({ default: module.TrendChart })),
)
const CategoryDonut = lazy(() =>
  import("@/components/finance/charts").then((module) => ({ default: module.CategoryDonut })),
)
const DailyBars = lazy(() =>
  import("@/components/finance/charts").then((module) => ({ default: module.DailyBars })),
)
import { CHART_COLORS } from "@/lib/palette"
import {
  useDailySpend,
  useForecast,
  useOverview,
  useTopCategories,
  useTrend,
} from "@/lib/queries"
import { usePrefsStore } from "@/store/prefs"
import { cn } from "@/lib/utils"
import { downloadBlob, reportsApi } from "@/lib/api"
import { monthRange, roundMoney } from "@/lib/format"
import { useInspectDepth } from "@/hooks/use-inspect-depth"

function Fact({
  label,
  value,
  hint,
}: {
  label: string
  value: string
  hint?: string
}) {
  return (
    <div className="min-w-0 px-4 py-3">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="tabular mt-0.5 truncate text-[15px] font-semibold leading-tight">{value}</p>
      {hint && <p className="mt-0.5 truncate text-[10.5px] text-muted-foreground">{hint}</p>}
    </div>
  )
}

export function InsightsPage() {
  const month = usePrefsStore((state) => state.month)
  const initialRange = monthRange(month)
  const [reportRange, setReportRange] = useState({
    month,
    startDate: initialRange.start_date,
    endDate: initialRange.end_date,
  })
  const [exporting, setExporting] = useState(false)
  const startDate = reportRange.month === month
    ? reportRange.startDate
    : monthRange(month).start_date
  const endDate = reportRange.month === month
    ? reportRange.endDate
    : monthRange(month).end_date

  const overview = useOverview(month)
  const forecast = useForecast(month)
  const daily = useDailySpend(month)
  const trend = useTrend(12)
  const topCategories = useTopCategories(month)
  const dailyRef = useInspectDepth<HTMLElement>()
  const trendRef = useInspectDepth<HTMLElement>()
  const donutRef = useInspectDepth<HTMLElement>()

  const change = overview.data?.expense_change_percent ?? 0
  const changeUp = change > 0.5
  const changeFlat = Math.abs(change) <= 0.5

  const topShare = useMemo(
    () => Math.max(...(topCategories.data ?? []).map((item) => item.share_percent), 0),
    [topCategories.data],
  )
  const daysInMonth = overview.data?.days_in_month ?? 31
  const weeklySpend = useMemo(() => Array.from({ length: Math.ceil(daysInMonth / 7) }, (_, index) => {
    const from = index * 7 + 1
    const to = Math.min(from + 6, daysInMonth)
    const total = (daily.data ?? []).filter((point) => point.day >= from && point.day <= to)
      .reduce((sum, point) => sum + Number(point.total_amount), 0)
    return { label: `Week ${index + 1}`, range: `${from}–${to}`, total: roundMoney(total) }
  }), [daily.data, daysInMonth])
  const weeklyMax = Math.max(...weeklySpend.map((week) => week.total), 1)

  return (
    <div className="page-enter flex flex-col gap-3">
      <section className="flex flex-wrap items-end justify-between gap-3 border-b border-border/60 pb-3">
        <div>
          <p className="text-[11px] text-muted-foreground">Insights · {formatMonth(month)}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-[13px]">
            <span
              className={cn(
                "flex items-center gap-1",
                changeFlat ? "text-muted-foreground" : changeUp ? "text-expense" : "text-income",
              )}
            >
              {changeFlat ? (
                <Minus className="size-3.5" />
              ) : changeUp ? (
                <ArrowUpRight className="size-3.5" />
              ) : (
                <ArrowDownRight className="size-3.5" />
              )}
              <span className="tabular font-medium">{Math.abs(change).toFixed(1)}%</span>
            </span>
            <span className="text-muted-foreground">spend vs last month</span>
          </p>
        </div>

        <p className="text-[11.5px] text-muted-foreground">
          {overview.data
            ? `${overview.data.transaction_count} transactions · ${overview.data.days_elapsed}/${overview.data.days_in_month} days elapsed`
            : ""}
        </p>
      </section>

      <section className="glass-card page-card-in flex flex-wrap items-end gap-3 p-4" style={{ animationDelay: "40ms" }}>
        <div className="mr-auto"><p className="text-sm font-medium">Custom date range</p><p className="mt-1 text-xs text-muted-foreground">Choose dates to export a tailored report.</p></div>
        <label className="grid gap-1 text-[11px] text-muted-foreground">From<Input type="date" value={startDate} max={endDate} onChange={(event)=>setReportRange({ month, startDate: event.target.value, endDate })} className="w-[150px]"/></label>
        <label className="grid gap-1 text-[11px] text-muted-foreground">To<Input type="date" value={endDate} min={startDate} onChange={(event)=>setReportRange({ month, startDate, endDate: event.target.value })} className="w-[150px]"/></label>
        <Button disabled={!startDate||!endDate||exporting} onClick={async()=>{setExporting(true);try{const blob=await reportsApi.export("csv",{start_date:startDate,end_date:endDate});downloadBlob(blob,`finance-report-${startDate}-${endDate}.csv`);toast.success("Report downloaded")}catch{toast.error("Could not export report")}finally{setExporting(false)}}}>{exporting?"Preparing…":"Export report"}</Button>
      </section>

      <section className="glass-card page-card-in grid grid-cols-2 divide-y divide-border/60 sm:grid-cols-4 sm:divide-y-0 sm:divide-x" style={{ animationDelay: "100ms" }}>
        <Fact
          label="Savings rate"
          value={overview.data ? `${overview.data.savings_rate.toFixed(1)}%` : "—"}
          hint={overview.data ? `Saved ${formatMoney(overview.data.balance)}` : undefined}
        />
        <Fact
          label="Average per day"
          value={overview.data ? formatMoney(overview.data.average_daily_spend) : "—"}
          hint="expense basis"
        />
        <Fact
          label="Projected month-end"
          value={overview.data ? formatMoney(overview.data.projected_expense) : "—"}
          hint={
            forecast.data?.budget_limit
              ? `Budget ${formatMoney(forecast.data.budget_limit)}`
              : "no budget set"
          }
        />
        <Fact
          label="Biggest expense"
          value={overview.data ? formatMoney(overview.data.biggest_expense_amount) : "—"}
          hint={overview.data?.biggest_expense_label ?? "—"}
        />
      </section>

      <div className="grid gap-3 lg:grid-cols-[1.6fr_1fr]">
        <section ref={dailyRef} className="glass-card inspect-depth page-card-in p-4" style={{ animationDelay: "160ms" }}>
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-medium">Daily spending</h2>
            <span className="text-[11px] text-muted-foreground">{formatMonth(month)}</span>
          </div>
          <div className="mt-3 depth-child">
            {daily.data ? (
              <Suspense fallback={<Skeleton className="h-[220px] w-full rounded-md" />}>
                <DailyBars data={daily.data} />
              </Suspense>
            ) : (
              <Skeleton className="h-[220px] w-full rounded-md" />
            )}
          </div>
        </section>

        <section className="flex flex-col glass-card page-card-in p-4" style={{ animationDelay: "220ms" }}>
          <h2 className="text-[13px] font-medium">Budget pace</h2>

          {forecast.data ? (
            <>
              <dl className="mt-3 flex flex-col gap-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="text-[11.5px] text-muted-foreground">Spent so far</dt>
                  <dd className="tabular text-[13px] font-medium">
                    {formatMoney(forecast.data.spent_so_far)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="text-[11.5px] text-muted-foreground">Per day</dt>
                  <dd className="tabular text-[13px]">
                    {formatMoney(forecast.data.average_daily_spend)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="text-[11.5px] text-muted-foreground">Days left</dt>
                  <dd className="tabular text-[13px]">{forecast.data.remaining_days}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="text-[11.5px] text-muted-foreground">Projected</dt>
                  <dd className="tabular text-[13px] font-medium">
                    {formatMoney(forecast.data.projected_expense)}
                  </dd>
                </div>
              </dl>

              <div className="mt-auto border-t border-border/60 pt-3">
                {forecast.data.budget_limit ? (
                  <>
                    <p className="text-[11px] text-muted-foreground">
                      Vs budget {formatMoney(forecast.data.budget_limit)}
                    </p>
                    <p
                      className={cn(
                        "tabular mt-1 text-[15px] font-semibold",
                        forecast.data.projected_over_budget ? "text-expense" : "text-income",
                      )}
                    >
                      {forecast.data.projected_over_budget
                        ? `${formatMoney(
                            forecast.data.projected_expense - forecast.data.budget_limit,
                          )} over`
                        : `${formatMoney(
                            forecast.data.budget_limit - forecast.data.projected_expense,
                          )} under`}
                    </p>
                  </>
                ) : (
                  <p className="text-[11.5px] text-muted-foreground">
                    No budget set for this month, so the projection uses spend only.
                  </p>
                )}
              </div>
            </>
          ) : (
            <div className="mt-3 flex flex-col gap-2">
              {[0, 1, 2, 3].map((row) => (
                <Skeleton key={row} className="h-5 w-full rounded-sm" />
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="glass-card page-card-in p-4" style={{ animationDelay: "280ms" }}>
        <div className="flex items-center justify-between"><h2 className="text-[13px] font-semibold tracking-tight">Weekly spending</h2><span className="text-[11.5px] text-muted-foreground">{formatMonth(month)}</span></div>
        <div className="mt-4 grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.max(weeklySpend.length, 1)}, minmax(0, 1fr))` }}>{weeklySpend.map((week)=><div key={week.label} className="group flex min-w-0 flex-col items-center gap-2" title={`${week.label} (${week.range}): ${formatMoney(week.total)}`}><span className="text-center text-[10px] text-muted-foreground">{formatMoney(week.total)}</span><div className="flex h-28 w-full items-end justify-center rounded-lg bg-secondary/50 px-2"><div className="w-full max-w-12 rounded-t-lg bg-gradient-to-t from-primary to-[color-mix(in_oklab,var(--mint)_70%,var(--primary))] transition-[height] duration-700" style={{height:`${Math.max(week.total ? 8 : 0,week.total/weeklyMax*100)}%`}}/></div><span className="text-center text-[10px] text-muted-foreground">{week.label}</span></div>)}</div>
      </section>

      <div className="grid gap-3 lg:grid-cols-[1.6fr_1fr]">
        <section ref={trendRef} className="glass-card inspect-depth page-card-in p-4" style={{ animationDelay: "340ms" }}>
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-medium">Last 12 months</h2>
            <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-income" />
                Income
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-expense" />
                Expense
              </span>
            </div>
          </div>
          <div className="mt-3 depth-child">
            {trend.data ? (
              <Suspense fallback={<Skeleton className="h-[248px] w-full rounded-md" />}>
                <TrendChart data={trend.data} />
              </Suspense>
            ) : (
              <Skeleton className="h-[248px] w-full rounded-md" />
            )}
          </div>
        </section>

        <section className="glass-card page-card-in p-4" style={{ animationDelay: "400ms" }}>
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-medium">Where it went</h2>
            <span className="text-[11px] text-muted-foreground">top 5</span>
          </div>

          {topCategories.data && topCategories.data.length > 0 ? (
            <ul className="mt-3 flex flex-col gap-2.5">
              {topCategories.data.map((category, index) => (
                <li key={category.category_name}>
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-[12.5px]">{category.category_name}</p>
                    <p className="tabular shrink-0 text-[12px] font-medium">
                      {formatMoney(category.total_amount)}
                    </p>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-border/70">
                      <span
                        className="block h-full rounded-full"
                        style={{
                          width: `${topShare > 0 ? (category.share_percent / topShare) * 100 : 0}%`,
                          background: CHART_COLORS[index % CHART_COLORS.length],
                        }}
                      />
                    </div>
                    <span className="tabular w-9 shrink-0 text-right text-[10.5px] text-muted-foreground">
                      {category.share_percent}%
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-[12px] text-muted-foreground">
              {topCategories.isLoading ? "Loading…" : "No expenses recorded this month."}
            </p>
          )}
        </section>
      </div>

      <section ref={donutRef} className="glass-card inspect-depth page-card-in p-4" style={{ animationDelay: "460ms" }}>
        <h2 className="text-[13px] font-medium">Category split</h2>
        <div className="mt-3 depth-child">
          {topCategories.data ? (
            <Suspense fallback={<Skeleton className="h-[248px] w-full rounded-md" />}>
              <CategoryDonut
                data={topCategories.data}
                total={overview.data?.total_expense ?? 0}
              />
            </Suspense>
          ) : (
            <Skeleton className="h-[248px] w-full rounded-md" />
          )}
        </div>
      </section>
    </div>
  )
}
