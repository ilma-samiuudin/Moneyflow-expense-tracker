import { lazy, useState, type ReactNode } from "react"
import { Navigate, Route, Routes } from "react-router-dom"
import { AppShell } from "@/components/app-shell"
import { ChatWidget } from "@/components/chat-widget"
import { AddTransactionPage } from "@/pages/add-transaction"
import { LoginPage } from "@/pages/login"
import { RegisterPage } from "@/pages/register"
import { useAuthStore } from "@/store/auth"

const DashboardPage = lazy(() =>
  import("@/pages/dashboard").then((module) => ({ default: module.DashboardPage })),
)
const TransactionsPage = lazy(() =>
  import("@/pages/transactions").then((module) => ({ default: module.TransactionsPage })),
)
const AccountsPage = lazy(() =>
  import("@/pages/accounts").then((module) => ({ default: module.AccountsPage })),
)
const GoalsPage = lazy(() =>
  import("@/pages/goals").then((module) => ({ default: module.GoalsPage })),
)
const RecurringPage = lazy(() =>
  import("@/pages/recurring").then((module) => ({ default: module.RecurringPage })),
)
const InsightsPage = lazy(() =>
  import("@/pages/insights").then((module) => ({ default: module.InsightsPage })),
)
const BudgetPage = lazy(() => import("@/pages/budget").then((module) => ({ default: module.BudgetPage })))
const SettingsPage = lazy(() => import("@/pages/settings").then((module) => ({ default: module.SettingsPage })))
const CapabilitiesPage = lazy(() =>
  import("@/pages/capabilities").then((module) => ({ default: module.CapabilitiesPage })),
)

function RequireAuth({ children }: { children: ReactNode }) {
  const token = useAuthStore((state) => state.token)

  if (!token) {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}

export default function App() {
  const [chatOpen, setChatOpen] = useState(false)
  const isAuthenticated = useAuthStore((state) => Boolean(state.token))

  return (
    <>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          element={
            <RequireAuth>
              <AppShell onOpenChat={() => setChatOpen(true)} />
            </RequireAuth>
          }
        >
          <Route path="/" element={<DashboardPage />} />
          <Route path="/transactions" element={<TransactionsPage />} />
          <Route path="/accounts" element={<AccountsPage />} />
          <Route path="/goals" element={<GoalsPage />} />
          <Route path="/recurring" element={<RecurringPage />} />
          <Route path="/insights" element={<InsightsPage />} />
          <Route path="/budget" element={<BudgetPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/add" element={<AddTransactionPage />} />
          <Route path="/about" element={<CapabilitiesPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {isAuthenticated && <ChatWidget open={chatOpen} onOpenChange={setChatOpen} />}
    </>
  )
}
