import { useMemo } from "react"
import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Loader2, Tag } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import { apiErrorMessage } from "@/lib/api"
import { currencySymbol, formatMoney, todayISO } from "@/lib/format"
import { useAccounts, useCategories, useCreateRecurring, useUpdateRecurring } from "@/lib/queries"
import type { RecurringFrequency, RecurringKind, RecurringRule } from "@/lib/types"
import { cn } from "@/lib/utils"

const FREQUENCIES: { value: RecurringFrequency; label: string }[] = [
  { value: "monthly", label: "Monthly" },
  { value: "weekly", label: "Weekly" },
  { value: "daily", label: "Daily" },
  { value: "yearly", label: "Yearly" },
]

const KINDS: { value: RecurringKind; label: string }[] = [
  { value: "income", label: "Income" },
  { value: "expense", label: "Expense" },
  { value: "bill", label: "Bill" },
  { value: "subscription", label: "Subscription" },
]

const schema = z.object({
  kind: z.enum(["income", "expense", "bill", "subscription"]),
  description: z.string().min(2, "Enter a rule name").max(120, "Up to 120 characters"),
  amount: z
    .string()
    .min(1, "Enter an amount")
    .refine((value) => Number(value.replace(/,/g, "")) > 0, "Amount must be greater than 0"),
  category_id: z.string().min(1, "Choose a category"),
  account_id: z.string().min(1, "Choose an account"),
  frequency: z.enum(["daily", "weekly", "monthly", "yearly"]),
  start_date: z.string().min(1, "Choose a date"),
})

type FormValues = z.infer<typeof schema>

export function RecurringDrawer({
  open,
  onOpenChange,
  rule,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  rule: RecurringRule | null
}) {
  const accounts = useAccounts()
  const categories = useCategories()
  const createRecurring = useCreateRecurring()
  const updateRecurring = useUpdateRecurring()
  const isEditing = Boolean(rule)
  const pending = createRecurring.isPending || updateRecurring.isPending

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      kind: rule?.kind ?? (rule?.type === "income" ? "income" : "expense"),
      description: rule?.description ?? "",
      amount: rule ? String(Number(rule.amount)) : "",
      category_id: rule ? String(rule.category_id) : "",
      account_id: rule?.account_id ? String(rule.account_id) : "",
      frequency: rule?.frequency ?? "monthly",
      start_date: rule?.next_run_date ? rule.next_run_date.slice(0, 10) : todayISO(),
    },
  })

  const errors = form.formState.errors
  const selectedKind = form.watch("kind")
  const selectedType = selectedKind === "income" ? "income" : "expense"
  const selectedCategory = form.watch("category_id")
  const selectedAccountId = form.watch("account_id")
  const selectedFrequency = form.watch("frequency")

  const availableAccounts = useMemo(
    () => (accounts.data ?? []).filter((account) => account.is_active),
    [accounts.data],
  )
  const visibleCategories = useMemo(
    () => (categories.data ?? []).filter((category) => category.type === selectedType),
    [categories.data, selectedType],
  )

  const categoryLabel = visibleCategories.find(
    (category) => String(category.id) === selectedCategory,
  )?.name
  const selectedAccount = availableAccounts.find(
    (account) => String(account.id) === selectedAccountId,
  )

  const submit = form.handleSubmit((values) => {
    const payload = {
      type: values.kind === "income" ? "income" as const : "expense" as const,
      kind: values.kind,
      description: values.description.trim(),
      amount: Number(values.amount.replace(/,/g, "")),
      category_id: Number(values.category_id),
      account_id: Number(values.account_id),
      frequency: values.frequency,
      start_date: `${values.start_date}T10:00:00`,
    }

    if (rule) {
      updateRecurring.mutate(
        {
          id: rule.id,
          payload: { ...payload, next_run_date: payload.start_date },
        },
        {
          onSuccess: () => {
            toast.success("Rule updated")
            onOpenChange(false)
          },
          onError: (error) => toast.error(apiErrorMessage(error, "Update failed")),
        },
      )
      return
    }

    createRecurring.mutate(payload, {
      onSuccess: () => {
        toast.success("Recurring rule added")
        onOpenChange(false)
      },
      onError: (error) => toast.error(apiErrorMessage(error, "Could not save rule")),
    })
  })

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto p-5 sm:max-w-[420px]">
        <SheetHeader className="p-0">
          <SheetTitle className="text-[15px]">
            {isEditing ? "Edit recurring rule" : "New recurring rule"}
          </SheetTitle>
          <SheetDescription className="text-[12px]">
            Bills and subscriptions get a reminder 3 days before they are due. Mark them paid here
            to log the payment and stop an automatic duplicate. Income and expense rules log
            automatically when due. If an expense has insufficient funds, that occurrence is
            skipped and a notification lets you retry or mark it paid later.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={submit} className="mt-5 flex flex-col gap-4">
          <div>
            <Label className="text-[11px] text-muted-foreground">Type</Label>
            <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-md border border-border/70 bg-surface-2/40 p-1">
            {KINDS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  form.setValue("kind", option.value)
                  form.setValue("category_id", "")
                }}
                className={cn(
                  "rounded-sm py-1.5 text-[12px] font-medium capitalize transition-colors",
                  selectedKind === option.value
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {option.label}
              </button>
            ))}
            </div>
          </div>

          <div>
            <Label htmlFor="rule-name" className="text-[11px] text-muted-foreground">
              Rule name
            </Label>
            <Input
              id="rule-name"
              className="mt-1.5 h-10"
              placeholder="Rent, WiFi bill, SIP"
              autoComplete="off"
              {...form.register("description")}
            />
            {errors.description && (
              <p className="mt-1 text-[11px] text-destructive">{errors.description.message}</p>
            )}
          </div>

          <div>
            <Label htmlFor="rule-amount" className="text-[11px] text-muted-foreground">
              Amount
            </Label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[15px] text-muted-foreground">
                  {currencySymbol()}
              </span>
              <Input
                id="rule-amount"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0"
                className="h-11 pl-8 text-[19px] font-semibold tracking-tight tabular"
                {...form.register("amount")}
              />
            </div>
            {errors.amount && (
              <p className="mt-1 text-[11px] text-destructive">{errors.amount.message}</p>
            )}
          </div>

          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            <div className="min-w-0">
              <Label className="text-[11px] text-muted-foreground">Category</Label>
              <Controller
                control={form.control}
                name="category_id"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className="mt-1.5 h-10 w-full">
                      {categoryLabel ? (
                        <>
                          <Tag className="size-3.5 text-muted-foreground" />
                          {categoryLabel}
                        </>
                      ) : (
                        <span className="text-muted-foreground">Select category</span>
                      )}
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

            <div className="min-w-0">
              <Label className="text-[11px] text-muted-foreground">
                {selectedKind === "income" ? "Received in" : "Paid from"}
              </Label>
              <Controller
                control={form.control}
                name="account_id"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className="mt-1.5 h-10 w-full min-w-0">
                      {selectedAccount ? (
                        <span className="min-w-0 flex-1 truncate text-left">
                          {selectedAccount.name}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">
                          {accounts.isLoading
                            ? "Loading accounts..."
                            : accounts.isError
                              ? "Could not load accounts"
                              : "Select an account"}
                        </span>
                      )}
                    </SelectTrigger>
                    <SelectContent>
                      {availableAccounts.length === 0 ? (
                        <SelectItem value="none" disabled>
                          No active accounts
                        </SelectItem>
                      ) : (
                        availableAccounts.map((account) => (
                          <SelectItem key={account.id} value={String(account.id)}>
                            <span className="flex w-full min-w-0 items-center justify-between gap-2">
                              <span className="min-w-0 flex-1 truncate">{account.name}</span>
                              <span className="tabular shrink-0 text-[11px] text-muted-foreground">
                                {formatMoney(account.balance)}
                              </span>
                            </span>
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.account_id && (
                <p className="mt-1 text-[11px] text-destructive">{errors.account_id.message}</p>
              )}
              {accounts.isError ? (
                <div className="mt-1 flex items-center justify-between gap-2">
                  <p className="text-[10px] text-destructive">Could not load accounts.</p>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-[10px]"
                    type="button"
                    onClick={() => void accounts.refetch()}
                  >
                    Retry
                  </Button>
                </div>
              ) : availableAccounts.length === 0 && !accounts.isLoading ? (
                <p className="mt-1 text-[10px] text-muted-foreground">
                  Add an active account before creating this rule.
                </p>
              ) : null}
            </div>

            <div>
              <Label className="text-[11px] text-muted-foreground">Repeats</Label>
              <Controller
                control={form.control}
                name="frequency"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className="mt-1.5 h-10 w-full">
                      {FREQUENCIES.find((item) => item.value === selectedFrequency)?.label}
                    </SelectTrigger>
                    <SelectContent>
                      {FREQUENCIES.map((frequency) => (
                        <SelectItem key={frequency.value} value={frequency.value}>
                          {frequency.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="rule-date" className="text-[11px] text-muted-foreground">
              {isEditing ? "Next run" : "First run"}
            </Label>
            <Input
              id="rule-date"
              type="date"
              className="mt-1.5 h-10"
              {...form.register("start_date")}
            />
            {errors.start_date && (
              <p className="mt-1 text-[11px] text-destructive">{errors.start_date.message}</p>
            )}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Button
              type="submit"
              className="flex-1"
              disabled={pending || accounts.isLoading || accounts.isError || availableAccounts.length === 0}
            >
              {pending && <Loader2 className="size-4 animate-spin" />}
              {isEditing ? "Save changes" : "Add rule"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              disabled={pending}
            >
              Cancel
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
