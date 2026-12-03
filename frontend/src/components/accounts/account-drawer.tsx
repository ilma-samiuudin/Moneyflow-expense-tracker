import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { ACCOUNT_TYPES, accountTypeMeta } from "@/lib/account-meta"
import { apiErrorMessage } from "@/lib/api"
import { currencySymbol } from "@/lib/format"
import { useCreateAccount, useUpdateAccount } from "@/lib/queries"
import type { Account, AccountInput } from "@/lib/types"
import { cn } from "@/lib/utils"

const schema = z.object({
  name: z.string().min(2, "Enter an account name"),
  type: z.enum(["cash", "bank", "credit_card", "wallet", "other"]),
  opening_balance: z
    .string()
    .refine((value) => value.trim() === "" || !Number.isNaN(Number(value.replace(/,/g, ""))), "Enter a number"),
  is_active: z.boolean(),
})

type FormValues = z.infer<typeof schema>

export function AccountDrawer({
  open,
  onOpenChange,
  account,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  account: Account | null
}) {
  const createAccount = useCreateAccount()
  const updateAccount = useUpdateAccount()
  const isEditing = Boolean(account)

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: account?.name ?? "",
      type: account?.type ?? "bank",
      opening_balance: account ? String(Number(account.opening_balance)) : "",
      is_active: account?.is_active ?? true,
    },
  })

  const errors = form.formState.errors
  const selectedType = form.watch("type")
  const isActive = form.watch("is_active")
  const pending = createAccount.isPending || updateAccount.isPending

  const submit = form.handleSubmit((values) => {
    const openingBalance = values.opening_balance.trim() === "" ? 0 : Number(values.opening_balance.replace(/,/g, ""))
    if (values.type !== "credit_card" && openingBalance < 0) {
      form.setError("opening_balance", { message: "Only credit card accounts can have a negative balance" })
      return
    }
    const payload: AccountInput = {
      name: values.name.trim(),
      type: values.type,
      opening_balance: openingBalance,
      is_active: values.is_active,
    }

    if (account) {
      updateAccount.mutate(
        { id: account.id, payload },
        {
          onSuccess: () => {
            toast.success("Account updated")
            onOpenChange(false)
          },
          onError: (error) => toast.error(apiErrorMessage(error, "Update failed")),
        },
      )
      return
    }

    createAccount.mutate(payload, {
      onSuccess: () => {
        toast.success("Account added")
        onOpenChange(false)
      },
      onError: (error) => toast.error(apiErrorMessage(error, "Could not add account")),
    })
  })

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto px-6 py-5 sm:max-w-[420px]">
        <SheetHeader className="p-0">
          <SheetTitle className="text-[15px]">
            {isEditing ? "Edit account" : "New account"}
          </SheetTitle>
          <SheetDescription className="text-[12px]">
            Balance = opening balance + income âˆ’ expense + transfers.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={submit} className="mt-5 flex flex-col gap-4">
          <div>
            <Label htmlFor="account-name" className="text-[11px] text-muted-foreground">
              Name
            </Label>
            <Input
              id="account-name"
              className="mt-1.5 h-10"
              placeholder="HDFC savings"
              autoComplete="off"
              {...form.register("name")}
            />
            {errors.name && <p className="mt-1 text-[11px] text-destructive">{errors.name.message}</p>}
          </div>

          <div>
            <Label className="text-[11px] text-muted-foreground">Type</Label>
            <Controller
              control={form.control}
              name="type"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className="mt-1.5 h-10 w-full">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {ACCOUNT_TYPES.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        <type.icon className="size-3.5 text-muted-foreground" />
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <p className="mt-1 text-[10.5px] text-muted-foreground">
              {accountTypeMeta(selectedType).hint}
            </p>
          </div>

          <div>
            <Label htmlFor="opening-balance" className="text-[11px] text-muted-foreground">
              Opening balance
            </Label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-muted-foreground">
                {currencySymbol()}
              </span>
              <Input
                id="opening-balance"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0"
                className="h-10 pl-7 tabular"
                {...form.register("opening_balance")}
              />
            </div>
            {errors.opening_balance && (
              <p className="mt-1 text-[11px] text-destructive">{errors.opening_balance.message}</p>
            )}
          </div>

          <div className="flex items-center justify-between rounded-md border border-border/60 px-3 py-2.5">
            <div>
              <p className="text-[12.5px]">Active</p>
              <p className="text-[10.5px] text-muted-foreground">
                Archived accounts are excluded from balances.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isActive}
              aria-label="Account active"
              onClick={() => form.setValue("is_active", !isActive)}
              className={cn(
                "relative h-5 w-9 shrink-0 rounded-full transition-colors",
                isActive ? "bg-steel" : "bg-border",
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 size-4 rounded-full bg-background transition-[left]",
                  isActive ? "left-4.5" : "left-0.5",
                )}
              />
            </button>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Button type="submit" className="flex-1" disabled={pending}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              {isEditing ? "Save changes" : "Add account"}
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
