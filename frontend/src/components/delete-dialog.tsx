import { useState } from "react"
import { Loader2, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { apiErrorMessage } from "@/lib/api"
import { formatDate, formatMoney } from "@/lib/format"
import { useDeleteTransaction } from "@/lib/queries"
import type { Transaction } from "@/lib/types"

export function DeleteTransactionDialog({
  transaction,
  onDeleted,
}: {
  transaction: Transaction
  onDeleted?: () => void
}) {
  const [open, setOpen] = useState(false)
  const deleteTransaction = useDeleteTransaction()

  const remove = () => {
    deleteTransaction.mutate(transaction.id, {
      onSuccess: () => {
        toast.success("Transaction deleted")
        setOpen(false)
        onDeleted?.()
      },
      onError: (error) => toast.error(apiErrorMessage(error, "Delete failed")),
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="size-7 text-muted-foreground hover:text-destructive"
            aria-label="Delete transaction"
          />
        }
      >
        <Trash2 className="size-3.5" />
      </DialogTrigger>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle className="text-[15px]">Delete transaction</DialogTitle>
          <DialogDescription className="text-[12.5px]">
            {transaction.description || "This transaction"} ·{" "}
            {formatDate(transaction.date)} · {formatMoney(Number(transaction.amount))}. This cannot be
            undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={remove} disabled={deleteTransaction.isPending}>
            {deleteTransaction.isPending && <Loader2 className="size-4 animate-spin" />}
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
