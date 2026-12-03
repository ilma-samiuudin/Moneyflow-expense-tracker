import { toast } from "sonner"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { TransactionForm } from "@/components/transaction-form"
import { apiErrorMessage } from "@/lib/api"
import { useCreateTransaction, useUpdateTransaction } from "@/lib/queries"
import type { Category, Transaction, TransactionInput } from "@/lib/types"

export function TransactionDrawer({
  open,
  onOpenChange,
  categories,
  transaction,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  categories: Category[]
  transaction: Transaction | null
}) {
  const createTransaction = useCreateTransaction()
  const updateTransaction = useUpdateTransaction()
  const isEditing = Boolean(transaction)

  const handleSubmit = (payload: TransactionInput) => {
    if (transaction) {
      updateTransaction.mutate(
        { id: transaction.id, payload },
        {
          onSuccess: () => {
            toast.success("Transaction updated")
            onOpenChange(false)
          },
          onError: (error) => toast.error(apiErrorMessage(error, "Update failed")),
        },
      )
      return
    }

    createTransaction.mutate(payload, {
      onSuccess: () => {
        toast.success("Transaction added")
        onOpenChange(false)
      },
      onError: (error) => toast.error(apiErrorMessage(error, "Could not save transaction")),
    })
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto px-6 py-5 sm:max-w-[440px]">
        <SheetHeader className="p-0">
          <SheetTitle className="text-[15px]">
            {isEditing ? "Edit transaction" : "Add transaction"}
          </SheetTitle>
          <SheetDescription className="text-[12px]">
            {isEditing
              ? "Totals update as soon as you save."
              : "Fill in the amount, category and date."}
          </SheetDescription>
        </SheetHeader>

        <div className="mt-5">
          <TransactionForm
            key={transaction?.id ?? "new"}
            categories={categories}
            balanceAdjustment={transaction?.type === "expense" && transaction.account_id
              ? { accountId: transaction.account_id, amount: Number(transaction.amount) }
              : undefined}
            submitLabel={isEditing ? "Save changes" : "Save transaction"}
            submitting={createTransaction.isPending || updateTransaction.isPending}
            defaultValues={
              transaction
                ? {
                    type: transaction.type === "income" ? "income" : "expense",
                    amount: String(Number(transaction.amount)),
                    category_id: transaction.category_id ? String(transaction.category_id) : "",
                    account_id: transaction.account_id ? String(transaction.account_id) : "",
                    date: transaction.date.slice(0, 10),
                    description: transaction.description ?? "",
                  }
                : undefined
            }
            onSubmit={handleSubmit}
            onCancel={() => onOpenChange(false)}
          />
        </div>
      </SheetContent>
    </Sheet>
  )
}
