import { useEffect } from "react"
import { BellOff, Check, CheckCheck, CircleCheck, Loader2, RotateCw, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  useDeleteNotification,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useMarkRecurringPaid,
  useNotifications,
  useRetryRecurring,
} from "@/lib/queries"
import { cn } from "@/lib/utils"
import { formatMoney } from "@/lib/format"
import { apiErrorMessage } from "@/lib/api"

function timeAgo(value: string) {
  const diff = Date.now() - new Date(value).getTime()
  const minutes = Math.round(diff / 60_000)

  if (minutes < 1) return "Just now"
  if (minutes < 60) return `${minutes}m ago`

  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`

  const days = Math.round(hours / 24)
  if (days < 30) return `${days}d ago`

  return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })
}

function formatNotificationMessage(message: string) {
  return message.replace(/(\b(?:spent )?)(\d[\d,]*(?:\.\d+)?)( of )(\d[\d,]*(?:\.\d+)?)/gi, (_match, prefix, spent, of, limit) =>
    `${prefix}${formatMoney(Number(spent.replace(/,/g, "")))}${of}${formatMoney(Number(limit.replace(/,/g, "")))}`,
  )
}

export function NotificationsSheet({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const notifications = useNotifications()
  const markRead = useMarkNotificationRead()
  const markAllRead = useMarkAllNotificationsRead()
  const removeNotification = useDeleteNotification()
  const markRecurringPaid = useMarkRecurringPaid()
  const retryRecurring = useRetryRecurring()
  const refetchNotifications = notifications.refetch

  useEffect(() => {
    if (open) void refetchNotifications()
  }, [open, refetchNotifications])

  const list = notifications.data ?? []
  const unread = list.filter((item) => !item.is_read).length

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 p-0 sm:max-w-[400px]">
        <SheetHeader className="border-b border-border/60 p-4 pr-12">
          <SheetTitle className="text-[15px]">Notifications</SheetTitle>
          <SheetDescription className="text-[12px]">
            {unread > 0 ? `${unread} unread` : "All caught up"}
          </SheetDescription>
        </SheetHeader>

        {unread > 0 && (
          <div className="border-b border-border/60 px-3 py-2">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1.5 px-2 text-[11.5px] text-muted-foreground"
              onClick={() => markAllRead.mutate()}
              disabled={markAllRead.isPending}
            >
              <CheckCheck className="size-3.5" />
              Mark all read
            </Button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto">
          {notifications.isFetching ? (
            <div className="flex min-h-32 items-center justify-center" aria-label="Loading notifications">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : list.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 px-6 py-16 text-center">
              <BellOff className="size-5 text-muted-foreground" strokeWidth={1.6} />
              <p className="text-[12.5px] text-muted-foreground">
                No notifications. Bill reminders appear 3 days before a due date, and recurring
                payments skipped for insufficient funds include Retry and Mark paid actions.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {list.map((item) => {
                const failedOccurrence = item.code?.match(
                  /^insufficient_balance:(\d+):(\d{4}-\d{2}-\d{2})$/,
                )

                return (
                <li
                  key={item.id}
                  className={cn(
                    "group relative flex gap-2.5 px-4 py-3 transition-colors hover:bg-surface-2/50",
                    !item.is_read && "bg-steel/5",
                  )}
                >
                  <span
                    className={cn(
                      "mt-1.5 size-1.5 shrink-0 rounded-full",
                      item.is_read ? "bg-border" : "bg-steel",
                    )}
                    aria-hidden="true"
                  />

                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px] font-medium leading-tight">{item.title}</p>
                    <p className="mt-1 text-[11.5px] leading-snug text-muted-foreground">
                      {formatNotificationMessage(item.message)}
                    </p>
                    <p className="mt-1 text-[10.5px] text-muted-foreground">{timeAgo(item.created_at)}</p>
                    {failedOccurrence && !item.is_read && (
                      <div className="mt-2 flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 gap-1 px-2 text-[10.5px]"
                          disabled={retryRecurring.isPending || markRecurringPaid.isPending}
                          onClick={() => retryRecurring.mutate(
                            {
                              id: Number(failedOccurrence[1]),
                              occurrenceDate: failedOccurrence[2],
                            },
                            {
                              onSuccess: () => toast.success("Recurring payment retried"),
                              onError: (error) => toast.error(apiErrorMessage(error, "Retry failed")),
                            },
                          )}
                        >
                          <RotateCw className="size-3" />
                          Retry
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 gap-1 px-2 text-[10.5px]"
                          disabled={retryRecurring.isPending || markRecurringPaid.isPending}
                          onClick={() => markRecurringPaid.mutate(
                            {
                              id: Number(failedOccurrence[1]),
                              occurrenceDate: failedOccurrence[2],
                            },
                            {
                              onSuccess: () => toast.success("Recurring payment marked paid"),
                              onError: (error) => toast.error(apiErrorMessage(error, "Could not mark as paid")),
                            },
                          )}
                        >
                          <CircleCheck className="size-3" />
                          Mark paid
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 items-start gap-0.5">
                    {!item.is_read && !failedOccurrence && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-6 text-muted-foreground"
                        aria-label="Mark as read"
                        onClick={() => markRead.mutate(item.id)}
                      >
                        <Check className="size-3.5" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-6 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 max-sm:opacity-100"
                      aria-label="Delete notification"
                      onClick={() => removeNotification.mutate(item.id)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </li>
                )
              })}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
