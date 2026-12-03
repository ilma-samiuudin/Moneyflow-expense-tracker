import { Controller, useForm } from "react-hook-form"
import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { CalendarDays, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { accountTypeMeta } from "@/lib/account-meta"
import { apiErrorMessage } from "@/lib/api"
import { formatMoney, todayISO } from "@/lib/format"
import { useTransfer } from "@/lib/queries"
import type { Account } from "@/lib/types"
import { currencySymbol } from "@/lib/format"

const schema = z
  .object({
    from_account_id: z.string().min(1, "Choose a source account"),
    to_account_id: z.string().min(1, "Choose a destination account"),
    amount: z
      .string()
      .min(1, "Enter an amount")
      .refine((value) => Number(value.replace(/,/g, "")) > 0, "Amount must be greater than 0"),
    date: z.string().min(1, "Choose a date"),
    description: z.string().max(200, "Up to 200 characters").optional(),
  })
  .refine((values) => values.from_account_id !== values.to_account_id, {
    message: "Source and destination must be different",
    path: ["to_account_id"],
  })

type FormValues = z.infer<typeof schema>

export function TransferDrawer({
  open,
  onOpenChange,
  accounts,
  defaultFromId,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  accounts: Account[]
  defaultFromId: number | null
}) {
  const transfer = useTransfer()
  const [receipt, setReceipt] = useState<{ from: string; to: string; amount: number; date: string; note: string } | null>(null)

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      from_account_id: defaultFromId ? String(defaultFromId) : "",
      to_account_id: "",
      amount: "",
      date: todayISO(),
      description: "",
    },
  })

  const errors = form.formState.errors
  const fromId = form.watch("from_account_id")
  const toId = form.watch("to_account_id")
  const from = accounts.find((account) => String(account.id) === fromId)
  const to = accounts.find((account) => String(account.id) === toId)
  const FromIcon = from ? accountTypeMeta(from.type).icon : null
  const ToIcon = to ? accountTypeMeta(to.type).icon : null

  const submit = form.handleSubmit((values) => {
    if (from && from.type !== "credit_card") {
      const amount = Number(values.amount.replace(/,/g, ""))
      if (amount > Number(from.balance)) {
        form.setError("amount", {
          message: `Not enough balance in ${from.name}. Available: ${formatMoney(Number(from.balance))}. Add funds or choose another account.`,
        })
        return
      }
    }
    transfer.mutate(
      {
        fromId: Number(values.from_account_id),
        toId: Number(values.to_account_id),
        amount: Number(values.amount.replace(/,/g, "")),
        date: `${values.date}T10:00:00`,
        description: values.description?.trim() || undefined,
      },
      {
        onSuccess: () => {
          setReceipt({ from: from?.name ?? "Account", to: to?.name ?? "Account", amount: Number(values.amount.replace(/,/g, "")), date: values.date, note: values.description?.trim() ?? "" })
          toast.success("Transfer successful")
          onOpenChange(false)
        },
        onError: (error) => toast.error(apiErrorMessage(error, "Transfer failed")),
      },
    )
  })

  return (
    <>
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto px-6 py-5 sm:max-w-[420px]">
        <SheetHeader className="p-0">
          <SheetTitle className="text-[15px]">Transfer between accounts</SheetTitle>
          <SheetDescription className="text-[12px]">
            Creates two entries: one out of the source, one into the destination.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={submit} className="mt-5 flex flex-col gap-4">
          <div>
            <Label className="text-[11px] text-muted-foreground">From</Label>
            <Controller
              control={form.control}
              name="from_account_id"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(value) => {
                    field.onChange(value)
                    if (value === toId) form.setValue("to_account_id", "")
                  }}
                >
                  <SelectTrigger className="mt-1.5 h-10 w-full">
                    {from && FromIcon ? (
                      <>
                        <FromIcon className="size-3.5 text-muted-foreground" />
                        {from.name}
                      </>
                    ) : (
                      <span className="text-muted-foreground">Select source</span>
                    )}
                  </SelectTrigger>
                  <SelectContent>
                    {accounts.map((account) => {
                      const Icon = accountTypeMeta(account.type).icon
                      return (
                        <SelectItem key={account.id} value={String(account.id)}>
                          <Icon className="size-3.5 text-muted-foreground" />
                          {account.name}
                          <span className="tabular ml-auto text-muted-foreground">
                            {formatMoney(Number(account.balance))}
                          </span>
                        </SelectItem>
                      )
                    })}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.from_account_id && (
              <p className="mt-1 text-[11px] text-destructive">{errors.from_account_id.message}</p>
            )}
          </div>

          <div>
            <Label className="text-[11px] text-muted-foreground">To</Label>
            <Controller
              control={form.control}
              name="to_account_id"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className="mt-1.5 h-10 w-full">
                    {to && ToIcon ? (
                      <>
                        <ToIcon className="size-3.5 text-muted-foreground" />
                        {to.name}
                      </>
                    ) : (
                      <span className="text-muted-foreground">Select destination</span>
                    )}
                  </SelectTrigger>
                  <SelectContent>
                    {accounts
                      .filter((account) => String(account.id) !== fromId)
                      .map((account) => {
                        const Icon = accountTypeMeta(account.type).icon
                        return (
                          <SelectItem key={account.id} value={String(account.id)}>
                            <Icon className="size-3.5 text-muted-foreground" />
                            {account.name}
                          </SelectItem>
                        )
                      })}
                  </SelectContent>
                </Select>
              )}
            />
            {to && (
              <p className="tabular mt-1 text-[10.5px] text-muted-foreground">
                {accountTypeMeta(to.type).label} Â· current balance {formatMoney(Number(to.balance))}
              </p>
            )}
            {errors.to_account_id && (
              <p className="mt-1 text-[11px] text-destructive">{errors.to_account_id.message}</p>
            )}
          </div>

          <div>
            <Label htmlFor="transfer-amount" className="text-[11px] text-muted-foreground">
              Amount
            </Label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[15px] text-muted-foreground">
                {currencySymbol()}
              </span>
              <Input
                id="transfer-amount"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0"
                className="h-12 pl-8 text-[20px] font-semibold tracking-tight tabular"
                {...form.register("amount")}
              />
            </div>
            {errors.amount && (
              <p className="mt-1 text-[11px] text-destructive">{errors.amount.message}</p>
            )}
            {from && to ? (
              <p className="tabular mt-1.5 text-[10.5px] text-muted-foreground">
                {from.name} {formatMoney(Number(from.balance))} â†’ {to.name}{" "}
                {formatMoney(Number(to.balance))}
              </p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="transfer-date" className="text-[11px] text-muted-foreground">
                Date
              </Label>
              <div className="relative mt-1.5">
                <CalendarDays className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input id="transfer-date" type="date" className="h-10 pl-8" {...form.register("date")} />
              </div>
              {errors.date && <p className="mt-1 text-[11px] text-destructive">{errors.date.message}</p>}
            </div>
            <div>
              <Label htmlFor="transfer-note" className="text-[11px] text-muted-foreground">
                Note
              </Label>
              <Input
                id="transfer-note"
                placeholder="Optional"
                className="mt-1.5 h-10"
                {...form.register("description")}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Button type="submit" className="flex-1" disabled={transfer.isPending}>
              {transfer.isPending && <Loader2 className="size-4 animate-spin" />}
              Move money
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              disabled={transfer.isPending}
            >
              Cancel
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
      <Dialog open={Boolean(receipt)} onOpenChange={(open) => { if (!open) setReceipt(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Transfer Successful</DialogTitle>
            <DialogDescription>Your account balances have been updated.</DialogDescription>
          </DialogHeader>
          {receipt && (
            <dl className="grid grid-cols-2 gap-3 text-[13px]">
              <dt className="text-muted-foreground">Amount</dt><dd className="tabular font-semibold">{formatMoney(receipt.amount)}</dd>
              <dt className="text-muted-foreground">From</dt><dd>{receipt.from}</dd>
              <dt className="text-muted-foreground">To</dt><dd>{receipt.to}</dd>
              <dt className="text-muted-foreground">Date</dt><dd>{receipt.date}</dd>
              {receipt.note && <><dt className="text-muted-foreground">Note</dt><dd>{receipt.note}</dd></>}
            </dl>
          )}
          <DialogFooter><Button onClick={() => setReceipt(null)}>Done</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
