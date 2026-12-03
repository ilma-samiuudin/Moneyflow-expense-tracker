import { useEffect, useMemo, useState } from "react"
import { useQueries } from "@tanstack/react-query"
import { AlertTriangle, Plus } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { currencySymbol, formatMoney, formatMonth, monthRange } from "@/lib/format"
import { useBudgetStatus, useCategories, useSetBudget, useTransactions } from "@/lib/queries"
import { budgetsApi } from "@/lib/api"
import { usePrefsStore } from "@/store/prefs"

type Limits = Record<string, number>

export function BudgetPage() {
  const month = usePrefsStore((state) => state.month)
  const categories = useCategories()
  const currentBudget = useBudgetStatus(month)
  const transactions = useTransactions({ ...monthRange(month), type: "expense", limit: 500 })
  const budget = useSetBudget()

  const [monthlyLimit, setMonthlyLimit] = useState("")
  const [drafts, setDrafts] = useState<Limits>({})

  useEffect(() => {
    const dirty = Boolean(monthlyLimit) || Object.keys(drafts).length > 0
    if (!dirty) return
    const confirmNavigation = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Element)) return
      const link = target.closest("a[href]") as HTMLAnchorElement | null
      const button = target.closest("button")
      const routeButtons = new Set(["Dashboard", "Transactions", "Accounts", "Budgets", "Goals", "Recurring", "Insights", "Add transaction", "Settings"])
      const leavesPage = Boolean(link && link.origin === window.location.origin && link.pathname !== window.location.pathname)
        || Boolean(button && routeButtons.has(button.textContent?.trim() ?? ""))
      if (!leavesPage) return
      if (!window.confirm("You have unsaved budget changes. Leave this page?")) {
        event.preventDefault()
        event.stopImmediatePropagation()
      }
    }
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ""
    }
    const currentUrl = window.location.href
    const confirmHistoryNavigation = (event: PopStateEvent) => {
      if (window.confirm("You have unsaved budget changes. Leave this page?")) return
      event.preventDefault()
      event.stopImmediatePropagation()
      window.history.pushState(event.state, "", currentUrl)
    }
    document.addEventListener("click", confirmNavigation, true)
    window.addEventListener("popstate", confirmHistoryNavigation, true)
    window.addEventListener("beforeunload", warn)
    return () => {
      document.removeEventListener("click", confirmNavigation, true)
      window.removeEventListener("popstate", confirmHistoryNavigation, true)
      window.removeEventListener("beforeunload", warn)
    }
  }, [monthlyLimit, drafts])

  const spentByCategory = useMemo(() => {
    const totals: Limits = {}
    for (const tx of transactions.data ?? []) {
      const category =
        categories.data?.find((item) => item.id === tx.category_id)?.name ?? "Uncategorised"
      totals[category] = (totals[category] ?? 0) + Number(tx.amount)
    }
    return totals
  }, [transactions.data, categories.data])

  const totalSpent = Object.values(spentByCategory).reduce((sum, value) => sum + value, 0)
  const cap =
    Number(monthlyLimit) ||
    Number(currentBudget.data?.monthly_limit ?? 0)
  const percent = cap ? Math.min((totalSpent / cap) * 100, 100) : 0

  const expenseCategories = (categories.data ?? []).filter((item) => item.type === "expense")
  const categoryBudgets = useQueries({ queries: expenseCategories.map((category) => ({
    queryKey: ["budget", month, category.id],
    queryFn: () => budgetsApi.status(month, category.id),
    retry: false,
  })) })
  const limitsById: Limits = Object.fromEntries(expenseCategories.map((category, index) =>
    [String(category.id), categoryBudgets[index]?.data?.monthly_limit ?? 0],
  ))

  const saveCategory = (name: string) => {
    const category = expenseCategories.find((item) => item.name === name)
    const value = Number(drafts[name] ?? (category ? limitsById[String(category.id)] : 0))
    if (!category || value <= 0) return
    budget.mutate({ month, limit: value, category_id: category.id }, {
      onSuccess: () => {
        setDrafts((current) => { const next = { ...current }; delete next[name]; return next })
        toast.success(`${name} limit saved`)
      },
      onError: () => toast.error(`Could not save ${name} limit`),
    })
  }

  const saveMonthly = () => {
    const value = Number(monthlyLimit || currentBudget.data?.monthly_limit)
    if (!value) return
    budget.mutate(
      { month, limit: value },
      {
        onSuccess: () => { setMonthlyLimit(""); toast.success("Monthly limit updated") },
        onError: () => toast.error("Could not update limit"),
      },
    )
  }

  return (
    <div className="page-enter flex flex-col gap-4">
      <section className="panel-hero flex flex-wrap items-end gap-6 p-5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[12.5px] text-muted-foreground">
            <span>{formatMonth(month)}</span>
            <span aria-hidden="true">/</span>
            <span>{expenseCategories.length} expense categories</span>
          </div>

          <p className="display mt-3 text-[34px] leading-none font-semibold">
            {formatMoney(totalSpent)}
            <span className="ml-2 font-sans text-[13px] font-normal text-muted-foreground">
              spent
            </span>
          </p>

          <p className="mt-2 text-[12.5px] text-muted-foreground">
            {cap
              ? `${formatMoney(Math.max(cap - totalSpent, 0))} remaining of ${formatMoney(cap)} limit`
              : "No limit set for this month yet."}
          </p>

          <div className="mt-4 flex max-w-md gap-2">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[12px] text-muted-foreground">{currencySymbol()}</span>
              <Input
                type="number"
                min="0"
                step="0.01"
                placeholder="Monthly spending limit"
                className="pl-12"
                value={monthlyLimit || (currentBudget.data?.monthly_limit ? String(currentBudget.data.monthly_limit) : "")}
                onChange={(event) => setMonthlyLimit(event.target.value)}
                aria-label="Monthly spending limit"
              />
            </div>
            <Button
              disabled={!Number(monthlyLimit || currentBudget.data?.monthly_limit) || budget.isPending}
              onClick={saveMonthly}
            >
              Save limit
            </Button>
          </div>
        </div>

        <div
          className="budget-ring-3d relative grid size-[132px] shrink-0 place-items-center rounded-full"
          style={{
            background: `conic-gradient(${percent >= 90 ? "var(--expense)" : "var(--primary)"} ${percent}%, color-mix(in oklab, var(--foreground) 10%, transparent) 0)`,
          }}
          role="img"
          aria-label={`${Math.round(percent)} percent of monthly budget used`}
        >
          <div className="budget-ring-core grid size-[104px] place-content-center rounded-full bg-card text-center">
            <strong className="display text-[22px] leading-none">
              {cap ? `${Math.round(percent)}%` : "—"}
            </strong>
            <span className="mt-1 text-[10.5px] text-muted-foreground">used</span>
          </div>
        </div>
      </section>

      {cap > 0 && percent >= 80 && (
        <div className="glass-card flex items-center gap-3 p-4 text-[12.5px]">
          <AlertTriangle className="size-[18px] shrink-0 text-expense" strokeWidth={1.9} />
          <span>
            {percent >= 100
              ? `Limit crossed by ${formatMoney(totalSpent - cap)}.`
              : `${Math.round(percent)}% of the monthly limit used, ${formatMoney(Math.max(cap - totalSpent, 0))} left.`}
          </span>
        </div>
      )}

      <section className="glass-card overflow-hidden">
        <header className="flex items-end justify-between gap-3 border-b border-border/60 px-5 py-3.5">
          <div>
            <h2 className="font-heading text-[13.5px] font-semibold tracking-tight">
              Category limits
            </h2>
            <p className="mt-0.5 text-[11.5px] text-muted-foreground">
              Category limits sync with your account.
            </p>
          </div>
        </header>

        {expenseCategories.length === 0 ? (
          <p className="px-5 py-8 text-center text-[12.5px] text-muted-foreground">
            Add expense categories to create category budgets.
          </p>
        ) : (
          <ul className="divide-y divide-border/60">
            {expenseCategories.map((category) => {
              const amount = spentByCategory[category.name] ?? 0
              const limit = limitsById[String(category.id)] ?? 0
              const ratio = limit ? Math.min((amount / limit) * 100, 100) : 0
              const warn = limit > 0 && ratio >= 80

              return (
                <li
                  key={category.id}
                  className="grid grid-cols-1 items-center gap-3 px-5 py-3.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium">{category.name}</p>
                    <p className="mt-0.5 tabular text-[11.5px] text-muted-foreground">
                      {formatMoney(amount)} spent
                      {limit ? ` of ${formatMoney(limit)}` : " · no limit"}
                    </p>
                    {limit > 0 && amount > limit && (
                      <p className="mt-0.5 text-[11px] font-medium text-expense">
                        Over by {formatMoney(amount - limit)}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    {limit ? (
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                        <div
                          className={`h-full rounded-full transition-[width] duration-500 ${
                            warn ? "bg-expense" : "bg-primary"
                          }`}
                          style={{ width: `${ratio}%` }}
                        />
                      </div>
                    ) : (
                      <p className="flex-1 text-[11.5px] text-muted-foreground">No limit set</p>
                    )}
                    {warn && (
                      <AlertTriangle className="size-3.5 shrink-0 text-expense" aria-hidden="true" />
                    )}
                  </div>

                  <div className="flex gap-2">
                    <div className="relative">
                      <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">{currencySymbol()}</span>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="Limit"
                        aria-label={`${category.name} monthly limit`}
                        className="h-9 w-28 pl-10"
                        value={drafts[category.name] ?? (limit ? String(limit) : "")}
                        onChange={(event) => setDrafts({ ...drafts, [category.name]: Number(event.target.value) })}
                      />
                    </div>
                    <Button variant="secondary" size="sm" className="h-9" onClick={() => saveCategory(category.name)}>
                      <Plus className="size-3.5" />
                      Set
                    </Button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
