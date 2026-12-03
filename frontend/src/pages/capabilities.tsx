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

interface CapabilityRow {
  name: string
  detail: string
  icon: LucideIcon
  to?: string
  action?: "chat"
}

interface CapabilityGroup {
  title: string
  rows: CapabilityRow[]
}

const GROUPS: CapabilityGroup[] = [
  {
    title: "Record",
    rows: [
      {
        name: "Transactions",
        detail: "See, search, edit and delete every income and expense.",
        icon: ListOrdered,
        to: "/transactions",
      },
      {
        name: "Add transaction",
        detail: "Enter a new income or expense in a few fields.",
        icon: Plus,
        to: "/add",
      },
      {
        name: "Accounts",
        detail: "Track cash, bank, wallet and card balances, and move money between them.",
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
        detail: "Set one monthly limit or a limit for each category.",
        icon: SlidersHorizontal,
        to: "/budget",
      },
      {
        name: "Goals",
        detail: "Save toward a target amount with an optional deadline.",
        icon: Target,
        to: "/goals",
      },
      {
        name: "Recurring",
        detail: "Keep bills and subscriptions with their next due date, and mark them paid.",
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
        detail: "Totals, trends and category breakdown for the chosen period.",
        icon: TrendingUp,
        to: "/insights",
      },
      {
        name: "Export",
        detail: "Download the transaction list or a report as CSV or PDF.",
        icon: Download,
        to: "/transactions",
      },
    ],
  },
  {
    title: "Other",
    rows: [
      {
        name: "Alerts",
        detail: "Reminders when a budget is nearly used or a bill is due.",
        icon: Bell,
        to: "/settings",
      },
      {
        name: "Assistant",
        detail: "Ask questions about your recorded figures.",
        icon: Bot,
        action: "chat",
      },
      {
        name: "Appearance",
        detail: "Switch the workspace between light and dark.",
        icon: Sun,
        to: "/settings",
      },
    ],
  },
]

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
  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-[58ch] text-[13px] leading-[1.55] text-muted-foreground">
        Here is everything MoneyFlow lets you do. Tap any row to open it.
      </p>

      <div className="glass-card overflow-hidden">
        {GROUPS.map((group) => (
          <section key={group.title} aria-label={group.title}>
            <h2 className="capability-group-title">{group.title}</h2>
            {group.rows.map((row) => (
              <Row key={row.name} row={row} />
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}
