import { useMemo, useState, type CSSProperties } from "react"
import { Check, Clock3, Loader2, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { GoalDrawer } from "@/components/goals/goal-drawer"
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { apiErrorMessage } from "@/lib/api"
import { formatDate, formatMoney, roundMoney } from "@/lib/format"
import {
  useAccounts,
  useAddGoalContribution,
  useDeleteGoal,
  useGoalContributions,
  useGoals,
} from "@/lib/queries"
import type { Account, Goal } from "@/lib/types"
import { cn } from "@/lib/utils"

function daysLeft(deadline: string | null) {
  if (!deadline) return null
  const diff = new Date(deadline).getTime() - Date.now()
  return Math.ceil(diff / 86_400_000)
}

function GoalPlate({
  goal,
  adding,
  amount,
  sourceAccountId,
  accounts,
  accountsLoading,
  accountsError,
  onAmount,
  onSourceAccount,
  onRetryAccounts,
  onStartAdding,
  onCancelAdding,
  onSaveMoney,
  onViewHistory,
  onEdit,
  onDelete,
  saving,
  animationDelay,
}: {
  goal: Goal
  adding: boolean
  amount: string
  sourceAccountId: string
  accounts: Account[]
  accountsLoading: boolean
  accountsError: boolean
  onAmount: (value: string) => void
  onSourceAccount: (value: string) => void
  onRetryAccounts: () => void
  onStartAdding: () => void
  onCancelAdding: () => void
  onSaveMoney: () => void
  onViewHistory: () => void
  onEdit: () => void
  onDelete: () => void
  saving: boolean
  animationDelay: string
}) {
  const target = Number(goal.target_amount)
  const saved = Number(goal.saved_amount)
  const remaining = roundMoney(Math.max(target - saved, 0))
  const percent = Math.min(Math.max(goal.progress_percent, 0), 100)
  const left = daysLeft(goal.deadline)
  const overdue = left !== null && left < 0
  const selectedAccount = accounts.find((account) => String(account.id) === sourceAccountId)

  return (
    <article
      className="goal-plate dashboard-surface glass-card page-card-in relative flex min-h-[168px] flex-col overflow-hidden rounded-2xl border border-border/80 bg-card/90 shadow-md"
      style={{ animationDelay }}
    >
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-8 bg-gradient-to-t from-primary/22 to-primary/6 transition-[height] duration-500 ease-out",
          percent > 0 && "border-t border-primary/30",
        )}
        style={{ height: `${percent}%` }}
        aria-hidden="true"
      />

      <div className="relative z-10 flex flex-1 flex-col p-3.5 pb-2">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13.5px] font-medium leading-tight">{goal.name}</p>
            <p className="tabular mt-2 flex flex-wrap items-baseline text-[11px] text-muted-foreground">
              <span>{formatMoney(saved)}</span>
              <span className="mx-[0.32em]">of</span>
              <span>{formatMoney(target)}</span>
            </p>
          </div>

          <span className="tabular shrink-0 text-[14px] font-semibold leading-tight">
            {Math.round(goal.progress_percent)}%
          </span>

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-6 shrink-0 text-muted-foreground"
                  aria-label={`Actions for ${goal.name}`}
                />
              }
            >
              <MoreHorizontal className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem onClick={onViewHistory}>
                <Clock3 className="size-4" />
                Contribution history
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onStartAdding}>
                <Plus className="size-4" />
                Add money
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onEdit}>
                <Pencil className="size-4" />
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onClick={onDelete}>
                <Trash2 className="size-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <p className="tabular mt-2 text-[10.5px] text-muted-foreground">
          {left === null ? (
            "No deadline"
          ) : left === 0 ? (
            <span className="text-expense">Due today</span>
          ) : overdue ? (
            <span className="text-expense">{Math.abs(left)} days overdue</span>
          ) : (
            <>
              {left} days left
              {goal.deadline ? `\u00A0· ${formatDate(goal.deadline)}` : ""}
            </>
          )}
        </p>

        {adding && (
          <div className="mt-3">
            <form
              className="flex flex-col gap-1.5"
              onSubmit={(event) => {
                event.preventDefault()
                onSaveMoney()
              }}
            >
              <Input
                autoFocus
                inputMode="decimal"
                placeholder="Amount to add"
                value={amount}
                onChange={(event) => onAmount(event.target.value)}
                className="h-8 flex-1 text-[12px] tabular"
                aria-label={`Add money to ${goal.name}`}
              />
              <span className="text-[10px] text-muted-foreground">From account</span>
              <Select
                value={sourceAccountId || null}
                onValueChange={(value) => onSourceAccount(value ?? "")}
              >
                <SelectTrigger
                  className="h-8 w-full text-[11px]"
                  aria-label={`Source account for ${goal.name}`}
                >
                  {selectedAccount ? (
                    selectedAccount.name
                  ) : (
                    <SelectValue
                      placeholder={
                        accountsLoading
                          ? "Loading accounts..."
                          : accountsError
                            ? "Could not load accounts"
                            : "Select an account"
                      }
                    />
                  )}
                </SelectTrigger>
                <SelectContent>
                  {accounts.length === 0 ? (
                    <SelectItem value="none" disabled>
                      No eligible accounts
                    </SelectItem>
                  ) : (
                    accounts.map((account) => (
                      <SelectItem key={account.id} value={String(account.id)}>
                        <span className="flex w-full items-center justify-between gap-4">
                          <span>{account.name}</span>
                          <span className="tabular text-muted-foreground">{formatMoney(account.balance)}</span>
                        </span>
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
              {accountsError ? (
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] text-destructive">Could not load accounts.</p>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-[10px]"
                    type="button"
                    onClick={onRetryAccounts}
                  >
                    Retry
                  </Button>
                </div>
              ) : accounts.length === 0 && !accountsLoading ? (
                <p className="text-[10px] text-muted-foreground">
                  Add an active non-credit-card account before funding this goal.
                </p>
              ) : null}
              <div className="flex items-center justify-end gap-1.5">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-[11px]"
                  type="button"
                  onClick={onCancelAdding}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  className="h-7 gap-1 px-2 text-[11px]"
                  type="submit"
                  disabled={saving || accountsLoading || accountsError || !sourceAccountId}
                >
                  {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
                  Add money
                </Button>
              </div>
            </form>
            {remaining > 0 && (
              <button
                type="button"
                onClick={() => onAmount(String(Math.round(remaining)))}
                className="tabular mt-1 text-[10px] text-steel transition-opacity hover:opacity-80"
              >
                Fill remaining {formatMoney(remaining)}
              </button>
            )}
          </div>
        )}
      </div>

      <div className="relative z-10 mt-auto flex items-center justify-between gap-2 border-t border-border/60 px-3.5 py-2">
        {remaining > 0 && !adding ? (
          <button
            type="button"
            onClick={onStartAdding}
            className="flex items-center gap-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
          >
            <Plus className="size-3" />
            Add money
          </button>
        ) : (
          <span className="text-[11px] text-muted-foreground">
            {remaining > 0 ? "Adding money" : ""}
          </span>
        )}

        {remaining > 0 ? (
          <span className="tabular text-[11px] text-muted-foreground">
            {formatMoney(remaining)} to go
          </span>
        ) : (
          <span className="flex items-center gap-1 text-[11px] text-income">
            <Check className="size-3" strokeWidth={2.6} />
            Reached
          </span>
        )}
      </div>
    </article>
  )
}

export function GoalsPage() {
  const goals = useGoals()
  const accounts = useAccounts()
  const addContribution = useAddGoalContribution()
  const deleteGoal = useDeleteGoal()

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [celebrating, setCelebrating] = useState(false)
  const [editing, setEditing] = useState<Goal | null>(null)
  const [addingTo, setAddingTo] = useState<number | null>(null)
  const [amount, setAmount] = useState("")
  const [sourceAccountId, setSourceAccountId] = useState("")
  const [historyGoal, setHistoryGoal] = useState<Goal | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Goal | null>(null)
  const contributions = useGoalContributions(historyGoal?.id ?? null)

  const list = useMemo(() => goals.data ?? [], [goals.data])
  const availableAccounts = useMemo(
    () => (accounts.data ?? []).filter((account) => account.is_active && account.type !== "credit_card"),
    [accounts.data],
  )

  const totals = useMemo(
    () =>
      list.reduce(
        (acc, goal) => ({
          target: roundMoney(acc.target + Number(goal.target_amount)),
          saved: roundMoney(acc.saved + Number(goal.saved_amount)),
        }),
        { target: 0, saved: 0 },
      ),
    [list],
  )

  const openGoals = useMemo(() => list.filter((goal) => goal.progress_percent < 100), [list])
  const reached = useMemo(() => list.filter((goal) => goal.progress_percent >= 100), [list])

  const shelves = useMemo(() => {
    const bands = [
      {
        key: "soon",
        label: "Due in 30 days",
        items: openGoals.filter((goal) => {
          const left = daysLeft(goal.deadline)
          return left !== null && left > 0 && left <= 30
        }),
      },
      {
        key: "today",
        label: "Due today",
        items: openGoals.filter((goal) => daysLeft(goal.deadline) === 0),
      },
      {
        key: "later",
        label: "Due later",
        items: openGoals.filter((goal) => {
          const left = daysLeft(goal.deadline)
          return left !== null && left > 30
        }),
      },
      {
        key: "none",
        label: "No deadline",
        items: openGoals.filter((goal) => goal.deadline === null),
      },
    ]

    return bands.filter((band) => band.items.length > 0)
  }, [openGoals])

  const saveMoney = (goal: Goal) => {
    const value = roundMoney(Number(amount.replace(/,/g, "")))
    const remainingToSave = roundMoney(Number(goal.target_amount) - Number(goal.saved_amount))
    if (!value || value <= 0) {
      toast.error("Amount must be greater than 0")
      return
    }
    if (value > remainingToSave) {
      toast.error(`You can add up to ${formatMoney(remainingToSave)}`)
      return
    }
    if (!sourceAccountId) {
      toast.error("Choose an account to fund this goal")
      return
    }

    addContribution.mutate(
      {
        id: goal.id,
        payload: { amount: value, account_id: Number(sourceAccountId) },
      },
      {
        onSuccess: () => {
          const total = roundMoney(Number(goal.saved_amount) + value)
          if (total >= Number(goal.target_amount)) {
            setCelebrating(true)
            window.setTimeout(() => setCelebrating(false), 2200)
          }
          toast.success(
            total >= Number(goal.target_amount)
              ? `${goal.name} goal completed!`
              : `${formatMoney(value)} added to ${goal.name}`,
          )
          setAddingTo(null)
          setAmount("")
          setSourceAccountId("")
        },
        onError: (error) => toast.error(apiErrorMessage(error, "Could not fund goal")),
      },
    )
  }

  const openNew = () => {
    setEditing(null)
    setDrawerOpen(true)
  }

  const plateProps = (goal: Goal) => ({
    goal,
    adding: addingTo === goal.id,
    amount: addingTo === goal.id ? amount : "",
    sourceAccountId,
    accounts: availableAccounts,
    accountsLoading: accounts.isLoading,
    accountsError: accounts.isError,
    onAmount: setAmount,
    onSourceAccount: setSourceAccountId,
    onRetryAccounts: () => void accounts.refetch(),
    onStartAdding: () => {
      setAddingTo(goal.id)
      setAmount("")
      setSourceAccountId("")
    },
    onCancelAdding: () => {
      setAddingTo(null)
      setAmount("")
      setSourceAccountId("")
    },
    onSaveMoney: () => saveMoney(goal),
    onViewHistory: () => setHistoryGoal(goal),
    onEdit: () => {
      setEditing(goal)
      setDrawerOpen(true)
    },
    onDelete: () => setPendingDelete(goal),
    saving: addContribution.isPending && addingTo === goal.id,
  })

  return (
    <div className="page-enter relative mx-auto w-full max-w-[900px]">
      {celebrating && <div className="goal-celebration" role="status" aria-label="Goal completed celebration">{Array.from({ length: 24 }, (_, index) => <i key={index} style={{ "--piece": index, "--piece-color": ["var(--primary)", "var(--accent-foreground)", "var(--expense)", "var(--mint)", "var(--steel)"][index % 5] } as CSSProperties} />)}<span>Goal reached!</span></div>}
      <section className="panel-hero flex flex-wrap items-end justify-between gap-3 p-4">
        <div>
          <p className="text-[11px] text-muted-foreground">Saved across goals</p>
          <p className="tabular text-[22px] font-semibold leading-tight tracking-[-0.01em]">
            {formatMoney(totals.saved)}
            <span className="ms-[0.35em] text-[13px] font-normal text-muted-foreground">
              of {formatMoney(totals.target)}
            </span>
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            {list.length} {list.length === 1 ? "goal" : "goals"}
            {totals.target > totals.saved
              ? `\u00A0· ${formatMoney(roundMoney(totals.target - totals.saved))} still to save`
              : ""}
          </p>
        </div>

        <Button size="sm" className="gap-1.5" onClick={openNew}>
          <Plus className="size-3.5" />
          New goal
        </Button>
      </section>

      {goals.isLoading ? (
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {[0, 1].map((tile) => (
            <div key={tile} className="h-[168px] animate-pulse rounded-lg bg-surface-2/60" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="mt-6 flex flex-col items-start gap-3 rounded-lg border border-dashed border-border/70 px-4 py-8">
          <div>
            <p className="text-[13.5px] font-medium">No goals yet</p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              Set a target amount and deadline to track monthly saving.
            </p>
          </div>
          <Button size="sm" className="gap-1.5" onClick={openNew}>
            <Plus className="size-3.5" />
            Create first goal
          </Button>
        </div>
      ) : (
        <div className="mt-5 flex flex-col gap-6">
          {shelves.map((shelf) => (
            <section key={shelf.key}>
              <div className="flex items-center gap-2">
                <h2 className="text-[11.5px] font-medium text-muted-foreground">{shelf.label}</h2>
                <span className="tabular text-[11px] text-muted-foreground">
                  {shelf.items.length}
                </span>
                <span className="h-px flex-1 bg-border/60" />
              </div>
              <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                {shelf.items.map((goal, index) => (
                  <GoalPlate key={goal.id} animationDelay={`${index * 70}ms`} {...plateProps(goal)} />
                ))}
              </div>
            </section>
          ))}

          {reached.length > 0 && (
            <section>
              <div className="flex items-center gap-2">
                <h2 className="text-[11.5px] font-medium text-muted-foreground">Reached</h2>
                <span className="tabular text-[11px] text-muted-foreground">{reached.length}</span>
                <span className="h-px flex-1 bg-border/60" />
              </div>
              <ul className="mt-2.5 grid gap-2 sm:grid-cols-2" aria-label="Reached goals">
                {reached.map((goal) => (
                  <li key={goal.id} className="dashboard-surface glass-card page-card-in flex items-center gap-2 rounded-xl border border-border/80 bg-card/90 p-3 shadow-md">
                    <Check className="size-3.5 shrink-0 text-income" strokeWidth={2.4} />
                    <p className="min-w-0 flex-1 truncate text-[12.5px]">{goal.name}</p>
                    <p className="tabular text-[12px] text-muted-foreground">
                      {formatMoney(Number(goal.saved_amount))}
                    </p>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-6 text-muted-foreground"
                      onClick={() => setHistoryGoal(goal)}
                      aria-label={`View contribution history for ${goal.name}`}
                    >
                      <Clock3 className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-6 text-muted-foreground"
                      onClick={() => setPendingDelete(goal)}
                      aria-label={`Delete ${goal.name}`}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}

        </div>
      )}

      <GoalDrawer
        key={editing?.id ?? "new"}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        goal={editing}
      />

      <Dialog open={Boolean(pendingDelete)} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle className="text-[15px]">Delete goal</DialogTitle>
            <DialogDescription className="text-[12.5px]">
              {pendingDelete?.name} · {formatMoney(Number(pendingDelete?.saved_amount ?? 0))} saved.
              Deleting it removes the goal, but does not refund contributions to their source accounts.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteGoal.isPending}
              onClick={() => {
                if (!pendingDelete) return
                deleteGoal.mutate(pendingDelete.id, {
                  onSuccess: () => {
                    toast.success("Goal deleted")
                    setPendingDelete(null)
                  },
                  onError: (error) => toast.error(apiErrorMessage(error, "Delete failed")),
                })
              }}
            >
              {deleteGoal.isPending && <Loader2 className="size-4 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(historyGoal)} onOpenChange={(open) => !open && setHistoryGoal(null)}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle className="text-[15px]">Contribution history</DialogTitle>
            <DialogDescription className="text-[12.5px]">
              Money added to {historyGoal?.name} and the account it came from.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[55vh] overflow-y-auto">
            {contributions.isLoading ? (
              <p className="py-5 text-center text-[12px] text-muted-foreground">Loading history...</p>
            ) : contributions.isError ? (
              <div className="py-5 text-center">
                <p className="text-[12px] text-destructive">Could not load contribution history.</p>
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-1"
                  onClick={() => void contributions.refetch()}
                >
                  Try again
                </Button>
              </div>
            ) : (contributions.data?.length ?? 0) === 0 ? (
              <p className="py-5 text-center text-[12px] text-muted-foreground">No contributions yet.</p>
            ) : (
              <ul className="divide-y divide-border/60">
                {contributions.data?.map((contribution) => (
                  <li key={contribution.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px]">
                        Added {formatMoney(contribution.amount)} from {contribution.account_name}
                      </p>
                      <p className="mt-1 text-[11px] text-muted-foreground">{formatDate(contribution.date)}</p>
                    </div>
                    <span className="tabular shrink-0 text-[12px] font-medium">
                      {formatMoney(contribution.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
