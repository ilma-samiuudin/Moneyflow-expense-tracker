import { useMemo, useState } from "react"
import {
  CheckCircle2,
  Loader2,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  Repeat,
  RotateCw,
  Trash2,
} from "lucide-react"
import { toast } from "sonner"
import { RecurringDrawer } from "@/components/recurring/recurring-drawer"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { apiErrorMessage } from "@/lib/api"
import { formatDate, formatMoney, roundMoney } from "@/lib/format"
import {
  useAccounts,
  useCategories,
  useDeleteRecurring,
  useMarkRecurringPaid,
  useNotifications,
  useRecurring,
  useRetryRecurring,
  useRunRecurring,
  useUpdateRecurring,
} from "@/lib/queries"
import type { RecurringFrequency, RecurringRule } from "@/lib/types"
import { cn } from "@/lib/utils"

const DAYS_PER_YEAR = 365.2425
const MONTHLY_FACTOR: Record<RecurringFrequency, number> = {
  daily: DAYS_PER_YEAR / 12,
  weekly: DAYS_PER_YEAR / 7 / 12,
  monthly: 1,
  yearly: 1 / 12,
}

function monthlyAmount(rule: RecurringRule) {
  return roundMoney(Number(rule.amount) * MONTHLY_FACTOR[rule.frequency])
}

export function RecurringPage() {
  const rules = useRecurring()
  const accounts = useAccounts()
  const categories = useCategories()
  const updateRecurring = useUpdateRecurring()
  const deleteRecurring = useDeleteRecurring()
  const markPaid = useMarkRecurringPaid()
  const notifications = useNotifications(60_000)
  const retryRecurring = useRetryRecurring()
  const runRecurring = useRunRecurring()

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editing, setEditing] = useState<RecurringRule | null>(null)
  const [pendingDelete, setPendingDelete] = useState<RecurringRule | null>(null)

  const list = useMemo(() => rules.data ?? [], [rules.data])

  const summary = useMemo(() => {
    const active = list.filter((rule) => rule.is_active)
    const expense = active
      .filter((rule) => rule.type === "expense")
      .reduce((sum, rule) => roundMoney(sum + monthlyAmount(rule)), 0)
    const income = active
      .filter((rule) => rule.type === "income")
      .reduce((sum, rule) => roundMoney(sum + monthlyAmount(rule)), 0)

    return { active: active.length, expense, income }
  }, [list])

  const accountTotals = new Map<number | null, number>()
  for (const rule of list) {
    if (!rule.is_active || rule.type !== "expense") continue
    const current = accountTotals.get(rule.account_id) ?? 0
    accountTotals.set(rule.account_id, roundMoney(current + monthlyAmount(rule)))
  }
  const accountBreakdown = Array.from(accountTotals, ([accountId, amount]) => ({
    id: accountId,
    name: accountId === null
      ? "Account required"
      : accounts.data?.find((account) => account.id === accountId)?.name ?? "Account",
    amount,
  })).sort((a, b) => b.amount - a.amount)

  const categoryName = (id: number) =>
    categories.data?.find((category) => category.id === id)?.name ?? "Uncategorised"

  const toggleActive = (rule: RecurringRule) => {
    updateRecurring.mutate(
      { id: rule.id, payload: { is_active: !rule.is_active } },
      {
        onSuccess: () => toast.success(rule.is_active ? "Rule paused" : "Rule resumed"),
        onError: (error) => toast.error(apiErrorMessage(error, "Could not update rule")),
      },
    )
  }

  const runNow = () => {
    runRecurring.mutate(undefined, {
      onSuccess: (result) => {
        if (result.skipped_transactions > 0) {
          toast.warning(
            `${result.created_transactions} created; ${result.skipped_transactions} recurring payment(s) skipped. Check the rule cards for the reason.`,
          )
        } else {
          toast.success(
            result.created_transactions > 0
              ? `${result.created_transactions} transactions created`
              : "No rules are due",
          )
        }
      },
      onError: (error) => toast.error(apiErrorMessage(error, "Run failed")),
    })
  }

  return (
    <div className="mx-auto w-full max-w-[900px]">
      <section className="flex flex-col gap-3 border-b border-border/60 pb-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] text-muted-foreground">Monthly committed</p>
          <p className="tabular text-[clamp(18px,5vw,22px)] font-semibold tracking-tight leading-tight">
            {formatMoney(summary.expense)}
            <span className="text-[clamp(11px,3vw,13px)] font-normal text-muted-foreground">
              {" "}
              out · {formatMoney(summary.income)} in
            </span>
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {summary.active} active {summary.active === 1 ? "rule" : "rules"} ·{" "}
            {list.length - summary.active} paused
          </p>
          <div className="mt-2.5 border-t border-border/50 pt-2">
            <p className="text-[10px] font-medium text-muted-foreground">
              Monthly expense by account
            </p>
            {accountBreakdown.length > 0 ? (
              <div className="mt-1.5 grid grid-cols-1 gap-1.5 min-[360px]:grid-cols-2 sm:max-w-2xl">
                {accountBreakdown.map((item) => (
                  <div
                    key={item.id ?? "unassigned"}
                    className="flex min-w-0 items-center justify-between gap-2 rounded-md bg-muted/30 px-2 py-1"
                  >
                    <span className="truncate text-[10px] text-muted-foreground">{item.name}</span>
                    <span className="tabular shrink-0 text-[10.5px] font-semibold">
                      {formatMoney(item.amount)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-[10px] text-muted-foreground">No active expense rules</p>
            )}
          </div>
        </div>

        <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto sm:justify-end">
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5"
            onClick={runNow}
            disabled={runRecurring.isPending || summary.active === 0}
          >
            {runRecurring.isPending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Play className="size-3.5" />
            )}
            Run due now
          </Button>
          <Button
            size="sm"
            className="gap-1.5"
            onClick={() => {
              setEditing(null)
              setDrawerOpen(true)
            }}
          >
            <Plus className="size-3.5" />
            New rule
          </Button>
        </div>
      </section>

      {rules.isLoading ? (
        <div className="mt-5 space-y-2">
          {[0, 1, 2].map((row) => (
            <div key={row} className="h-14 animate-pulse rounded-md bg-surface-2/60" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="mt-5 flex flex-col items-start gap-3 rounded-lg border border-dashed border-border/70 px-4 py-8">
          <div>
            <p className="text-[13.5px] font-medium">No recurring rules</p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              Rent, bills and salary — set them once and transactions are created automatically.
            </p>
          </div>
          <Button
            size="sm"
            className="gap-1.5"
            onClick={() => {
              setEditing(null)
              setDrawerOpen(true)
            }}
          >
            <Plus className="size-3.5" />
            Add first rule
          </Button>
        </div>
      ) : (
        <ul
          className="mt-5 grid gap-3 sm:grid-cols-2"
          aria-label="Recurring rules"
        >
          {list.map((rule, index) => {
            const isIncome = rule.type === "income"
            const linkedAccount = accounts.data?.find((account) => account.id === rule.account_id)
            const accountMissing = !isIncome
              && (!rule.account_id || (linkedAccount && !linkedAccount.is_active))
            const kindLabel = rule.kind.charAt(0).toUpperCase() + rule.kind.slice(1)
            const statusLabel = rule.payment_status.charAt(0).toUpperCase() + rule.payment_status.slice(1)
            const skippedNotification = (notifications.data ?? []).find((notification) =>
              !notification.is_read
              && notification.code?.startsWith(`insufficient_balance:${rule.id}:`),
            )
            const skippedDate = skippedNotification?.code?.match(
              /^insufficient_balance:\d+:(\d{4}-\d{2}-\d{2})$/,
            )?.[1]

            return (
              <li
                key={rule.id}
                className={cn(
                  "glass-card recurring-rule-card page-card-in group relative flex items-center gap-3 rounded-xl border border-border/80 bg-card/90 p-3.5 shadow-md",
                  !rule.is_active && "opacity-60",
                )}
                style={{ animationDelay: `${Math.min(index, 8) * 65}ms` }}
              >
                <Repeat
                  className={cn("size-4 shrink-0", isIncome ? "text-income" : "text-expense")}
                  strokeWidth={1.8}
                  aria-hidden="true"
                />

                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-medium leading-tight">
                    {rule.description || categoryName(rule.category_id)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">{kindLabel}</p>
                  <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                    {categoryName(rule.category_id)} · {rule.frequency}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        "inline-flex rounded-full border px-1.5 py-0.5 text-[9px] font-semibold leading-tight",
                        skippedNotification || accountMissing
                          ? "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
                          : rule.payment_status === "paid"
                            ? "border-income/25 bg-income/10 text-income"
                            : rule.payment_status === "overdue"
                              ? "border-expense/25 bg-expense/10 text-expense"
                              : "border-border bg-muted/50 text-muted-foreground",
                      )}
                    >
                      {skippedNotification
                        ? "Skipped · insufficient balance"
                        : accountMissing
                          ? "Account required"
                        : rule.is_active
                          ? statusLabel
                          : "paused"}
                    </span>
                    {rule.is_active && <span>{formatDate(rule.next_run_date)}</span>}
                  </div>
                  {skippedNotification && skippedDate && (
                    <Button
                      variant="outline"
                      size="xs"
                      className="mt-1.5 border-red-500/25 text-red-700 hover:bg-red-500/10 dark:text-red-300"
                      disabled={retryRecurring.isPending}
                      onClick={() => retryRecurring.mutate(
                        { id: rule.id, occurrenceDate: skippedDate },
                        {
                          onSuccess: () => toast.success(`${rule.description || kindLabel} payment retried`),
                          onError: (error) => toast.error(apiErrorMessage(error, "Retry failed")),
                        },
                      )}
                    >
                      {retryRecurring.isPending
                        ? <Loader2 className="size-3 animate-spin" />
                        : <RotateCw className="size-3" />}
                      Retry
                    </Button>
                  )}
                  {accountMissing && (
                    <Button
                      variant="outline"
                      size="xs"
                      className="mt-1.5 border-red-500/25 text-red-700 hover:bg-red-500/10 dark:text-red-300"
                      onClick={() => {
                        setEditing(rule)
                        setDrawerOpen(true)
                      }}
                    >
                      Select account
                    </Button>
                  )}
                </div>

                <div className="text-right">
                  <p
                    className={cn(
                      "tabular text-[14px] font-semibold leading-tight",
                      isIncome && "text-income",
                    )}
                  >
                    {isIncome ? "+\u00A0" : "−\u00A0"}
                    {formatMoney(Number(rule.amount))}
                  </p>
                  <p className="tabular mt-0.5 text-[10.5px] text-muted-foreground">
                    ≈ {formatMoney(monthlyAmount(rule))}/mo
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={rule.is_active}
                  aria-label={`${rule.is_active ? "Pause" : "Resume"} ${rule.description ?? "rule"}`}
                  onClick={() => toggleActive(rule)}
                  className={cn(
                    "relative h-5 w-9 shrink-0 rounded-full transition-colors",
                    rule.is_active ? "bg-steel" : "bg-border",
                  )}
                >
                  <span
                    className={cn(
                      "absolute top-0.5 size-4 rounded-full bg-background transition-[left]",
                      rule.is_active ? "left-4.5" : "left-0.5",
                    )}
                  />
                </button>

                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 max-sm:opacity-100"
                        aria-label={`Actions for ${rule.description ?? "rule"}`}
                      />
                    }
                  >
                    <MoreHorizontal className="size-4" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-40">
                    {(rule.kind === "bill" || rule.kind === "subscription") && rule.payment_status !== "paid" && (
                      <DropdownMenuItem
                        onClick={() => markPaid.mutate(rule.id, {
                          onSuccess: () => toast.success(`${rule.description || kindLabel} marked paid`),
                          onError: (error) => toast.error(apiErrorMessage(error, "Could not mark as paid")),
                        })}
                      >
                        <CheckCircle2 className="size-4" />
                        Mark as paid
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem
                      onClick={() => {
                        setEditing(rule)
                        setDrawerOpen(true)
                      }}
                    >
                      <Pencil className="size-4" />
                      Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem variant="destructive" onClick={() => setPendingDelete(rule)}>
                      <Trash2 className="size-4" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            )
          })}
        </ul>
      )}

      {list.length > 0 && (
        <p className="mt-3 text-[11px] text-muted-foreground">
          A background job runs due rules every 6 hours. Use “Run due now” to run them immediately.
        </p>
      )}

      <RecurringDrawer
        key={editing?.id ?? "new"}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        rule={editing}
      />

      <Dialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
      >
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle className="text-[15px]">Delete recurring rule</DialogTitle>
            <DialogDescription className="text-[12.5px]">
              {pendingDelete?.description ?? "This rule"} ·{" "}
              {formatMoney(Number(pendingDelete?.amount ?? 0))}. No further transactions will be
              generated; existing transactions stay as they are.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteRecurring.isPending}
              onClick={() => {
                if (!pendingDelete) return
                deleteRecurring.mutate(pendingDelete.id, {
                  onSuccess: () => {
                    toast.success("Rule deleted")
                    setPendingDelete(null)
                  },
                  onError: (error) => toast.error(apiErrorMessage(error, "Delete failed")),
                })
              }}
            >
              {deleteRecurring.isPending && <Loader2 className="size-4 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
