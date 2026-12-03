import { useState, type FormEvent, type ReactNode } from "react"
import { useNavigate } from "react-router-dom"
import { Banknote, Bell, Check, LockKeyhole, LogOut, Moon, Sun } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { api, apiErrorMessage } from "@/lib/api"
import { useAuthStore } from "@/store/auth"
import { usePrefsStore } from "@/store/prefs"

function SettingRow({
  icon: Icon,
  title,
  detail,
  children,
}: {
  icon: LucideIcon
  title: string
  detail: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center gap-4 border-b border-border/60 py-5 last:border-0">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
        <Icon className="size-[17px]" strokeWidth={1.9} />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="text-[13.5px] font-medium">{title}</h3>
        <p className="mt-1 text-[12px] text-muted-foreground">{detail}</p>
      </div>
      {children}
    </div>
  )
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: () => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative h-7 w-[50px] rounded-full border transition-colors duration-200 ${
        checked ? "border-primary/60 bg-primary" : "border-border bg-secondary"
      }`}
    >
      <span
        className={`absolute top-1 grid size-5 place-items-center rounded-full transition-transform duration-200 ${
          checked
            ? "translate-x-[25px] bg-primary-foreground"
            : "translate-x-1 bg-foreground/80 text-background"
        }`}
      >
        {checked && <Check className="size-3" strokeWidth={3} />}
      </span>
    </button>
  )
}

export function SettingsPage() {
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const clear = useAuthStore((state) => state.clear)
  const theme = usePrefsStore((state) => state.theme)
  const setTheme = usePrefsStore((state) => state.setTheme)
  const notificationsEnabled = usePrefsStore((state) => state.notificationsEnabled)
  const setNotificationsEnabled = usePrefsStore((state) => state.setNotificationsEnabled)

  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [saving, setSaving] = useState(false)
  const initials = (user?.name ?? "U")
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase()

  const changePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    try {
      await api.put("/auth/password", {
        current_password: currentPassword,
        new_password: newPassword,
      })
      setCurrentPassword("")
      setNewPassword("")
      toast.success("Password updated")
    } catch (error) {
      toast.error(apiErrorMessage(error, "Password update failed"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page-enter mx-auto flex max-w-3xl flex-col gap-4">
      <section className="glass-card flex items-center gap-4 p-5">
        <span className="grid size-12 place-items-center rounded-xl bg-gradient-to-br from-primary to-[color-mix(in_oklab,var(--mint)_75%,var(--primary))] text-primary-foreground">
          <span className="text-[15px] font-semibold">{initials}</span>
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-heading text-[15px] font-semibold tracking-tight">
            {user?.name ?? "Your profile"}
          </h2>
          <p className="mt-0.5 truncate text-[12.5px] text-muted-foreground">
            {user?.email ?? "Account details"}
          </p>
        </div>
      </section>

      <section className="glass-card px-5">
        <SettingRow icon={Banknote} title="Currency" detail="All balances, charts and reports use Pakistani Rupees">
          <span className="rounded-lg border border-border bg-secondary px-3 py-2 text-[13px] font-medium text-secondary-foreground">Rs · PKR</span>
        </SettingRow>

        <SettingRow
          icon={theme === "dark" ? Moon : Sun}
          title="Appearance"
          detail={theme === "dark" ? "Dark theme active" : "Light theme active"}
        >
          <Toggle
            checked={theme === "dark"}
            onChange={() => setTheme(theme === "dark" ? "light" : "dark")}
            label="Toggle dark theme"
          />
        </SettingRow>

        <SettingRow
          icon={Bell}
          title="Notifications"
          detail="Budget alerts and account updates in the header"
        >
          <Toggle
            checked={notificationsEnabled}
            onChange={() => setNotificationsEnabled(!notificationsEnabled)}
            label="Toggle notifications"
          />
        </SettingRow>
      </section>

      <section className="glass-card p-5">
        <div className="flex items-center gap-2.5">
          <LockKeyhole className="size-4 text-primary" strokeWidth={1.9} />
          <h3 className="text-[13.5px] font-medium">Change password</h3>
        </div>
        <p className="mt-1 text-[12px] text-muted-foreground">
          Current password needed. New password must be at least 8 characters.
        </p>

        <form onSubmit={changePassword} className="mt-4 grid items-start gap-2.5 sm:grid-cols-[1fr_1fr_auto]">
          <Input
            type="password"
            autoComplete="current-password"
            required
            placeholder="Current password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
          />
          <div>
            <Input
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              placeholder="New password"
              value={newPassword}
              aria-invalid={newPassword.length > 0 && newPassword.length < 8}
              onChange={(event) => setNewPassword(event.target.value)}
            />
            {newPassword.length > 0 && newPassword.length < 8 && (
              <p className="mt-1 text-[11px] text-destructive">Use at least 8 characters.</p>
            )}
          </div>
          <Button
            variant="secondary"
            type="submit"
            disabled={saving || !currentPassword || newPassword.length < 8}
          >
            {saving ? "Saving…" : "Update password"}
          </Button>
        </form>
      </section>

      <section className="glass-card flex flex-wrap items-center gap-4 p-5">
        <span className="grid size-9 place-items-center rounded-lg bg-destructive/12 text-destructive">
          <LogOut className="size-[17px]" strokeWidth={1.9} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[13.5px] font-medium">Sign out</h3>
          <p className="mt-1 text-[12px] text-muted-foreground">Sign out of your account on this device.</p>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            clear()
            navigate("/login", { replace: true })
          }}
        >
          Log out
        </Button>
      </section>
    </div>
  )
}
