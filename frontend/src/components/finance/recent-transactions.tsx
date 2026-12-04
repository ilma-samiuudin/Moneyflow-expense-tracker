import { Link } from "react-router-dom"
import { ArrowRight, Plus, ReceiptText } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { formatDate, formatMoney } from "@/lib/format"
import type { Category, Transaction } from "@/lib/types"
import { useInspectDepth } from "@/hooks/use-inspect-depth"
import { cn } from "@/lib/utils"

export function RecentTransactions({
  transactions,
  categories,
  onSelect,
}: {
  transactions: Transaction[]
  categories: Category[]
  onSelect: (transaction: Transaction) => void
}) {
  const categoryNames = new Map(
    categories.map((category) => [category.id, category.name] as const),
  )
  const panelRef = useInspectDepth<HTMLElement>()

  return (
    <section ref={panelRef} className="dashboard-surface inspect-depth dashboard-enter dashboard-enter-8 flex h-full flex-col overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3">
        <h2 className="flex items-center gap-2 text-[13px] font-semibold">
          <span className="grid size-7 place-items-center rounded-lg border border-steel/20 bg-steel/10 text-steel">
            <ReceiptText className="size-3.5" aria-hidden="true" />
          </span>
          Recent transactions
          <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[9.5px] font-medium text-muted-foreground">
            {transactions.length}
          </span>
        </h2>
        <Link
          to="/transactions"
          className="flex items-center gap-1 text-[11.5px] text-muted-foreground transition-colors hover:text-foreground"
        >
          View all
          <ArrowRight className="size-3" />
        </Link>
      </div>

      {transactions.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-8">
          <p className="text-[13px] text-muted-foreground">No transactions in this period</p>
          <Link
            to="/add"
            className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "gap-1.5")}
          >
            <Plus className="size-3.5" />
            Add transaction
          </Link>
        </div>
      ) : (
        <ul className="flex flex-col">
          {transactions.map((transaction) => {
            const isIncome = transaction.type === "income"
            const isTransfer = transaction.type === "transfer_in" || transaction.type === "transfer_out"
            const categoryName = transaction.category_id
              ? categoryNames.get(transaction.category_id)
              : undefined

            return (
              <li key={transaction.id} className="border-t border-border/50 first:border-t-0">
                <button
                  type="button"
                  onClick={() => onSelect(transaction)}
                  className="motion-row flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-secondary/50"
                >
                  <span
                    className={cn(
                      "size-1.5 shrink-0 rounded-full",
                      isIncome ? "bg-income" : "bg-expense",
                    )}
                    aria-hidden="true"
                  />

                  <span className="w-[86px] shrink-0 tabular text-[11.5px] text-muted-foreground">
                    {formatDate(transaction.date)}
                  </span>

                  <span className="min-w-0 flex-1 truncate text-[12.5px]">
                    {transaction.description || categoryName || "Transaction"}
                  </span>

                  <span className="hidden w-[120px] shrink-0 truncate text-[11.5px] text-muted-foreground sm:block">
                    {isTransfer ? "Transfer" : categoryName ?? "Uncategorised"}
                  </span>

                  <span
                    className={cn(
                      "tabular shrink-0 text-[12.5px] font-medium",
                      isIncome ? "text-income" : "text-foreground",
                    )}
                  >
                    {isIncome ? "+\u00A0" : "−\u00A0"}
                    {formatMoney(Number(transaction.amount))}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
