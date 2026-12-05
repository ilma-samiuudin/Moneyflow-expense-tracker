import { useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { ChevronDown, ChevronLeft, ChevronRight, Download, Loader2, LockKeyhole, Pencil, Search, X } from "lucide-react"
import { toast } from "sonner"
import { DeleteTransactionDialog } from "@/components/delete-dialog"
import { TransactionDrawer } from "@/components/transaction-drawer"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { apiErrorMessage, downloadBlob, reportsApi } from "@/lib/api"
import { formatDate, formatMoney, formatMonth, monthRange } from "@/lib/format"
import { useCategories, useTransactions } from "@/lib/queries"
import type { Transaction } from "@/lib/types"
import { usePrefsStore } from "@/store/prefs"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 12

export function TransactionsPage() {
  const month = usePrefsStore((state) => state.month)
  const [searchParams, setSearchParams] = useSearchParams()
  const categories = useCategories()

  const [rawQuery, setRawQuery] = useState("")
  const [query, setQuery] = useState("")
  const [type, setType] = useState<"all" | "income" | "expense">("all")
  const [pageState, setPageState] = useState({ key: "", page: 0 })
  const [exporting, setExporting] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [selected, setSelected] = useState<Transaction | null>(null)

  const categoryName = searchParams.get("category") ?? ""
  const categoryId = categories.data?.find((item) => item.name === categoryName)?.id
  const filterKey = JSON.stringify([month, query, type, categoryId])
  const page = pageState.key === filterKey ? pageState.page : 0
  const setPage = (next: number | ((current: number) => number)) => {
    setPageState((current) => {
      const currentPage = current.key === filterKey ? current.page : 0
      const nextPage = typeof next === "function" ? next(currentPage) : next
      return { key: filterKey, page: Math.max(nextPage, 0) }
    })
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(rawQuery.trim())
      setPageState({ key: "", page: 0 })
    }, 300)
    return () => clearTimeout(timer)
  }, [rawQuery])

  const filters = {
    month,
    q: query || undefined,
    type: type === "all" ? undefined : type,
    category_id: categoryId,
    limit: PAGE_SIZE + 1,
    offset: page * PAGE_SIZE,
  }

  const transactions = useTransactions(filters)
  const rows = transactions.data?.slice(0, PAGE_SIZE) ?? []
  const hasNext = (transactions.data?.length ?? 0) > PAGE_SIZE

  const clearCategory = () => {
    const next = new URLSearchParams(searchParams)
    next.delete("category")
    setSearchParams(next)
    setPage(0)
  }

  const exportReport = async (format: "csv" | "pdf") => {
    setExporting(true)
    try {
      const blob = await reportsApi.export(format, {
        ...monthRange(month),
        type: type === "all" ? undefined : type,
        category_id: categoryId,
        q: query || undefined,
      })
      downloadBlob(blob, `transactions-${month}.${format}`)
      toast.success(`${format.toUpperCase()} downloaded`)
    } catch (error) {
      toast.error(apiErrorMessage(error, "Export failed"))
    } finally {
      setExporting(false)
    }
  }

  const openEdit = (transaction: Transaction) => {
    setSelected(transaction)
    setDrawerOpen(true)
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-full sm:basis-auto">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={rawQuery}
            onChange={(event) => setRawQuery(event.target.value)}
            placeholder="Search description"
            className="h-9 pl-8"
            aria-label="Search transactions"
          />
        </div>

        <Select value={type} onValueChange={(value) => {
          setType(value as typeof type)
          setPage(0)
        }}>
          <SelectTrigger className="h-9 w-[124px] max-w-full shrink-0" aria-label="Filter by type">
            <span className="capitalize">
              {type === "all" ? "All types" : type}
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            <SelectItem value="income">Income</SelectItem>
            <SelectItem value="expense">Expense</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={categoryId ? String(categoryId) : "all"}
          onValueChange={(value) => {
            const next = new URLSearchParams(searchParams)
            if (value === "all") next.delete("category")
            else {
              const name = categories.data?.find((item) => String(item.id) === value)?.name
              if (name) next.set("category", name)
            }
            setSearchParams(next)
            setPage(0)
          }}
        >
          <SelectTrigger className="h-9 w-[168px] max-w-full shrink-0" aria-label="Filter by category">
            <span className="truncate">{categoryName || "All categories"}</span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {(categories.data ?? []).map((category) => (
              <SelectItem key={category.id} value={String(category.id)}>
                {category.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {(query || type !== "all" || categoryId) && (
          <Button
            variant="ghost"
            size="sm"
            className="h-9 gap-1 text-muted-foreground"
            onClick={() => {
              setRawQuery("")
              setType("all")
              setPage(0)
              clearCategory()
            }}
          >
            <X className="size-3.5" />
            Clear
          </Button>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="secondary"
                size="sm"
                className="ml-auto h-9 gap-1.5"
                disabled={exporting}
              />
            }
          >
            {exporting ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Download className="size-3.5" />
            )}
            {query || type !== "all" || categoryId ? "Export Filtered" : "Export"}
            <ChevronDown className="size-3.5 opacity-60" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuItem onClick={() => exportReport("csv")}>CSV file</DropdownMenuItem>
            <DropdownMenuItem onClick={() => exportReport("pdf")}>PDF file</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <section className="glass-card overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2.5">
          <p className="text-[12px] text-muted-foreground">
            {formatMonth(month)}
            <span className="mx-1.5 text-border">|</span>
            {rows.length} shown{hasNext ? "+" : ""}
            {categoryName ? ` · ${categoryName}` : ""}
          </p>
          <p className="text-[12px] text-muted-foreground">
            Page <span className="tabular">{page + 1}</span>
          </p>
        </div>

        {transactions.isLoading ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-9 w-full rounded-md" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-12">
            <p className="text-[13px] text-muted-foreground">No transactions match these filters</p>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setRawQuery("")
                setType("all")
                setPage(0)
                clearCategory()
              }}
            >
              Clear filters
            </Button>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-border/50 md:hidden">
              {rows.map((transaction) => {
                const isIncome = transaction.type === "income"
                const isTransfer = transaction.type === "transfer_in" || transaction.type === "transfer_out"
                const isGoalContribution = transaction.goal_id !== null
                const name = categories.data?.find(
                  (category) => category.id === transaction.category_id,
                )?.name

                return (
                  <li key={transaction.id} className="flex items-center gap-1 pr-2">
                    <button
                      type="button"
                      onClick={() => openEdit(transaction)}
                      disabled={isGoalContribution}
                      className="flex min-w-0 flex-1 items-center gap-2.5 px-4 py-3 text-left transition-colors active:bg-secondary/60"
                    >
                      <span
                        className={cn("size-1.5 shrink-0 rounded-full", isIncome ? "bg-income" : "bg-expense")}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-[13px]">
                            {transaction.description || "No note"}
                          </span>
                          <span
                            className={cn(
                              "tabular shrink-0 text-[13px] font-medium",
                              isIncome ? "text-income" : "text-foreground",
                            )}
                          >
                            {isIncome ? "+\u00A0" : "−\u00A0"}
                            {formatMoney(Number(transaction.amount))}
                          </span>
                        </span>
                        <span className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                          <span className="tabular shrink-0">{formatDate(transaction.date)}</span>
                          <span className="truncate">{isTransfer || isGoalContribution ? "Transfer" : name ?? "Uncategorised"}</span>
                          <span className="ml-auto shrink-0 capitalize">{transaction.type}</span>
                        </span>
                      </span>
                    </button>
                    {isGoalContribution ? (
                      <LockKeyhole className="mx-3 size-3.5 shrink-0 text-muted-foreground" aria-label="Managed by goal contribution history" />
                    ) : (
                      <>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-9 shrink-0 text-muted-foreground"
                          onClick={() => openEdit(transaction)}
                          aria-label="Edit transaction"
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <DeleteTransactionDialog transaction={transaction} />
                      </>
                    )}
                  </li>
                )
              })}
            </ul>

            <div className="hidden md:block">
              <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-[110px] text-[11px]">Date</TableHead>
                <TableHead className="text-[11px]">Description</TableHead>
                <TableHead className="w-[150px] text-[11px]">Category</TableHead>
                <TableHead className="w-[100px] text-[11px]">Type</TableHead>
                <TableHead className="w-[130px] text-right text-[11px]">Amount</TableHead>
                <TableHead className="w-[92px] text-right text-[11px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((transaction) => {
                const isIncome = transaction.type === "income"
                const isTransfer = transaction.type === "transfer_in" || transaction.type === "transfer_out"
                const isGoalContribution = transaction.goal_id !== null
                const name = categories.data?.find(
                  (category) => category.id === transaction.category_id,
                )?.name

                return (
                  <TableRow
                    key={transaction.id}
                    className={cn("motion-row", !isGoalContribution && "cursor-pointer")}
                    onClick={isGoalContribution ? undefined : () => openEdit(transaction)}
                  >
                    <TableCell className="tabular text-[12px] text-muted-foreground">
                      {formatDate(transaction.date)}
                    </TableCell>
                    <TableCell className="max-w-[320px] truncate text-[12.5px]">
                      {transaction.description || "No note"}
                    </TableCell>
                    <TableCell className="text-[12px] text-muted-foreground">
                      {isTransfer || isGoalContribution ? "Transfer" : name ?? "Uncategorised"}
                    </TableCell>
                    <TableCell>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 text-[11.5px] capitalize",
                          isIncome ? "text-income" : "text-expense",
                        )}
                      >
                        <span
                          className={cn(
                            "size-1.5 rounded-full",
                            isIncome ? "bg-income" : "bg-expense",
                          )}
                        />
                        {transaction.type}
                      </span>
                    </TableCell>
                    <TableCell
                      className={cn(
                        "tabular text-right text-[12.5px] font-medium",
                        isIncome ? "text-income" : "text-foreground",
                      )}
                    >
                      {isIncome ? "+\u00A0" : "−\u00A0"}
                      {formatMoney(Number(transaction.amount))}
                    </TableCell>
                    <TableCell className="text-right">
                      <div
                        className="flex items-center justify-end gap-1"
                        onClick={(event) => event.stopPropagation()}
                      >
                        {isGoalContribution ? (
                          <LockKeyhole className="mr-2 size-3.5 text-muted-foreground" aria-label="Managed by goal contribution history" />
                        ) : (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-7 text-muted-foreground"
                              onClick={() => openEdit(transaction)}
                              aria-label="Edit transaction"
                            >
                              <Pencil className="size-3.5" />
                            </Button>
                            <DeleteTransactionDialog transaction={transaction} />
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
              </div>
            </div>
          </>
        )}

        <div className="flex items-center justify-between border-t border-border/60 px-3 py-2">
          <Button
            variant="ghost"
            size="sm"
            className="gap-1"
            disabled={page === 0}
            onClick={() => setPage((current) => Math.max(current - 1, 0))}
          >
            <ChevronLeft className="size-3.5" />
            Previous
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="gap-1"
            disabled={!hasNext}
            onClick={() => setPage((current) => current + 1)}
          >
            Next
            <ChevronRight className="size-3.5" />
          </Button>
        </div>
      </section>

      <TransactionDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        categories={categories.data ?? []}
        transaction={selected}
      />
    </div>
  )
}
