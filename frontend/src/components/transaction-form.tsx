import { useMemo } from "react"
import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { CalendarDays, Loader2, Tag } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select"
import { formatMoney, todayISO } from "@/lib/format"
import { accountTypeMeta } from "@/lib/account-meta"
import { currencySymbol } from "@/lib/format"
import { useAccounts } from "@/lib/queries"
import type { Category, TransactionInput } from "@/lib/types"
import { cn } from "@/lib/utils"

const schema = z.object({
  type: z.enum(["income", "expense"]),
  amount: z
    .string()
    .min(1, "Enter an amount")
    .refine((value) => Number(value.replace(/,/g, "")) > 0, "Amount must be greater than 0"),
  category_id: z.string().min(1, "Choose a category"),
  account_id: z.string().min(1, "Choose an account").refine((value) => value !== "none", "Choose an account"),
  date: z.string().min(1, "Choose a date"),
  description: z.string().max(200, "Up to 200 characters").optional(),
})

export type TransactionFormValues = z.infer<typeof schema>

export function TransactionForm({
  categories,
  defaultValues,
  balanceAdjustment,
  submitting = false,
  requirePayee = false,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  categories: Category[]
  defaultValues?: Partial<TransactionFormValues>
  balanceAdjustment?: { accountId: number; amount: number }
  submitting?: boolean
  requirePayee?: boolean
  submitLabel: string
  onSubmit: (payload: TransactionInput) => void
  onCancel?: () => void
}) {
  const accounts = useAccounts()

  const form = useForm<TransactionFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: defaultValues?.type ?? "expense",
      amount: defaultValues?.amount ?? "",
      category_id: defaultValues?.category_id ?? "",
      account_id: defaultValues?.account_id ?? "none",
      date: defaultValues?.date ?? todayISO(),
      description: defaultValues?.description ?? "",
    },
  })

  const selectedType = form.watch("type")
  const errors = form.formState.errors
  const accountOptions = accounts.data ?? []

  const visibleCategories = useMemo(
    () => categories.filter((category) => category.type === selectedType),
    [categories, selectedType],
  )

  const submit = form.handleSubmit((values) => {
    if (requirePayee && values.type === "expense" && !values.description?.trim()) {
      form.setError("description", { message: "Enter who you paid so it appears on the receipt" })
      return
    }
    const selectedAccount = accountOptions.find((account) => String(account.id) === values.account_id)
    const amount = Number(values.amount.replace(/,/g, ""))
    const available = selectedAccount
      ? Number(selectedAccount.balance) + (balanceAdjustment?.accountId === selectedAccount.id ? balanceAdjustment.amount : 0)
      : 0
    if (values.type === "expense" && selectedAccount && selectedAccount.type !== "credit_card" && amount > available) {
      form.setError("account_id", {
        message: `Not enough balance in ${selectedAccount.name}. Available: ${formatMoney(available)}. Add funds or choose another account.`,
      })
      return
    }
    onSubmit({
      amount,
      type: values.type,
      category_id: Number(values.category_id),
      account_id: Number(values.account_id),
      date: `${values.date}T10:00:00`,
      description: values.description?.trim() || undefined,
    })
  })

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div>
        <Label className="text-[11px] text-muted-foreground">Type</Label>
        <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-md border border-border/70 bg-surface-2/40 p-1">
          {(["expense", "income"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => {
                form.setValue("type", option)
                form.setValue("category_id", "")
              }}
              className={cn(
                "rounded-sm py-2.5 text-[12.5px] font-medium capitalize transition-colors sm:py-2",
                selectedType === option
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <div>
        <Label htmlFor="amount" className="text-[11px] text-muted-foreground">
          Amount
        </Label>
        <div className="relative mt-1.5">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[15px] text-muted-foreground">
            {currencySymbol()}
          </span>
          <Input
            id="amount"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0"
            className="h-12 pl-8 text-[22px] font-semibold tracking-tight tabular"
            {...form.register("amount")}
          />
        </div>
        {errors.amount && (
          <p className="mt-1 text-[11px] text-destructive">{errors.amount.message}</p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label className="text-[11px] text-muted-foreground">Category</Label>
          <Controller
            control={form.control}
            name="category_id"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger className="mt-1.5 h-10 w-full">
                  {(() => {
                    const selected = visibleCategories.find(
                      (category) => String(category.id) === field.value,
                    )
                    return selected ? (
                      <>
                        <Tag className="size-3.5 text-muted-foreground" />
                        {selected.name}
                      </>
                    ) : (
                      <span className="text-muted-foreground">Select category</span>
                    )
                  })()}
                </SelectTrigger>
                <SelectContent>
                  {visibleCategories.length === 0 ? (
                    <div className="px-2 py-1.5 text-[12px] text-muted-foreground">
                      No {selectedType} category yet
                    </div>
                  ) : (
                    visibleCategories.map((category) => (
                      <SelectItem key={category.id} value={String(category.id)}>
                        <Tag className="size-3.5 text-muted-foreground" />
                        {category.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            )}
          />
          {errors.category_id && (
            <p className="mt-1 text-[11px] text-destructive">{errors.category_id.message}</p>
          )}
        </div>

        <div>
          <Label htmlFor="date" className="text-[11px] text-muted-foreground">
            Date
          </Label>
          <div className="relative mt-1.5">
            <CalendarDays className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input id="date" type="date" className="h-10 pl-8" {...form.register("date")} />
          </div>
          {errors.date && <p className="mt-1 text-[11px] text-destructive">{errors.date.message}</p>}
        </div>
      </div>

      <div>
        <Label className="text-[11px] text-muted-foreground">
          {selectedType === "income" ? "Received in" : "Paid from"}
        </Label>
        <Controller
          control={form.control}
          name="account_id"
          render={({ field }) => {
            const selected = accountOptions.find(
              (account) => String(account.id) === field.value,
            )
            const SelectedIcon = selected ? accountTypeMeta(selected.type).icon : null

            return (
              <Select
                value={field.value || "none"}
                onValueChange={(value) => {
                  field.onChange(value)
                  form.clearErrors("account_id")
                }}
              >
                <SelectTrigger className="mt-1.5 h-10 w-full" disabled={accountOptions.length === 0}>
                  {selected && SelectedIcon ? (
                    <>
                      <SelectedIcon className="size-3.5 text-muted-foreground" />
                      {selected.name}
                    </>
                  ) : (
                    <span className="text-muted-foreground">
                      {accountOptions.length === 0 ? "No accounts available" : "Select account"}
                    </span>
                  )}
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none" disabled>Select account</SelectItem>
                  {accountOptions.map((account) => {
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
            )
          }}
        />
        <p className="mt-1 text-[10.5px] text-muted-foreground">
          Select an account; its balance updates automatically from transactions.
        </p>
        {errors.account_id && (
          <p role="alert" className="mt-1.5 text-[11px] text-destructive">
            {errors.account_id.message}
          </p>
        )}
      </div>

      <div>
        <Label htmlFor="description" className="text-[11px] text-muted-foreground">
          {selectedType === "expense" ? "Paid to / Merchant" : "Received from"}
        </Label>
        <Input
          id="description"
          placeholder={selectedType === "expense" ? "Who did you pay?" : "Who paid you?"}
          className="mt-1.5 h-10"
          {...form.register("description")}
        />
        {requirePayee && selectedType === "expense" && (
          <p className="mt-1 text-[10.5px] text-muted-foreground">Required for your payment receipt.</p>
        )}
        {errors.description && (
          <p className="mt-1 text-[11px] text-destructive">{errors.description.message}</p>
        )}
      </div>

      <div className="flex items-center gap-2 pt-1">
        <Button type="submit" className="flex-1" disabled={submitting}>
          {submitting && <Loader2 className="size-4 animate-spin" />}
          {submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  )
}
