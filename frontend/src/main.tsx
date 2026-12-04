import { StrictMode, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { BrowserRouter } from "react-router-dom"
import { Toaster } from "sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { ErrorBoundary } from "@/components/error-boundary"
import App from "@/App"
import { api, configureAuth, settingsApi } from "@/lib/api"
import { useAuthStore } from "@/store/auth"
import { usePrefsStore } from "@/store/prefs"
import "./index.css"

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      retry: 1,
    },
  },
})

configureAuth(
  () => useAuthStore.getState().token,
  () => useAuthStore.getState().clear(),
)

function Providers() {
  const theme = usePrefsStore((state) => state.theme)
  const colorway = usePrefsStore((state) => state.colorway)

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark")
    document.documentElement.style.colorScheme = theme
  }, [theme])

  useEffect(() => {
    document.documentElement.dataset.colorway = colorway
  }, [colorway])

  useEffect(() => {
    if (!useAuthStore.getState().token) return
    settingsApi.update(theme).catch(() => undefined)
  }, [theme])

  useEffect(() => {
    const token = useAuthStore.getState().token
    if (!token) return

    api
      .get("/auth/me")
      .then((response) => useAuthStore.getState().setUser(response.data))
      .catch((error) => {
        // Log out only when the token is rejected; keep the session if the backend is down.
        const status = error?.response?.status
        if (status === 401 || status === 403) {
          useAuthStore.getState().clear()
        }
      })
  }, [])

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <TooltipProvider delay={200}>
          <ErrorBoundary>
            <App />
          </ErrorBoundary>
          <Toaster position="bottom-right" richColors closeButton />
        </TooltipProvider>
      </BrowserRouter>
    </QueryClientProvider>
  )
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Providers />
  </StrictMode>,
)
