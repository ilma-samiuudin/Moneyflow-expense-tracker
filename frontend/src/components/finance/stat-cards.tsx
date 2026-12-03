import { useEffect, useRef, useState } from "react"
import { animate, useReducedMotion } from "motion/react"
import gsap from "gsap"
import { ArrowDownLeft, ArrowUpRight } from "lucide-react"
import { formatMoney } from "@/lib/format"
import type { InsightOverview, TrendPoint } from "@/lib/types"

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

/** Hero gets the only tilt in the dashboard: 1.4deg max, pointer only, off for reduced motion. */
function useHeroTilt<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const reduce = useReducedMotion()

  useEffect(() => {
    const element = ref.current
    if (!element || reduce) return
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return

    let engaged = false
    let rotateX: ((value: number) => void) | null = null
    let rotateY: ((value: number) => void) | null = null
    let lift: ((value: number) => void) | null = null

    // The hero text stays sharp at rest: the 3D layer only exists while hovered.
    const resetSurface = () => {
      gsap.set(element, { clearProps: "transform,transformStyle,transformPerspective" })
      element.style.removeProperty("will-change")
      rotateX = null
      rotateY = null
      lift = null
    }

    const engage = () => {
      if (engaged) return
      engaged = true
      gsap.killTweensOf(element)
      element.style.willChange = "transform"
      gsap.set(element, { transformPerspective: 1000, transformStyle: "preserve-3d" })
      rotateX = gsap.quickTo(element, "rotationX", { duration: 0.5, ease: "power2.out" })
      rotateY = gsap.quickTo(element, "rotationY", { duration: 0.5, ease: "power2.out" })
      lift = gsap.quickTo(element, "y", { duration: 0.32, ease: "power2.out" })
    }

    const release = () => {
      if (!engaged) {
        resetSurface()
        return
      }
      engaged = false
      gsap.to(element, {
        rotationX: 0,
        rotationY: 0,
        y: 0,
        duration: 0.32,
        ease: "power2.out",
        overwrite: "auto",
        onComplete: resetSurface,
      })
    }

    const handleMove = (event: PointerEvent) => {
      if (!engaged) return
      const rect = element.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const offsetX = (event.clientX - rect.left) / rect.width - 0.5
      const offsetY = (event.clientY - rect.top) / rect.height - 0.5
      rotateX?.(-offsetY * 1.4)
      rotateY?.(offsetX * 1.4)
    }

    const handleLeave = () => release()

    const handleEnter = () => {
      engage()
      lift?.(-3)
    }

    element.addEventListener("pointerenter", handleEnter)
    element.addEventListener("pointermove", handleMove)
    element.addEventListener("pointerleave", handleLeave)

    return () => {
      element.removeEventListener("pointerenter", handleEnter)
      element.removeEventListener("pointermove", handleMove)
      element.removeEventListener("pointerleave", handleLeave)
      gsap.killTweensOf(element)
      engaged = false
      resetSurface()
    }
  }, [reduce])

  return ref
}

function Counter({ value, className }: { value: number; className?: string }) {
  const display = useCountUp(value)
  return <span className={className}>{formatMoney(display)}</span>
}

function FlowCompartment({
  label,
  value,
  support,
  tone,
}: {
  label: string
  value: number
  support: string
  tone: "income" | "expense"
}) {
  return (
    <section className={`dashboard-surface dashboard-enter ${tone === "income" ? "dashboard-enter-1" : "dashboard-enter-2"} group flex min-h-[160px] flex-col justify-between px-5 py-4`} aria-label={label}>
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
        <span className={`grid size-8 place-items-center rounded-xl border ${tone === "income" ? "border-income/15 bg-income/10 text-income" : "border-expense/15 bg-expense/10 text-expense"}`}>
          {tone === "income" ? <ArrowDownLeft className="size-4" aria-hidden="true" /> : <ArrowUpRight className="size-4" aria-hidden="true" />}
        </span>
      </div>
      <div>
        <p
          className={
            tone === "income"
              ? "display mt-5 text-[30px] leading-none font-semibold text-income"
              : "display mt-5 text-[30px] leading-none font-semibold text-foreground"
          }
        >
          <Counter value={value} />
        </p>
        <p className="mt-2.5 text-[11px] text-muted-foreground">{support}</p>
      </div>
    </section>
  )
}

export function StatCards({ overview, trend = [] }: { overview: InsightOverview; trend?: TrendPoint[] }) {
  const heroRef = useHeroTilt<HTMLDivElement>()

  const hasIncome = Number(overview.total_income) > 0
  const savingsRate = hasIncome ? `${overview.savings_rate}%` : "—"
  const negative = Number(overview.balance) < 0
  const values = trend.slice(-7).map((point) => Number(point.total_income) - Number(point.total_expense))
  const flow = values.length ? values : [0, 0, 0, 0, 0, 0]
  const maxFlow = Math.max(1, ...flow.map((value) => Math.abs(value)))
  const bars = flow.map((value, index) => {
    const x = 8 + (index / Math.max(flow.length - 1, 1)) * 98
    const height = 8 + (Math.abs(value) / maxFlow) * 28
    const top = 58 - height
    return { x, height, top, positive: value >= 0 }
  })
  const trendLine = bars
    .map(({ x, top }, index) => `${index === 0 ? "M" : "L"}${x + 4} ${top - 3}`)
    .join(" ")

  return (
    <section
      className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_1.9fr]"
      aria-label="Period totals"
    >
      <FlowCompartment
        label="Income"
        value={overview.total_income}
        support={`${overview.transaction_count} transactions in period`}
        tone="income"
      />
      <FlowCompartment
        label="Expense"
        value={overview.total_expense}
        support={`Avg ${formatMoney(overview.average_daily_spend)}/day`}
        tone="expense"
      />

      <div
        ref={heroRef}
        className="panel-hero panel-hero-tilt dashboard-enter-fade dashboard-enter-3 flex items-stretch justify-between gap-4 overflow-hidden px-5 py-4"
      >
        <div className="flex min-w-0 flex-col justify-between">
          <p className="text-[13px] text-muted-foreground">Net balance</p>

          <div className="mt-6">
            <p
              className={
                negative
                  ? "display text-[34px] leading-none font-semibold text-expense sm:text-[42px]"
                  : "display text-[34px] leading-none font-semibold text-foreground sm:text-[42px]"
              }
            >
              <Counter value={overview.balance} />
            </p>
            <p className="mt-2.5 text-[12.5px] text-muted-foreground">
              Savings rate <span className="tabular text-foreground">{savingsRate}</span>
            </p>
          </div>
        </div>

        <div className="dashboard-sparkline shrink-0 self-center" aria-label="Six month net cash flow trend">
          <span className="dashboard-sparkline-label"><span className="dashboard-sparkline-mark" /> 6 MONTH FLOW</span>
          <svg className="dashboard-sparkline-3d" viewBox="0 0 132 78" fill="none" role="img" aria-label="Isometric cash flow bars and trend line">
            <defs>
              <linearGradient id="flow-front-positive" x1="0" y1="0" x2="1" y2="1">
                <stop stopColor="var(--mint)" />
                <stop offset="1" stopColor="var(--primary)" />
              </linearGradient>
              <linearGradient id="flow-side-positive" x1="0" y1="0" x2="1" y2="0">
                <stop stopColor="var(--primary)" />
                <stop offset="1" stopColor="var(--foreground)" stopOpacity=".62" />
              </linearGradient>
              <linearGradient id="flow-top-positive" x1="0" y1="0" x2="1" y2="1">
                <stop stopColor="var(--foreground)" stopOpacity=".85" />
                <stop offset="1" stopColor="var(--mint)" />
              </linearGradient>
              <linearGradient id="flow-front-negative" x1="0" y1="0" x2="1" y2="1">
                <stop stopColor="var(--expense)" stopOpacity=".72" />
                <stop offset="1" stopColor="var(--expense)" />
              </linearGradient>
              <linearGradient id="flow-side-negative" x1="0" y1="0" x2="1" y2="0">
                <stop stopColor="var(--expense)" />
                <stop offset="1" stopColor="var(--foreground)" stopOpacity=".55" />
              </linearGradient>
              <linearGradient id="flow-top-negative" x1="0" y1="0" x2="1" y2="1">
                <stop stopColor="var(--foreground)" stopOpacity=".8" />
                <stop offset="1" stopColor="var(--expense)" />
              </linearGradient>
            </defs>
            <ellipse className="spark-3d-orbit" cx="67" cy="39" rx="61" ry="20" transform="rotate(-13 67 39)" />
            <path className="spark-3d-platform" d="M3 63 111 63 128 52 20 52Z" />
            <path className="spark-3d-platform-edge" d="M3 63v4l108 1 17-11v-5l-17 11Z" />
            <path className="spark-3d-grid" d="m22 58 108 0M39 53 22 63m45-10L50 63m45-10L78 63m45-10-17 10" />
            {bars.map(({ x, height, top, positive }, index) => (
              <g
                key={`${x}-${index}`}
                className={`spark-3d-bar ${positive ? "is-positive" : "is-negative"}`}
                style={{ animationDelay: `${0.1 + index * 0.09}s` }}
              >
                <path className="spark-3d-front" d={`M${x} ${top}h8v${height}h-8z`} />
                <path className="spark-3d-side" d={`M${x + 8} ${top}l4 -3v${height}l-4 3z`} />
                <path className="spark-3d-top" d={`M${x} ${top}l4 -3h8l-4 3z`} />
                <path className="spark-3d-glint" d={`M${x + 1} ${top + 3}v${Math.max(height - 7, 1)}`} />
                <circle className="spark-3d-node" cx={x + 4} cy={top - 3} r="1.6" />
                <title>{`${positive ? "Positive" : "Negative"} net flow: ${formatMoney(flow[index])}`}</title>
              </g>
            ))}
            <path className="spark-3d-trend" d={trendLine} />
            {bars.length > 0 && <circle className="spark-3d-pulse" cx={bars[bars.length - 1].x + 4} cy={bars[bars.length - 1].top - 3} r="3" />}
          </svg>
          <div className="dashboard-sparkline-axis"><span>{trend[0]?.month.slice(5) ?? "—"}</span><span>NOW</span></div>
        </div>
      </div>
    </section>
  )
}
