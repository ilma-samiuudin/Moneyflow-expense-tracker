import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { apiErrorMessage } from "@/lib/api"
import { useCreateGoal, useUpdateGoal } from "@/lib/queries"
import type { Goal } from "@/lib/types"
import { currencySymbol, formatMoney, roundMoney, todayISO } from "@/lib/format"

const schema = z.object({
  name: z.string().min(2, "Enter a goal name"),
  target_amount: z
    .string()
    .min(1, "Enter a target amount")
    .refine((value) => Number(value.replace(/,/g, "")) > 0, "Target must be greater than 0"),
  saved_amount: z
    .string()
    .refine(
      (value) => value.trim() === "" || (!Number.isNaN(Number(value.replace(/,/g, ""))) && Number(value.replace(/,/g, "")) >= 0),
      "Enter 0 or more",
    ),
  deadline: z.string().optional(),
})

function goalDeadlineValid(value: string) {
  return value > todayISO()
}

type FormValues = z.infer<typeof schema>

export function GoalDrawer({
  open,
  onOpenChange,
  goal,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  goal: Goal | null
}) {
  const createGoal = useCreateGoal()
  const updateGoal = useUpdateGoal()
  const isEditing = Boolean(goal)
  const pending = createGoal.isPending || updateGoal.isPending

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: goal?.name ?? "",
      target_amount: goal ? String(Number(goal.target_amount)) : "",
      saved_amount: goal ? String(Number(goal.saved_amount)) : "",
      deadline: goal?.deadline ? goal.deadline.slice(0, 10) : "",
    },
  })

  const errors = form.formState.errors
  const saved = Number(form.watch("saved_amount") || 0)
  const target = Number(form.watch("target_amount") || 0)
  const percent = target > 0 ? Math.min((saved / target) * 100, 999) : 0

  const submit = form.handleSubmit((values) => {
    const oldDeadline = goal?.deadline?.slice(0, 10) ?? ""
    const deadlineChanged = values.deadline !== oldDeadline
    if (values.deadline && deadlineChanged && !goalDeadlineValid(values.deadline)) {
      form.setError("deadline", { message: "Choose a future date" })
      return
    }
    const savedAmount = values.saved_amount.trim() === "" ? 0 : Number(values.saved_amount.replace(/,/g, ""))
    if (savedAmount > Number(values.target_amount.replace(/,/g, ""))) {
      form.setError("saved_amount", { message: "Saved amount cannot exceed target amount" })
      return
    }
    const payload = {
      name: values.name.trim(),
      target_amount: Number(values.target_amount.replace(/,/g, "")),
      saved_amount: savedAmount,
      ...(deadlineChanged || !goal ? { deadline: values.deadline ? `${values.deadline}T10:00:00` : null } : {}),
    }

    if (goal) {
      updateGoal.mutate(
        { id: goal.id, payload },
        {
          onSuccess: () => {
            toast.success("Goal updated")
            onOpenChange(false)
          },
          onError: (error) => toast.error(apiErrorMessage(error, "Update failed")),
        },
      )
      return
    }

    createGoal.mutate(payload, {
      onSuccess: () => {
        toast.success("Goal created")
        onOpenChange(false)
      },
      onError: (error) => toast.error(apiErrorMessage(error, "Could not create goal")),
    })
  })

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto p-5 sm:max-w-[420px]">
        <SheetHeader className="p-0">
          <SheetTitle className="text-[15px]">{isEditing ? "Edit goal" : "New goal"}</SheetTitle>
          <SheetDescription className="text-[12px]">
            You can add to the saved amount later from the goal card.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={submit} className="mt-5 flex flex-col gap-4">
          <div>
            <Label htmlFor="goal-name" className="text-[11px] text-muted-foreground">
              Goal
            </Label>
            <Input
              id="goal-name"
              className="mt-1.5 h-10"
              placeholder="Emergency fund"
              autoComplete="off"
              {...form.register("name")}
            />
            {errors.name && <p className="mt-1 text-[11px] text-destructive">{errors.name.message}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="goal-target" className="text-[11px] text-muted-foreground">
                Target
              </Label>
              <div className="relative mt-1.5">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-muted-foreground">
                  {currencySymbol()}
                </span>
                <Input
                  id="goal-target"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0"
                  className="h-10 pl-7 tabular"
                  {...form.register("target_amount")}
                />
              </div>
              {errors.target_amount && (
                <p className="mt-1 text-[11px] text-destructive">{errors.target_amount.message}</p>
              )}
            </div>

            <div>
              <Label htmlFor="goal-saved" className="text-[11px] text-muted-foreground">
                Saved so far
              </Label>
              <div className="relative mt-1.5">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-muted-foreground">
                  {currencySymbol()}
                </span>
                <Input
                  id="goal-saved"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0"
                  className="h-10 pl-7 tabular"
                  {...form.register("saved_amount")}
                />
              </div>
              {errors.saved_amount && (
                <p className="mt-1 text-[11px] text-destructive">{errors.saved_amount.message}</p>
              )}
            </div>
          </div>

          <div>
            <Label htmlFor="goal-deadline" className="text-[11px] text-muted-foreground">
              Deadline (optional)
            </Label>
            <Input
              id="goal-deadline"
              type="date"
              className="mt-1.5 h-10"
              {...form.register("deadline")}
            />
            <p className="tabular mt-1.5 text-[10.5px] text-muted-foreground">
              {target > 0
                ? `${Math.round(percent)}% funded · ${saved >= target ? "target reached" : `${formatMoney(roundMoney(target - saved))} left`}`
                : "Progress appears once a target is set."}
            </p>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Button type="submit" className="flex-1" disabled={pending}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              {isEditing ? "Save changes" : "Create goal"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              disabled={pending}
            >
              Cancel
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
