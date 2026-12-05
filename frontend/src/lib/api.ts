import axios from "axios"
import { formatMoney } from "@/lib/format"
import type {
  Account,
  AccountInput,
  AppNotification,
  BudgetStatus,
  Category,
  DashboardSummary,
  DailyPoint,
  Forecast,
  GoalContribution,
  GoalContributionInput,
  Goal,
  GoalInput,
  GoalPatch,
  InsightOverview,
  RecurringInput,
  RecurringPatch,
  RecurringRule,
  TopCategory,
  Transaction,
  TransactionFilters,
  TransactionInput,
  TransferInput,
  TrendPoint,
  User,
} from "@/lib/types"

// Default: Vite proxy (/api -> backend). Set VITE_API_URL to call the backend directly.
const baseURL = import.meta.env.VITE_API_URL ?? "/api"

export const api = axios.create({
  baseURL,
  timeout: 20_000,
})

let tokenGetter: () => string | null = () => null
let unauthorizedHandler: () => void = () => {}

export function configureAuth(
  getToken: () => string | null,
  onUnauthorized: () => void,
) {
  tokenGetter = getToken
  unauthorizedHandler = onUnauthorized
}

api.interceptors.request.use((config) => {
  const token = tokenGetter()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      unauthorizedHandler()
    }
    return Promise.reject(error)
  },
)

// The API returns a few messages in Roman Urdu; the UI always shows English.
const BACKEND_MESSAGES: Record<string, string> = {
  "Email Pehle se Register hai!!": "This email is already registered.",
  "User nahi mila": "Account not found.",
  "Current password galat hai": "Current password is incorrect.",
  "New password must be at least 8 characters": "New password must be at least 8 characters.",
  "Token invalid hh ya expire hogya hai": "Your session expired. Sign in again.",
  "Goal nahi mili": "Goal not found.",
  "Target amount 0 se zyada hona chahiye": "Target amount must be greater than 0.",
  "Saved amount negative nahi ho sakta": "Saved amount cannot be negative.",
  "Account nahi mili": "Account not found.",
  "Account type cash, bank, credit_card, wallet ya other hona chahiye":
    "Account type must be cash, bank, credit card, wallet or other.",
  "Same account me transfer nahi ho sakta": "Source and destination must be different accounts.",
  "Amount 0 se zyada hona chahiye": "Amount must be greater than 0.",
  "Theme light ya dark honi chahiye": "Theme must be light or dark.",
  "Format csv ya pdf hona chahiye": "Format must be csv or pdf.",
  "Month YYYY-MM format me hona chahiye": "Month must be in YYYY-MM format.",
  "Is mahine ka budget set nahi hai": "No budget is set for this month.",
  "Category nahi mili": "Category not found.",
  "Frequency daily, weekly, monthly ya yearly honi chahiye":
    "Frequency must be daily, weekly, monthly or yearly.",
  "Recurring rule nahi mili": "Recurring rule not found.",
  "Notification nahi mili": "Notification not found.",
}

const BACKEND_PATTERNS: [RegExp, (match: RegExpMatchArray) => string][] = [
  [
    /^Is account me (\d+) transactions hain/i,
    (match) => `This account has ${match[1]} transactions. Remove or reassign them first.`,
  ],
  [
    /^Is category me (\d+) transactions hain/i,
    (match) => `This category has ${match[1]} transactions. Remove or reassign them first.`,
  ],
  [
    /^Is category par (\d+) recurring rules hain/i,
    (match) => `This category is used by ${match[1]} recurring rules. Remove them first.`,
  ],
]

const ROMAN_URDU_HINTS =
  /\b(nahi|nahin|hai|hain|hoga|hogi|jayega|jayegi|chahiye|sakta|sakti|mila|mili|karein|daalein|me|par|se|ya|ka|ki|ke|ko)\b/i

function toEnglishMessage(detail: string, fallback: string) {
  const exact = BACKEND_MESSAGES[detail.trim()]
  if (exact) return exact

  const insufficient = detail.match(/^Insufficient balance in (.+) \(Available: ([\d,.]+)\)$/i)
  if (insufficient) {
    return `Not enough balance in ${insufficient[1]}. Available: ${formatMoney(Number(insufficient[2].replace(/,/g, "")))}. Add funds or choose another account.`
  }

  for (const [pattern, build] of BACKEND_PATTERNS) {
    const match = detail.match(pattern)
    if (match) return build(match)
  }

  // Safety net: never surface an untranslated Roman Urdu message in the UI.
  if (ROMAN_URDU_HINTS.test(detail)) return fallback
  return detail
}

export function apiErrorMessage(error: unknown, fallback = "Request failed") {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      const host = error.config?.baseURL ?? ""
      return `Could not reach the server${host ? ` (${host})` : ""}. Check that the backend is running.`
    }

    // 502/503/504 from the dev proxy means the FastAPI process is not running.
    if ([502, 503, 504].includes(error.response.status)) {
      return "The backend is not running. Start it and try again."
    }

    const detail = error.response.data?.detail
    if (typeof detail === "string") return toEnglishMessage(detail, fallback)
    if (Array.isArray(detail) && detail.length > 0) {
      return detail.map((item) => item?.msg ?? "").filter(Boolean).join(", ") || fallback
    }
    if (error.response.status >= 500) return "The server encountered a problem. Please try again."
    if (error.message) return error.message
  }
  return fallback
}

export const authApi = {
  login: (email: string, password: string) =>
    api.post<{ access_token: string; token_type: string }>("/auth/login", { email, password }).then((r) => r.data),
  register: (name: string, email: string, password: string) =>
    api.post<User>("/auth/register", { name, email, password }).then((r) => r.data),
  me: () => api.get<User>("/auth/me").then((r) => r.data),
}

export const dashboardApi = {
  get: (month: string) =>
    api.get<DashboardSummary>("/dashboard/", { params: { month } }).then((r) => r.data),
}

export const insightsApi = {
  trend: (months: number) =>
    api.get<TrendPoint[]>("/insights/trend", { params: { months } }).then((r) => r.data),
  topCategories: (month: string, limit = 5) =>
    api.get<TopCategory[]>("/insights/top-categories", { params: { month, limit } }).then((r) => r.data),
  overview: (month: string) =>
    api.get<InsightOverview>("/insights/overview", { params: { month } }).then((r) => r.data),
  daily: (month: string) =>
    api.get<DailyPoint[]>("/insights/daily", { params: { month } }).then((r) => r.data),
  forecast: (month: string) =>
    api.get<Forecast>("/insights/forecast", { params: { month } }).then((r) => r.data),
}

export interface ReportFilters {
  start_date?: string
  end_date?: string
  type?: "income" | "expense"
  category_id?: number
  q?: string
}

export const reportsApi = {
  export: async (format: "csv" | "pdf", filters: ReportFilters) => {
    const response = await api.get<Blob>("/reports/export", {
      params: { ...filters, format },
      responseType: "blob",
    })
    return response.data
  },
}

export const notificationsApi = {
  list: (unreadOnly = false) =>
    api
      .get<AppNotification[]>("/notifications/", { params: { unread_only: unreadOnly } })
      .then((r) => r.data),
  unreadCount: () =>
    api.get<{ unread: number }>("/notifications/unread-count").then((r) => r.data),
  markAllRead: () => api.put<{ updated: number }>("/notifications/read-all").then((r) => r.data),
  markRead: (id: number) =>
    api.put<AppNotification>(`/notifications/${id}/read`).then((r) => r.data),
  remove: (id: number) => api.delete(`/notifications/${id}`).then(() => true),
}

export const recurringApi = {
  list: () => api.get<RecurringRule[]>("/recurring/").then((r) => r.data),
  create: (payload: RecurringInput) =>
    api.post<RecurringRule>("/recurring/", payload).then((r) => r.data),
  update: (id: number, payload: RecurringPatch) =>
    api.put<RecurringRule>(`/recurring/${id}`, payload).then((r) => r.data),
  markPaid: (id: number, occurrenceDate?: string) =>
    api.post<RecurringRule>(`/recurring/${id}/paid`, null, {
      params: occurrenceDate ? { occurrence_date: occurrenceDate } : undefined,
    }).then((r) => r.data),
  retry: (id: number, occurrenceDate: string) =>
    api.post<RecurringRule>(`/recurring/${id}/retry`, null, {
      params: { occurrence_date: occurrenceDate },
    }).then((r) => r.data),
  remove: (id: number) => api.delete(`/recurring/${id}`).then(() => true),
  run: () =>
    api.post<{ created_transactions: number; skipped_transactions: number }>("/recurring/run")
      .then((r) => r.data),
}

export const transactionsApi = {
  list: (filters: TransactionFilters) =>
    api.get<Transaction[]>("/transactions/", { params: filters }).then((r) => r.data),
  create: (payload: TransactionInput) =>
    api.post<Transaction>("/transactions/", payload).then((r) => r.data),
  update: (id: number, payload: Partial<TransactionInput>) =>
    api.put<Transaction>(`/transactions/${id}`, payload).then((r) => r.data),
  remove: (id: number) => api.delete(`/transactions/${id}`).then(() => true),
}

export const categoriesApi = {
  list: () => api.get<Category[]>("/categories/").then((r) => r.data),
  create: (name: string, type: "income" | "expense") =>
    api.post<Category>("/categories/", { name, type }).then((r) => r.data),
}

export const budgetsApi = {
  status: (month: string, category_id?: number) =>
    api.get<BudgetStatus>(`/budgets/status/${month}`, { params: { category_id } }).then((r) => r.data),
  set: (month: string, monthly_limit: number, category_id?: number) =>
    api.post<BudgetStatus>("/budgets/", { month, monthly_limit, category_id }).then((r) => r.data),
}

export const goalsApi = {
  list: () => api.get<Goal[]>("/goals/").then((r) => r.data),
  create: (payload: GoalInput) => api.post<Goal>("/goals/", payload).then((r) => r.data),
  update: (id: number, payload: GoalPatch) =>
    api.put<Goal>(`/goals/${id}`, payload).then((r) => r.data),
  contributions: (id: number) =>
    api.get<GoalContribution[]>(`/goals/${id}/contributions`).then((r) => r.data),
  addContribution: (id: number, payload: GoalContributionInput) =>
    api.post<GoalContribution>(`/goals/${id}/contributions`, payload).then((r) => r.data),
  remove: (id: number) => api.delete(`/goals/${id}`).then(() => true),
}

export const accountsApi = {
  list: () => api.get<Account[]>("/accounts/").then((r) => r.data),
  create: (payload: AccountInput) =>
    api.post<Account>("/accounts/", payload).then((r) => r.data),
  update: (id: number, payload: Partial<AccountInput>) =>
    api.put<Account>(`/accounts/${id}`, payload).then((r) => r.data),
  remove: (id: number) => api.delete(`/accounts/${id}`).then(() => true),
  transfer: (id: number, payload: TransferInput) =>
    api.post(`/accounts/${id}/transfer`, payload).then((r) => r.data),
}

export const settingsApi = {
  get: () => api.get<{ theme: "light" | "dark" }>("/settings/").then((r) => r.data),
  update: (theme: "light" | "dark") =>
    api.put<{ theme: string }>("/settings/", { theme }).then((r) => r.data),
}

export type ChatConversation = {
  id: number
  title: string
  preview: string
  updated_at: string
}

export type StoredChatMessage = {
  id: number
  role: "user" | "assistant"
  content: string
  created_at: string
}

export type ChatConversationDetail = {
  id: number
  title: string
  messages: StoredChatMessage[]
}

export const chatApi = {
  conversations: () => api.get<ChatConversation[]>("/chat/conversations").then((response) => response.data),
  conversation: (id: number) =>
    api.get<ChatConversationDetail>(`/chat/conversations/${id}`).then((response) => response.data),
  ask: (message: string, conversation_id: number | null, month: string) =>
    api.post<{ reply: string; conversation_id: number }>(
      "/chat",
      { message, conversation_id, month },
      { timeout: 60_000 },
    ).then((response) => response.data),
  deleteConversation: (id: number) =>
    api.delete(`/chat/conversations/${id}`).then(() => true),
  clearConversations: () => api.delete("/chat/conversations").then(() => true),
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
