import { Link, useOutletContext } from "react-router-dom"
import {
  ArrowUpRight,
  Bell,
  Bot,
  Download,
  Landmark,
  ListOrdered,
  Plus,
  Repeat,
  SlidersHorizontal,
  Sun,
  Target,
  TrendingUp,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { formatMoney, formatMonth } from "@/lib/format"
import {
  useAccounts,
  useBudgetStatus,
  useDashboard,
  useGoals,
  useRecurring,
  useUnreadCount,
} from "@/lib/queries"
import { usePrefsStore } from "@/store/prefs"

interface CapabilityRow {
  name: string
  detail: string
  figure: string
  icon: LucideIcon
  to?: string
  action?: "chat"
}

interface CapabilityGroup {
  title: string
  rows: CapabilityRow[]
}

function Row({ row }: { row: CapabilityRow }) {
  const { openChat } = useOutletContext<{ openChat: () => void }>()
  const Icon = row.icon

  const body = (
    <>
      <Icon className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.7} aria-hidden="true" />
      <span className="min-w-0">
        <span className="block text-[13.5px] font-semibold tracking-tight">{row.name}</span>
        <span className="mt-0.5 block text-[13px] leading-[1.45] text-muted-foreground">
          {row.detail}
        </span>
      </span>
      <span className="capability-figure">{row.figure}</span>
      <ArrowUpRight
        className="size-4 shrink-0 text-muted-foreground/70 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground"
        aria-hidden="true"
      />
    </>
  )

  if (row.action === "chat") {
    return (
      <button type="button" className="capability-row group text-left" onClick={openChat}>
        {body}
      </button>
    )
  }

  return (
    <Link to={row.to ?? "/"} className="capability-row group">
      {body}
    </Link>
  )
}

export function CapabilitiesPage() {
  const month = usePrefsStore((state) => state.month)
  const theme = usePrefsStore((state) => state.theme)

  const dashboard = useDashboard(month)
  const accounts = useAccounts()
  const budget = useBudgetStatus(month)
  const goals = useGoals()
  const recurring = useRecurring()
  const unread = useUnreadCount()

  const transactionCount = dashboard.data?.overview.transaction_count
  const monthlyLimit = budget.data?.monthly_limit
  const unpaidBills = (recurring.data ?? []).filter(
    (rule) => rule.is_active && rule.type === "expense" && rule.payment_status !== "paid",
  ).length

  const groups: CapabilityGroup[] = [
    {
      title: "Record",
      rows: [
        {
          name: "Transactions",
          detail: "Search, filter, edit and delete recorded income and expenses.",
          figure: transactionCount === undefined ? "—" : `${transactionCount} in period`,
          icon: ListOrdered,
          to: "/transactions",
        },
        {
          name: "Add a transaction",
          detail: "Amount, income or expense, category, account, date and description.",
          figure: "New entry",
          icon: Plus,
          to: "/add",
        },
        {
          name: "Accounts",
          detail: "Cash, bank, wallet and card balances, with transfers between accounts.",
          figure: accounts.data === undefined ? "—" : `${accounts.data.length} accounts`,
          icon: Landmark,
          to: "/accounts",
        },
      ],
    },
    {
      title: "Plan",
      rows: [
        {
          name: "Budgets",
          detail: "One overall limit or per-category limits for the selected month.",
          figure: monthlyLimit ? formatMoney(monthlyLimit) : "No limit set",
          icon: SlidersHorizontal,
          to: "/budget",
        },
        {
          name: "Savings goals",
          detail: "Target amount, amount saved and an optional deadline.",
          figure: goals.data === undefined ? "—" : `${goals.data.length} goals`,
          icon: Target,
          to: "/goals",
        },
        {
          name: "Recurring bills",
          detail: "Bills and subscriptions with next due date, frequency and paid state.",
          figure: unpaidBills === 0 ? "All paid" : `${unpaidBills} unpaid`,
          icon: Repeat,
          to: "/recurring",
        },
      ],
    },
    {
      title: "Review",
      rows: [
        {
          name: "Insights",
          detail: "Period totals, income against expense, category split, daily spending and forecast.",
          figure: formatMonth(month),
          icon: TrendingUp,
          to: "/insights",
        },
        {
          name: "Export reports",
          detail: "CSV or PDF of the filtered transaction list, or a report for a custom date range.",
          figure: "CSV / PDF",
          icon: Download,
          to: "/transactions",
        },
      ],
    },
    {
      title: "Across the app",
      rows: [
        {
          name: "Alerts",
          detail: "Budget threshold and upcoming bill reminders, with the unread count in the header.",
          figure: unread.data === undefined ? "—" : `${unread.data} unread`,
          icon: Bell,
          to: "/settings",
        },
        {
          name: "Finance assistant",
          detail: "Ask about the figures recorded for the selected month.",
          figure: "Opens panel",
          icon: Bot,
          action: "chat",
        },
        {
          name: "Appearance",
          detail: "Light or dark workspace, applied to every screen.",
          figure: theme === "dark" ? "Dark" : "Light",
          icon: Sun,
          to: "/settings",
        },
      ],
    },
  ]

  return (
    <div className="flex flex-col gap-5">
      <p className="max-w-[62ch] text-[13.5px] leading-[1.6] text-muted-foreground">
        Every screen in MoneyFlow, grouped by the part of the month it belongs to. Each row opens
        the screen it describes.
      </p>

      <div className="glass-card overflow-hidden">
        {groups.map((group) => (
          <section key={group.title} aria-label={group.title}>
            <h2 className="capability-group-title">{group.title}</h2>
            {group.rows.map((row) => (
              <Row key={row.name} row={row} />
            ))}
          </section>
        ))}
      </div>

      <p className="text-[13px] leading-[1.6] text-muted-foreground">
        Amounts are recorded in Pakistani rupees. Figures in the right column come from your own
        account for the selected month.
      </p>
    </div>
  )
}
