import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import {
  ArrowLeftRight,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react"
import { toast } from "sonner"
import { AccountDrawer } from "@/components/accounts/account-drawer"
import { TransferDrawer } from "@/components/accounts/transfer-drawer"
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
import { ACCOUNT_TYPES, accountTypeMeta } from "@/lib/account-meta"
import { apiErrorMessage } from "@/lib/api"
import { formatMoney, roundMoney } from "@/lib/format"
import { useAccounts, useDeleteAccount } from "@/lib/queries"
import type { Account } from "@/lib/types"
import { useInspectDepth } from "@/hooks/use-inspect-depth"
import { cn } from "@/lib/utils"

function AccountRow({
  account,
  onEdit,
  onTransfer,
  onDelete,
}: {
  account: Account
  onEdit: () => void
  onTransfer: () => void
  onDelete: () => void
}) {
  const meta = accountTypeMeta(account.type)
  const balance = Number(account.balance)
  const opening = Number(account.opening_balance)
  const movement = balance - opening
  const scale = Math.abs(opening) + Math.abs(movement) || 1
  const overdrawn = balance < 0

  return (
    <li className="group px-3 py-3 transition-colors hover:bg-surface-2/60 focus-within:bg-surface-2/60">
      <div className="flex items-center gap-3">
        <meta.icon className="size-4 shrink-0 text-steel" strokeWidth={1.8} aria-hidden="true" />

        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-medium leading-tight">{account.name}</p>
          <p className="mt-0.5 text-[10.5px] text-muted-foreground">
            {meta.label}
            {account.is_active ? "" : " · archived"}
          </p>
        </div>

        <div className="text-right">
          <p
            className={cn(
              "tabular text-[14px] font-semibold leading-tight",
              overdrawn && "text-expense",
            )}
          >
            {formatMoney(balance)}
          </p>
          <p className="tabular mt-0.5 text-[10.5px] text-muted-foreground">
            opening {formatMoney(opening)}
          </p>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                className="size-7 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 max-sm:opacity-100"
                aria-label={`Actions for ${account.name}`}
              />
            }
          >
            <MoreHorizontal className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onClick={onTransfer}>
              <ArrowLeftRight className="size-4" />
              Transfer from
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

      <div className="grid grid-rows-[0fr] transition-[grid-template-rows] duration-300 ease-out group-hover:grid-rows-[1fr] group-focus-within:grid-rows-[1fr]">
        <div className="overflow-hidden">
          <div className="mt-2.5 flex items-center gap-2.5 pl-7">
            <div className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-border/70">
              <span
                className="h-full bg-muted-foreground/35"
                style={{ width: `${(Math.abs(opening) / scale) * 100}%` }}
              />
              <span
                className={cn("h-full", movement >= 0 ? "bg-income" : "bg-expense")}
                style={{ width: `${(Math.abs(movement) / scale) * 100}%` }}
              />
            </div>
            <p className="tabular shrink-0 text-[10.5px] text-muted-foreground">
              opening {formatMoney(opening)} · {movement >= 0 ? "in" : "out"}{" "}
              {formatMoney(Math.abs(movement))}
            </p>
          </div>
        </div>
      </div>
    </li>
  )
}

export function AccountsPage() {
  const navigate = useNavigate()
  const accounts = useAccounts()
  const deleteAccount = useDeleteAccount()

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editing, setEditing] = useState<Account | null>(null)
  const [transferOpen, setTransferOpen] = useState(false)
  const [transferFromId, setTransferFromId] = useState<number | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Account | null>(null)
  const netWorthRef = useInspectDepth<HTMLElement>()

  const list = useMemo(() => accounts.data ?? [], [accounts.data])

  const sorted = useMemo(
    () =>
      [...list].sort((a, b) => {
        if (a.is_active !== b.is_active) return a.is_active ? -1 : 1
        return Number(b.balance) - Number(a.balance)
      }),
    [list],
  )

  const netWorth = useMemo(
    () => roundMoney(list.reduce((sum, account) => sum + Number(account.balance), 0)),
    [list],
  )

  const breakdown = useMemo(
    () =>
      ACCOUNT_TYPES.map((type) => {
        const group = list.filter((account) => account.type === type.value)
        return {
          ...type,
          count: group.length,
          total: roundMoney(group.reduce((sum, account) => sum + Number(account.balance), 0)),
        }
      }).filter((type) => type.count > 0),
    [list],
  )

  const openNew = () => {
    setEditing(null)
    setDrawerOpen(true)
  }

  const openTransfer = (account?: Account) => {
    setTransferFromId(account?.id ?? null)
    setTransferOpen(true)
  }

  const confirmDelete = () => {
    if (!pendingDelete) return

    deleteAccount.mutate(pendingDelete.id, {
      onSuccess: () => {
        toast.success("Account deleted")
        setPendingDelete(null)
      },
      onError: (error) => toast.error(apiErrorMessage(error, "Delete failed")),
    })
  }

  return (
    <div className="mx-auto w-full max-w-[900px]">
      <section ref={netWorthRef} className="glass-card inspect-depth p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] text-muted-foreground">Net worth</p>
            <p className="tabular text-[26px] font-semibold tracking-tight leading-tight">
              {formatMoney(netWorth)}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {list.length} {list.length === 1 ? "account" : "accounts"} · balances include transfers
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5"
              onClick={() => openTransfer()}
              disabled={list.length < 2}
            >
              <ArrowLeftRight className="size-3.5" />
              Transfer
            </Button>
            <Button size="sm" className="gap-1.5" onClick={openNew}>
              <Plus className="size-3.5" />
              New account
            </Button>
          </div>
        </div>

        {breakdown.length > 0 && (
          <dl className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-2 border-t border-border/50 pt-3">
            {breakdown.map((type) => (
              <div key={type.value}>
                <dt className="flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
                  <type.icon className="size-3" strokeWidth={1.8} aria-hidden="true" />
                  {type.label}
                  <span className="tabular">({type.count})</span>
                </dt>
                <dd
                  className={cn(
                    "tabular text-[12.5px] font-medium",
                    type.total < 0 && "text-expense",
                  )}
                >
                  {formatMoney(type.total)}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      {accounts.isLoading ? (
        <div className="mt-5 space-y-2">
          {[0, 1, 2].map((row) => (
            <div key={row} className="h-14 animate-pulse rounded-md bg-surface-2/60" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="mt-5 flex flex-col items-start gap-3 rounded-lg border border-dashed border-border/70 px-4 py-8">
          <div>
            <p className="text-[13.5px] font-medium">No accounts yet</p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              Add a wallet, bank account or card so every transaction has a source.
            </p>
          </div>
          <Button size="sm" className="gap-1.5" onClick={openNew}>
            <Plus className="size-3.5" />
            Add first account
          </Button>
        </div>
      ) : (
        <ul className="mt-5 divide-y divide-border/60 border-y border-border/60" aria-label="Accounts">
          {sorted.map((account) => (
            <AccountRow
              key={account.id}
              account={account}
              onEdit={() => {
                setEditing(account)
                setDrawerOpen(true)
              }}
              onTransfer={() => openTransfer(account)}
              onDelete={() => setPendingDelete(account)}
            />
          ))}
        </ul>
      )}

      {list.length > 0 && (
        <p className="mt-3 text-[11px] text-muted-foreground">
          {list.length < 2
            ? "Add a second account to move money between them."
            : "Transfers create two entries, one on each account."}
        </p>
      )}

      <p className="mt-6 text-[11px] text-muted-foreground">
        Recording an expense against an account?{" "}
        <button
          type="button"
          className="text-foreground underline-offset-2 hover:underline"
          onClick={() => navigate("/add")}
        >
          Add a transaction
        </button>
      </p>

      <AccountDrawer
        key={editing?.id ?? "new"}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        account={editing}
      />

      <TransferDrawer
        key={transferFromId ?? "any"}
        open={transferOpen}
        onOpenChange={setTransferOpen}
        accounts={list}
        defaultFromId={transferFromId}
      />

      <Dialog open={Boolean(pendingDelete)} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle className="text-[15px]">Delete {pendingDelete?.name}</DialogTitle>
            <DialogDescription className="text-[12.5px]">
              Balance {formatMoney(Number(pendingDelete?.balance ?? 0))}. Deletion is blocked while
              transactions are attached to this account.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={deleteAccount.isPending}>
              {deleteAccount.isPending && <Loader2 className="size-4 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
