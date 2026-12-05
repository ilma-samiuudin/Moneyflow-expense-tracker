import { useState } from "react"
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { formatMonth, shiftMonth } from "@/lib/format"
import { usePrefsStore } from "@/store/prefs"
import { cn } from "@/lib/utils"

export function PeriodSelector({ className }: { className?: string }) {
  const month = usePrefsStore((state) => state.month)
  const setMonth = usePrefsStore((state) => state.setMonth)
  const [year, monthNumber] = month.split("-").map(Number)
  const firstDay = new Date(year, monthNumber - 1, 1)
  const daysInMonth = new Date(year, monthNumber, 0).getDate()
  const startOffset = (firstDay.getDay() + 6) % 7
  const calendarCells = [
    ...Array.from({ length: startOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ]
  const [today] = useState(() => new Date())
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() + 1 === monthNumber
  const [selectedDay, setSelectedDay] = useState<number | null>(null)

  return (
    <details
      className={cn(
        "period-selector-shell group relative flex h-9 shrink-0 items-center gap-1 rounded-xl border border-primary/15 bg-[linear-gradient(145deg,color-mix(in_oklab,var(--card)_94%,var(--primary)_6%),var(--card))] pl-1 pr-1.5 shadow-[0_7px_18px_-13px_color-mix(in_oklab,var(--primary)_52%,transparent)] transition-all",
        className,
      )}
    >
      <summary className="flex h-full cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden" aria-label="Open calendar">
        <span className="period-calendar-cube grid size-7 place-items-center rounded-lg bg-gradient-to-br from-primary to-[color-mix(in_oklab,var(--mint)_70%,var(--primary))] text-primary-foreground shadow-[0_5px_10px_-5px_color-mix(in_oklab,var(--primary)_85%,transparent)]">
          <CalendarDays className="size-3.5" strokeWidth={2} />
        </span>
        <span className="period-month-value tabular flex min-w-0 items-center truncate pr-1 font-heading text-[12px] font-bold tracking-tight text-foreground">{formatMonth(month)}</span>
      </summary>
      <Button
        variant="ghost"
        size="icon"
        className="size-6 rounded-md text-muted-foreground hover:bg-primary/10 hover:text-primary"
        onClick={() => { setSelectedDay(null); setMonth(shiftMonth(month, -1)) }}
        aria-label="Previous month"
      >
        <ChevronLeft className="size-3.5" />
      </Button>

      <Button
        variant="ghost"
        size="icon"
        className="size-6 rounded-md text-muted-foreground hover:bg-primary/10 hover:text-primary"
        onClick={() => { setSelectedDay(null); setMonth(shiftMonth(month, 1)) }}
        aria-label="Next month"
      >
        <ChevronRight className="size-3.5" />
      </Button>

      <div className="period-calendar-popover absolute right-0 top-[calc(100%+10px)] z-50 w-[270px] rounded-2xl border border-border bg-popover p-4 text-popover-foreground shadow-[0_24px_64px_-24px_color-mix(in_oklab,var(--foreground)_45%,transparent)]">
        <div className="mb-3 flex items-center justify-between">
          <p className="font-heading text-[13px] font-bold">{formatMonth(month)}</p>
          <div className="flex gap-1">
            <Button variant="ghost" size="icon-sm" className="rounded-lg" aria-label="Previous month" onClick={() => { setSelectedDay(null); setMonth(shiftMonth(month, -1)) }}><ChevronLeft /></Button>
            <Button variant="ghost" size="icon-sm" className="rounded-lg" aria-label="Next month" onClick={() => { setSelectedDay(null); setMonth(shiftMonth(month, 1)) }}><ChevronRight /></Button>
          </div>
        </div>
        <div className="mb-1 grid grid-cols-7 text-center text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <span key={day} className="py-1">{day}</span>)}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {calendarCells.map((day, index) => day === null
            ? <span key={`empty-${index}`} />
            : <button
                key={day}
                type="button"
                aria-label={`${formatMonth(month)} ${day}`}
                aria-current={isCurrentMonth && today.getDate() === day ? "date" : undefined}
                className={cn(
                  "grid size-7 place-items-center rounded-lg text-[11px] tabular transition-all hover:scale-110 hover:bg-primary hover:text-primary-foreground",
                  ((isCurrentMonth && today.getDate() === day) || selectedDay === day) && "bg-primary font-bold text-primary-foreground shadow-[0_4px_10px_-5px_color-mix(in_oklab,var(--primary)_80%,transparent)]",
                )}
                onClick={(event) => { event.stopPropagation(); setSelectedDay(day); event.currentTarget.closest("details")?.removeAttribute("open") }}
              >{day}</button>)}
        </div>
        <div className="mt-3 flex justify-between border-t border-border pt-3 text-[9px] text-muted-foreground">
          <span>Choose a date to view its month</span>
          <span className="font-semibold text-primary">{daysInMonth} days</span>
        </div>
      </div>
    </details>
  )
}
