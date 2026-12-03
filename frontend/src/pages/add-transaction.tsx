import { useState } from "react"
import { Link } from "react-router-dom"
import { useQueryClient } from "@tanstack/react-query"
import { ArrowRight, Check, Loader2, Plus, Printer } from "lucide-react"
import { toast } from "sonner"
import { TransactionForm } from "@/components/transaction-form"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { apiErrorMessage, categoriesApi } from "@/lib/api"
import { formatDate, formatMoney } from "@/lib/format"
import { useAccounts, useCategories, useCreateTransaction } from "@/lib/queries"
import type { Transaction, TransactionInput } from "@/lib/types"
import { cn } from "@/lib/utils"

  export function AddTransactionPage() {
  const queryClient = useQueryClient()
  const categories = useCategories()
  const accounts = useAccounts()
  const createTransaction = useCreateTransaction()

  const [saved, setSaved] = useState<Transaction | null>(null)
  const [addingCategory, setAddingCategory] = useState(false)
  const [categoryName, setCategoryName] = useState("")
  const [categoryType, setCategoryType] = useState<"income" | "expense">("expense")
  const [savingCategory, setSavingCategory] = useState(false)

  const submit = (payload: TransactionInput) => {
    createTransaction.mutate(payload, {
      onSuccess: (transaction) => {
        setSaved(transaction)
        toast.success("Transaction saved")
      },
      onError: (error) => toast.error(apiErrorMessage(error, "Could not save transaction")),
    })
  }

  const saveCategory = async () => {
    if (!categoryName.trim()) return
    setSavingCategory(true)
    try {
      await categoriesApi.create(categoryName.trim(), categoryType)
      await queryClient.invalidateQueries({ queryKey: ["categories"] })
      toast.success("Category added")
      setCategoryName("")
      setAddingCategory(false)
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not add category"))
    } finally {
      setSavingCategory(false)
    }
  }

  const savedCategory = categories.data?.find(
    (category) => category.id === saved?.category_id,
  )?.name
  const savedAccount = accounts.data?.find((account) => account.id === saved?.account_id)?.name

  return (
    <div className="mx-auto w-full max-w-[560px]">
      {saved ? (
        <div className="payment-receipt glass-card p-5">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-full bg-income/15 text-income">
              <Check className="size-4" strokeWidth={2.4} />
            </span>
            <div>
              <p className="text-[14px] font-semibold tracking-tight">
                {saved.type === "expense" ? "Payment receipt" : "Income receipt"}
              </p>
              <p className="text-[11.5px] text-muted-foreground">
                Ref #{saved.id} · {formatDate(saved.date)}
              </p>
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-border/70 bg-secondary/50 px-4 py-4">
            <p className="text-[11px] text-muted-foreground">
              {saved.type === "expense" ? "Amount paid" : "Amount received"}
            </p>
            <p className="tabular mt-1 text-[28px] font-semibold tracking-tight">
              {formatMoney(Number(saved.amount))}
            </p>
          </div>

          <dl className="mt-5 grid gap-x-4 gap-y-3 sm:grid-cols-2">
            <div>
              <dt className="text-[11px] text-muted-foreground">
                {saved.type === "expense" ? "Paid to" : "Received from"}
              </dt>
              <dd className="text-[13px] font-medium">{saved.description || "Not provided"}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground">
                {saved.type === "expense" ? "Paid from" : "Received in"}
              </dt>
              <dd className="text-[13px] font-medium">{savedAccount ?? "No account selected"}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground">Category</dt>
              <dd className="text-[13px]">{savedCategory ?? "Uncategorised"}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground">Status</dt>
              <dd className="text-[13px] font-medium text-income">Completed</dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-wrap items-center gap-2 print:hidden">
            <Button size="sm" className="gap-1.5" onClick={() => setSaved(null)}>
              <Plus className="size-3.5" />
              Add another
            </Button>
            <Button size="sm" variant="secondary" className="gap-1.5" onClick={() => window.print()}>
              <Printer className="size-3.5" />
              Print receipt
            </Button>
            <Link
              to="/transactions"
              className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "gap-1.5")}
            >
              View transactions
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="glass-card p-5">
          <TransactionForm
            categories={categories.data ?? []}
            requirePayee
            submitLabel="Save transaction"
            submitting={createTransaction.isPending}
            onSubmit={submit}
          />

          <div className="mt-5 border-t border-border/60 pt-4">
            {addingCategory ? (
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={categoryName}
                  onChange={(event) => setCategoryName(event.target.value)}
                  placeholder="Category name"
                  className="h-9 min-w-0 flex-1"
                />
                <div className="flex rounded-md border border-border/70 p-0.5">
                  {(["expense", "income"] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setCategoryType(option)}
                      className={
                        categoryType === option
                          ? "rounded-sm bg-secondary px-2.5 py-1 text-[11.5px] capitalize"
                          : "rounded-sm px-2.5 py-1 text-[11.5px] capitalize text-muted-foreground"
                      }
                    >
                      {option}
                    </button>
                  ))}
                </div>
                <Button size="sm" onClick={saveCategory} disabled={savingCategory}>
                  {savingCategory && <Loader2 className="size-3.5 animate-spin" />}
                  Save
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setAddingCategory(false)}>
                  Cancel
                </Button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAddingCategory(true)}
                className="flex items-center gap-1.5 py-1 text-[12px] text-muted-foreground transition-colors hover:text-foreground"
              >
                <Plus className="size-3.5" />
                Add a category
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
