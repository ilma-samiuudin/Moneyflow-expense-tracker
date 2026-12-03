import { useEffect, useRef, useState } from "react"
import { useReducedMotion } from "motion/react"
import { useNavigate } from "react-router-dom"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { currencySymbol, formatCompact, formatMoney, formatMonthShort } from "@/lib/format"
import { CHART_COLORS, EXPENSE_COLOR, INCOME_COLOR, STEEL_COLOR } from "@/lib/palette"
import { cn } from "@/lib/utils"
import type { DailyPoint, TopCategory, TrendPoint } from "@/lib/types"

function useChartSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })

  useEffect(() => {
    const element = ref.current
    if (!element) return

    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect
      setSize({ width: Math.round(rect?.width ?? 0), height: Math.round(rect?.height ?? 0) })
    })

    observer.observe(element)
    const initial = element.getBoundingClientRect()
    setSize({ width: Math.round(initial.width), height: Math.round(initial.height) })

    return () => observer.disconnect()
  }, [])

  return { ref, width: size.width, height: size.height }
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: { name?: string; value?: number; color?: string }[]
  label?: string
}) {
  if (!active || !payload || payload.length === 0) return null

  return (
    <div className="surface-raised rounded-lg px-3 py-2">
      <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">{label}</p>
      <div className="flex flex-col gap-1">
        {payload.map((entry) => (
          <div key={entry.name} className="flex items-center gap-2 text-[12px]">
            <span className="size-2 rounded-full" style={{ background: entry.color }} />
            <span className="text-muted-foreground">{entry.name}</span>
            <span className="tabular ml-auto font-medium">{formatMoney(entry.value ?? 0)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function TrendChart({ data }: { data: TrendPoint[] }) {
  const { ref, width, height } = useChartSize<HTMLDivElement>()

  const chartData = data.map((point) => ({
    month: formatMonthShort(point.month),
    income: Number(point.total_income),
    expense: Number(point.total_expense),
  }))

  const empty = data.every((point) => Number(point.total_income) === 0 && Number(point.total_expense) === 0)

  if (empty) {
    return (
      <div className="flex h-[200px] items-center justify-center sm:h-[248px]">
        <p className="text-[12.5px] text-muted-foreground">
          No income or expense recorded in these months
        </p>
      </div>
    )
  }

  return (
    <div ref={ref} className="h-[200px] w-full sm:h-[248px]">
      {width > 0 && (
        <LineChart width={width} height={height || 248} data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="month"
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            dy={6}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={46}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            tickFormatter={(value: number) => `${currencySymbol()}${formatCompact(value)}`}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: "var(--border)" }} />
          <Line
            type="monotone"
            dataKey="income"
            name="Income"
            stroke={INCOME_COLOR}
            strokeWidth={3.25}
            dot={{ r: 2.5, fill: INCOME_COLOR, stroke: "var(--card)", strokeWidth: 1.5 }}
            activeDot={{ r: 5, fill: INCOME_COLOR, stroke: "var(--card)", strokeWidth: 2 }}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="expense"
            name="Expense"
            stroke={EXPENSE_COLOR}
            strokeWidth={3.25}
            dot={{ r: 2.5, fill: EXPENSE_COLOR, stroke: "var(--card)", strokeWidth: 1.5 }}
            activeDot={{ r: 5, fill: EXPENSE_COLOR, stroke: "var(--card)", strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </LineChart>
      )}
    </div>
  )
}

export function DailyBars({ data }: { data: DailyPoint[] }) {
  const { ref, width, height } = useChartSize<HTMLDivElement>()

  const chartData = data.map((point) => ({
    day: String(point.day),
    amount: Number(point.total_amount),
  }))

  if (data.every((point) => Number(point.total_amount) === 0)) {
    return (
      <div className="flex h-[180px] items-center justify-center sm:h-[220px]">
        <p className="text-[12.5px] text-muted-foreground">No expenses recorded this month</p>
      </div>
    )
  }

  return (
    <div ref={ref} className="h-[180px] w-full sm:h-[220px]">
      {width > 0 && (
        <BarChart
          width={width}
          height={height || 220}
          data={chartData}
          margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="day"
            interval={3}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            dy={6}
          />
          <YAxis
            width={46}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            tickFormatter={(value: number) => `${currencySymbol()}${formatCompact(value)}`}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--secondary)" }} />
          <Bar
            dataKey="amount"
            name="Spent"
            fill={STEEL_COLOR}
            radius={[2, 2, 0, 0]}
            maxBarSize={16}
            isAnimationActive={false}
          />
        </BarChart>
      )}
    </div>
  )
}

export function CategoryDonut({
  data,
  total,
}: {
  data: TopCategory[]
  total: number
}) {
  const navigate = useNavigate()
  const { ref, width } = useChartSize<HTMLDivElement>()
  const reduceMotion = useReducedMotion()
  const [activeIndex, setActiveIndex] = useState(-1)

  if (data.length === 0) {
    return (
      <div className="flex h-[248px] flex-col items-center justify-center gap-1">
        <p className="text-[13px] text-muted-foreground">No expenses in this period</p>
      </div>
    )
  }

  return (
    <div className="flex h-[248px] flex-col gap-2 sm:flex-row sm:items-center">
      <div ref={ref} className="category-donut-stage relative h-[168px] w-full shrink-0 sm:w-[168px]">
        <div className="category-donut-aura" aria-hidden="true" />
        {width > 0 && (
          <PieChart width={width} height={168}>
            <Pie
              data={data}
              dataKey="total_amount"
              nameKey="category_name"
              innerRadius={53}
              outerRadius={76}
              paddingAngle={2.5}
              cornerRadius={3}
              isAnimationActive={!reduceMotion}
              animationDuration={1050}
              animationEasing="ease-out"
              onMouseLeave={() => setActiveIndex(-1)}
            >
              {data.map((entry, index) => (
                <Cell
                  key={entry.category_name}
                  fill={CHART_COLORS[index % CHART_COLORS.length]}
                  stroke="var(--card)"
                  strokeWidth={activeIndex === index ? 3 : 1.5}
                  className="category-donut-cell"
                  onMouseEnter={() => setActiveIndex(index)}
                />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip />} />
          </PieChart>
        )}

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <p className="category-donut-caption">TOTAL SPEND</p>
          <p className="tabular text-[14px] font-semibold tracking-tight">{formatMoney(total)}</p>
          <span className="category-donut-center-rule" />
          <p className="text-[9px] text-muted-foreground">{data.length} categories</p>
        </div>
      </div>

      <ul className="flex min-w-0 flex-1 flex-col gap-0.5">
        {data.slice(0, 4).map((entry, index) => (
          <li key={entry.category_name}>
            <button
              type="button"
              onMouseEnter={() => setActiveIndex(index)}
              onMouseLeave={() => setActiveIndex(-1)}
              onFocus={() => setActiveIndex(index)}
              onBlur={() => setActiveIndex(-1)}
              onClick={() =>
                navigate(`/transactions?category=${encodeURIComponent(entry.category_name)}`)
              }
              className={cn(
                "flex w-full items-center gap-2 rounded-md px-1.5 py-1.5 text-left transition-all duration-200 hover:bg-secondary/60",
                activeIndex === index && "translate-x-0.5 bg-secondary/40",
              )}
            >
              <span
                className="category-legend-swatch size-2 shrink-0 rounded-[2px]"
                style={{ background: CHART_COLORS[index % CHART_COLORS.length] }}
              />
              <span className="truncate text-[12.5px]">{entry.category_name}</span>
              <span className="tabular ml-auto shrink-0 text-[11.5px] text-muted-foreground">
                {entry.share_percent}%
              </span>
              <span className="tabular shrink-0 text-[12px] font-medium">
                {formatMoney(entry.total_amount)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
