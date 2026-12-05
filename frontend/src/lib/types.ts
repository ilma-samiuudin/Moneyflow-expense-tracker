export type TransactionType = "income" | "expense" | "transfer_in" | "transfer_out"

export interface User {
  id: number
  name: string
  email: string
  created_at: string
}

export interface Category {
  id: number
  name: string
  type: "income" | "expense"
  user_id: number
}

export interface Transaction {
  id: number
  amount: number
  type: TransactionType
  description: string | null
  date: string
  user_id: number
  category_id: number | null
  account_id: number | null
  goal_id: number | null
}

export interface TrendPoint {
  month: string
  total_income: number
  total_expense: number
  balance: number
}

export interface TopCategory {
  category_name: string
  total_amount: number
  share_percent: number
}

export interface InsightOverview {
  month: string
  total_income: number
  total_expense: number
  balance: number
  savings_rate: number
  transaction_count: number
  average_daily_spend: number
  biggest_expense_amount: number
  biggest_expense_label: string | null
  expense_change_percent: number
  projected_expense: number
  days_elapsed: number
  days_in_month: number
}

export interface BudgetStatus {
  month: string
  monthly_limit: number
  total_spent: number
  remaining_budget: number
  alert_message: string
  category_id?: number | null
}

export interface Goal {
  id: number
  name: string
  target_amount: number
  saved_amount: number
  deadline: string | null
  progress_percent: number
}

export interface GoalContribution {
  id: number
  amount: number
  date: string
  account_name: string
}

export type AccountType = "cash" | "bank" | "credit_card" | "wallet" | "other"

export interface Account {
  id: number
  name: string
  type: AccountType
  opening_balance: number
  is_active: boolean
  balance: number
}

export interface AccountInput {
  name: string
  type: AccountType
  opening_balance: number
  is_active?: boolean
}

export interface TransferInput {
  to_account_id: number
  amount: number
  description?: string
  date?: string
}

export interface GoalInput {
  name: string
  target_amount: number
  deadline?: string | null
}

export interface GoalPatch {
  name?: string
  target_amount?: number
  deadline?: string | null
}

export interface GoalContributionInput {
  amount: number
  account_id: number
}

export interface AppNotification {
  id: number
  code: string | null
  title: string
  message: string
  type: string
  month: string | null
  is_read: boolean
  created_at: string
}

export type RecurringFrequency = "daily" | "weekly" | "monthly" | "yearly"
export type RecurringKind = "income" | "expense" | "bill" | "subscription"
export type PaymentStatus = "upcoming" | "paid" | "overdue"

export interface RecurringRule {
  id: number
  amount: number
  type: "income" | "expense"
  kind: RecurringKind
  payment_status: PaymentStatus
  description: string | null
  frequency: RecurringFrequency
  next_run_date: string
  is_active: boolean
  category_id: number
  account_id: number | null
  user_id: number
}

export interface RecurringInput {
  amount: number
  type: "income" | "expense"
  kind: RecurringKind
  description?: string
  category_id: number
  account_id: number
  frequency: RecurringFrequency
  start_date?: string
}

export interface RecurringPatch {
  amount?: number
  type?: "income" | "expense"
  kind?: RecurringKind
  description?: string
  category_id?: number
  account_id?: number | null
  frequency?: RecurringFrequency
  next_run_date?: string
  is_active?: boolean
}

export interface DailyPoint {
  day: number
  total_amount: number
}

export interface Forecast {
  month: string
  spent_so_far: number
  average_daily_spend: number
  projected_expense: number
  remaining_days: number
  budget_limit: number | null
  projected_over_budget: boolean
}

export interface DashboardSummary {
  overview: InsightOverview
  recent_transactions: Transaction[]
  budget: BudgetStatus | null
  goals: Goal[]
  unread_notifications: number
  safe_to_spend: SafeToSpend
}

export interface SafeToSpend {
  available_balance: number
  upcoming_bills: number
  planned_savings: number
  safe_to_spend: number
  bills_count: number
  goals_count: number
  period_days: number
}

export interface TransactionInput {
  amount: number
  type: "income" | "expense"
  description?: string
  date?: string
  category_id?: number | null
  account_id: number
}

export interface TransactionFilters {
  q?: string
  type?: "income" | "expense"
  category_id?: number
  month?: string
  start_date?: string
  end_date?: string
  limit?: number
  offset?: number
}
