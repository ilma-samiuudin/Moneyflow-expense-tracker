import { Suspense } from "react"
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom"
import {
  Bot,
  Landmark,
  LogOut,
  LayoutDashboard,
  ListOrdered,
  Moon,
  PieChart,
  Plus,
  Repeat,
  Settings2,
  SlidersHorizontal,
  Sun,
  Target,
  MoreHorizontal,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { BrandMark } from "@/components/brand-mark"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { NotificationsBell } from "@/components/notifications/notifications-bell"
import { PeriodSelector } from "@/components/period-selector"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { useDefaultMonth } from "@/lib/use-default-month"
import { useAuthStore } from "@/store/auth"
import { usePrefsStore } from "@/store/prefs"

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/transactions", label: "Transactions", icon: ListOrdered, end: false },
  { to: "/accounts", label: "Accounts", icon: Landmark, end: false },
  { to: "/budget", label: "Budgets", icon: SlidersHorizontal, end: false },
  { to: "/goals", label: "Goals", icon: Target, end: false },
  { to: "/recurring", label: "Recurring", icon: Repeat, end: false },
  { to: "/insights", label: "Insights", icon: PieChart, end: false },
  { to: "/add", label: "Add transaction", icon: Plus, end: false },
  { to: "/settings", label: "Settings", icon: Settings2, end: false },
]

const mobilePrimary = navItems.filter((item) =>
  ["/", "/transactions", "/accounts"].includes(item.to),
)
const mobileMore = navItems.filter(
  (item) => !["/", "/transactions", "/accounts"].includes(item.to),
)

const titles: Record<string, string> = {
  "/": "Dashboard",
  "/transactions": "Transactions",
  "/accounts": "Accounts",
  "/goals": "Goals",
  "/recurring": "Recurring",
  "/insights": "Insights",
  "/budget": "Budget management",
  "/settings": "Profile & settings",
  "/add": "Add transaction",
}

function PageFallback() {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_1.9fr]">
        <Skeleton className="h-[132px] rounded-xl" />
        <Skeleton className="h-[132px] rounded-xl" />
        <Skeleton className="h-[132px] rounded-xl" />
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.8fr_1fr]">
        <Skeleton className="h-[312px] rounded-xl" />
        <Skeleton className="h-[312px] rounded-xl" />
      </div>
    </div>
  )
}

export function AppShell({ onOpenChat }: { onOpenChat: () => void }) {
  const location = useLocation()
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const clear = useAuthStore((state) => state.clear)
  const theme = usePrefsStore((state) => state.theme)
  const setTheme = usePrefsStore((state) => state.setTheme)
  const notificationsEnabled = usePrefsStore((state) => state.notificationsEnabled)
  useDefaultMonth()
  const initials = (user?.name ?? "?")
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase()

  return (
    <div className="flex min-h-svh bg-background">
      <aside className="sticky top-0 hidden h-svh w-[260px] shrink-0 flex-col border-r border-sidebar-border/70 bg-[radial-gradient(ellipse_at_top_left,color-mix(in_oklab,var(--primary)_9%,var(--sidebar)),var(--sidebar)_64%)] px-4 py-5 md:flex">
        <div className="flex items-center gap-3 px-1.5">
          <span className="relative grid size-10 place-items-center rounded-[14px] bg-gradient-to-br from-primary to-[color-mix(in_oklab,var(--mint)_80%,var(--primary))] text-primary-foreground shadow-[0_12px_24px_-14px_color-mix(in_oklab,var(--primary)_90%,transparent)] before:absolute before:-inset-1 before:rounded-[17px] before:border before:border-primary/10">
            <BrandMark className="size-6" />
          </span>
          <div className="min-w-0 leading-tight">
            <p className="font-heading text-[13px] font-bold tracking-[-0.03em]">MoneyFlow</p>
            <p className="mt-0.5 truncate text-[10px] font-medium text-muted-foreground">Smart Money Manager</p>
          </div>
        </div>

        <div className="mb-2 mt-9 px-2">
          <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground/80">Workspace</span>
        </div>
        <nav className="flex flex-col gap-1" aria-label="Main">
          {navItems.map((item) => (
            <div key={item.to} className="contents">
              {item.to === "/settings" && (
                <button
                  type="button"
                  onClick={onOpenChat}
                  className="group flex items-center gap-3 rounded-xl px-3 py-[10px] text-left text-[12px] text-muted-foreground transition-all duration-200 hover:translate-x-0.5 hover:bg-sidebar-accent/80 hover:text-foreground"
                >
                  <span className="grid size-7 place-items-center rounded-lg text-current transition-colors group-hover:bg-card/70">
                    <Bot className="size-[15px]" strokeWidth={1.8} />
                  </span>
                  <span className="flex-1">Chatbot</span>
                </button>
              )}
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "group relative flex items-center gap-3 overflow-hidden rounded-xl px-3 py-[10px] text-[12px] transition-all duration-200",
                    isActive
                      ? "bg-card font-semibold text-foreground shadow-[0_5px_16px_-12px_color-mix(in_oklab,var(--foreground)_45%,transparent)] ring-1 ring-border/60"
                      : "text-muted-foreground hover:translate-x-0.5 hover:bg-sidebar-accent/80 hover:text-foreground",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-primary" />}
                    <span className={cn("nav-icon-depth grid size-7 place-items-center rounded-lg transition-colors", isActive ? "bg-primary/10 text-primary" : "bg-transparent text-current group-hover:bg-card/70")}>
                      <item.icon className="size-[15px]" strokeWidth={isActive ? 2.2 : 1.8} />
                    </span>
                    <span className="flex-1">{item.label}</span>
                    {isActive && <span className="size-1.5 rounded-full bg-primary shadow-[0_0_8px_color-mix(in_oklab,var(--primary)_60%,transparent)]" />}
                  </>
                )}
              </NavLink>
            </div>
          ))}
        </nav>

        <div className="mt-auto flex flex-col gap-3 border-t border-sidebar-border/70 pt-4">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-secondary/60"
                />
              }
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-[11px] font-semibold text-foreground">
                {initials}
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[12.5px] font-medium">
                  {user?.name ?? "Account"}
                </span>
                <span className="block truncate text-[11px] text-muted-foreground">
                  {user?.email ?? ""}
                </span>
              </span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="surface-raised w-56">
              <DropdownMenuLabel className="text-[11px] text-muted-foreground">
                Signed in
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => {
                  clear()
                  navigate("/login", { replace: true })
                }}
              >
                <LogOut className="size-4" />
                Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            variant="ghost"
            size="sm"
            className="justify-start gap-2 rounded-lg text-muted-foreground hover:text-foreground"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            {theme === "dark" ? "Light mode" : "Dark mode"}
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex min-h-16 flex-wrap items-center gap-x-3 gap-y-2 border-b border-border/70 bg-background/85 px-4 py-2 backdrop-blur-md md:flex-nowrap md:px-6 md:py-0">
          <h1 className="min-w-0 truncate font-heading text-[15px] font-semibold tracking-tight">
            {titles[location.pathname] ?? "Dashboard"}
          </h1>

          <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2">
            {notificationsEnabled && <NotificationsBell />}
            <PeriodSelector />
            <Button size="sm" className="gap-1.5" onClick={() => navigate("/add")}>
              <Plus className="size-4" />
              <span className="hidden sm:inline">Add transaction</span>
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-5 pb-24 md:px-6 md:pb-6">
          <div key={location.pathname} className="route-handoff">
            <Suspense fallback={<PageFallback />}>
              <Outlet />
            </Suspense>
          </div>
        </main>

        <nav
          className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-1 border-t border-border/70 bg-background/92 px-2 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] backdrop-blur-xl md:hidden"
          aria-label="Primary"
        >
          {mobilePrimary.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "flex min-h-11 flex-1 flex-col items-center justify-center gap-1 rounded-lg text-[10px]",
                  isActive ? "text-foreground" : "text-muted-foreground",
                )
              }
            >
              {({ isActive }) => (
                <>
                  <item.icon
                    className={cn("size-[18px]", isActive && "text-primary")}
                    strokeWidth={isActive ? 2.2 : 1.8}
                  />
                  {item.label}
                </>
              )}
            </NavLink>
          ))}

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  className="flex min-h-11 flex-1 flex-col items-center justify-center gap-1 rounded-lg text-[10px] text-muted-foreground"
                />
              }
            >
              <MoreHorizontal className="size-[18px]" strokeWidth={1.9} />
              More
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={8} className="surface-raised w-48">
              {mobileMore.map((item) => (
                <div key={item.to} className="contents">
                  {item.to === "/settings" && (
                    <DropdownMenuItem onClick={onOpenChat}>
                      <Bot className="size-4" />
                      Chatbot
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onClick={() => navigate(item.to)}>
                    <item.icon className="size-4" />
                    {item.label}
                  </DropdownMenuItem>
                </div>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>
      </div>
    </div>
  )
}
