import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  accountsApi,
  budgetsApi,
  categoriesApi,
  dashboardApi,
  goalsApi,
  insightsApi,
  notificationsApi,
  recurringApi,
  transactionsApi,
} from "@/lib/api"
import type {
  AccountInput,
  GoalContributionInput,
  GoalInput,
  GoalPatch,
  RecurringInput,
  RecurringPatch,
  TransactionFilters,
  TransactionInput,
} from "@/lib/types"

const FINANCE_KEYS = [
  ["dashboard"],
  ["transactions"],
  ["trend"],
  ["top-categories"],
  ["goals"],
  ["goal-contributions"],
  ["accounts"],
  ["daily"],
  ["forecast"],
  ["overview"],
  ["budget"],
  ["notifications"],
]

function useInvalidateFinance() {
  const queryClient = useQueryClient()

  return () => {
    for (const queryKey of FINANCE_KEYS) {
      void queryClient.invalidateQueries({ queryKey })
    }
  }
}

export function useDashboard(month: string) {
  return useQuery({
    queryKey: ["dashboard", month],
    queryFn: () => dashboardApi.get(month),
  })
}

export function useTrend(months: number) {
  return useQuery({
    queryKey: ["trend", months],
    queryFn: () => insightsApi.trend(months),
  })
}

export function useTopCategories(month: string) {
  return useQuery({
    queryKey: ["top-categories", month],
    queryFn: () => insightsApi.topCategories(month, 5),
  })
}

export function useCategories() {
  return useQuery({ queryKey: ["categories"], queryFn: categoriesApi.list })
}

export function useTransactions(filters: TransactionFilters) {
  return useQuery({
    queryKey: ["transactions", filters],
    queryFn: () => transactionsApi.list(filters),
  })
}

export function useGoals() {
  return useQuery({ queryKey: ["goals"], queryFn: goalsApi.list })
}

export function useGoalContributions(goalId: number | null) {
  return useQuery({
    queryKey: ["goal-contributions", goalId],
    queryFn: () => {
      if (goalId === null) throw new Error("A goal is required to load contributions.")
      return goalsApi.contributions(goalId)
    },
    enabled: goalId !== null,
  })
}

export function useBudgetStatus(month: string, enabled = true) {
  return useQuery({
    queryKey: ["budget", month],
    queryFn: () => budgetsApi.status(month),
    enabled,
    retry: false,
  })
}

export function useCreateTransaction() {
  const invalidate = useInvalidateFinance()

  return useMutation({
    mutationFn: (payload: TransactionInput) => transactionsApi.create(payload),
    onSuccess: invalidate,
  })
}

export function useUpdateTransaction() {
  const invalidate = useInvalidateFinance()

  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<TransactionInput> }) =>
      transactionsApi.update(id, payload),
    onSuccess: invalidate,
  })
}

export function useDeleteTransaction() {
  const invalidate = useInvalidateFinance()

  return useMutation({
    mutationFn: (id: number) => transactionsApi.remove(id),
    onSuccess: invalidate,
  })
}

export function useSetBudget() {
  const invalidate = useInvalidateFinance()

  return useMutation({
    mutationFn: ({ month, limit, category_id }: { month: string; limit: number; category_id?: number }) =>
      budgetsApi.set(month, limit, category_id),
    onSuccess: invalidate,
  })
}

export function useAccounts() {
  return useQuery({ queryKey: ["accounts"], queryFn: accountsApi.list })
}

export function useCreateAccount() {
  const invalidate = useInvalidateFinance()

  return useMutation({
    mutationFn: (payload: AccountInput) => accountsApi.create(payload),
    onSuccess: invalidate,
  })
}

export function useUpdateAccount() {
  const invalidate = useInvalidateFinance()

  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<AccountInput> }) =>
      accountsApi.update(id, payload),
    onSuccess: invalidate,
  })
}

export function useDeleteAccount() {
  const invalidate = useInvalidateFinance()

  return useMutation({
    mutationFn: (id: number) => accountsApi.remove(id),
    onSuccess: invalidate,
  })
}

export function useTransfer() {
  const invalidate = useInvalidateFinance()

  return useMutation({
    mutationFn: ({
      fromId,
      toId,
      amount,
      description,
      date,
    }: {
      fromId: number
      toId: number
      amount: number
      description?: string
      date: string
    }) => accountsApi.transfer(fromId, { to_account_id: toId, amount, description, date }),
    onSuccess: invalidate,
  })
}

export function useCreateGoal() {
  const invalidate = useInvalidateFinance()

  return useMutation({
    mutationFn: (payload: GoalInput) => goalsApi.create(payload),
    onSuccess: invalidate,
  })
}

export function useUpdateGoal() {
  const invalidate = useInvalidateFinance()

  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: GoalPatch }) =>
      goalsApi.update(id, payload),
    onSuccess: invalidate,
  })
}

export function useAddGoalContribution() {
  const invalidate = useInvalidateFinance()

  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: GoalContributionInput }) =>
      goalsApi.addContribution(id, payload),
    onSuccess: invalidate,
  })
}

export function useDeleteGoal() {
  const invalidate = useInvalidateFinance()

  return useMutation({
    mutationFn: (id: number) => goalsApi.remove(id),
    onSuccess: invalidate,
  })
}

export function useDailySpend(month: string) {
  return useQuery({
    queryKey: ["daily", month],
    queryFn: () => insightsApi.daily(month),
  })
}

export function useForecast(month: string) {
  return useQuery({
    queryKey: ["forecast", month],
    queryFn: () => insightsApi.forecast(month),
  })
}

export function useOverview(month: string) {
  return useQuery({
    queryKey: ["overview", month],
    queryFn: () => insightsApi.overview(month),
  })
}

export function useNotifications(refetchInterval?: number) {
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: ["notifications"],
    queryFn: async () => {
      const items = await notificationsApi.list()
      queryClient.setQueryData(["notifications", "unread"], {
        unread: items.reduce((count, item) => count + (item.is_read ? 0 : 1), 0),
      })
      return items
    },
    refetchInterval,
    refetchOnMount: "always",
  })
}

export function useUnreadCount() {
  return useQuery({
    queryKey: ["notifications", "unread"],
    queryFn: notificationsApi.unreadCount,
    refetchInterval: 60_000,
  })
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: number) => notificationsApi.markRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] })
    },
  })
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] })
    },
  })
}

export function useDeleteNotification() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: number) => notificationsApi.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] })
    },
  })
}

export function useRecurring() {
  return useQuery({ queryKey: ["recurring"], queryFn: recurringApi.list })
}

export function useCreateRecurring() {
  const invalidate = useInvalidateFinance()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: RecurringInput) => recurringApi.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["recurring"] })
      invalidate()
    },
  })
}

export function useUpdateRecurring() {
  const invalidate = useInvalidateFinance()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: RecurringPatch }) =>
      recurringApi.update(id, payload),
    onMutate: async ({ id, payload }) => {
      await queryClient.cancelQueries({ queryKey: ["recurring"] })
      const previous = queryClient.getQueryData<import("@/lib/types").RecurringRule[]>(["recurring"])
      queryClient.setQueryData<import("@/lib/types").RecurringRule[]>(["recurring"], (items) =>
        items?.map((item) => item.id === id ? { ...item, ...payload } : item),
      )
      return { previous }
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(["recurring"], context.previous)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["recurring"] })
      invalidate()
    },
  })
}

export function useMarkRecurringPaid() {
  const invalidate = useInvalidateFinance()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: number | { id: number; occurrenceDate: string }) =>
      typeof input === "number"
        ? recurringApi.markPaid(input)
        : recurringApi.markPaid(input.id, input.occurrenceDate),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["recurring"] })
      invalidate()
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] })
      void queryClient.invalidateQueries({ queryKey: ["notifications", "unread"] })
    },
  })
}

export function useRetryRecurring() {
  const invalidate = useInvalidateFinance()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, occurrenceDate }: { id: number; occurrenceDate: string }) =>
      recurringApi.retry(id, occurrenceDate),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["recurring"] })
      invalidate()
    },
  })
}

export function useDeleteRecurring() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: number) => recurringApi.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["recurring"] })
    },
  })
}

export function useRunRecurring() {
  const invalidate = useInvalidateFinance()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: recurringApi.run,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["recurring"] })
      invalidate()
    },
  })
}
