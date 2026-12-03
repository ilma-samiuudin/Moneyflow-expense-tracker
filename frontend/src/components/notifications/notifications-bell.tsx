import { useState } from "react"
import { Bell } from "lucide-react"
import { NotificationsSheet } from "@/components/notifications/notifications-sheet"
import { Button } from "@/components/ui/button"
import { useUnreadCount } from "@/lib/queries"

export function NotificationsBell() {
  const [open, setOpen] = useState(false)
  const unread = useUnreadCount()

  const count = unread.data?.unread ?? 0
  const label = count > 0 ? `Notifications, ${count} unread` : "Notifications"

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="notification-bell-button relative size-9 text-muted-foreground"
        onClick={() => setOpen(true)}
        aria-label={label}
      >
        <span className="notification-bell-shell grid size-7 place-items-center rounded-[10px]">
          <Bell className="notification-bell-icon size-[15px]" strokeWidth={1.9} />
        </span>
        {count > 0 && (
          <span className="notification-count tabular absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full px-1 text-[9.5px] font-bold leading-4 text-background">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </Button>

      <NotificationsSheet open={open} onOpenChange={setOpen} />
    </>
  )
}
