import { useState } from "react"
import { Eye, EyeOff } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

/** Password input with a 44px show/hide control and a reserved error line. */
export function PasswordField({
  id,
  label,
  error,
  autoComplete = "current-password",
  className,
  ...props
}: {
  id: string
  label: string
  error?: string
  autoComplete?: string
} & Omit<React.ComponentProps<"input">, "id" | "type" | "autoComplete">) {
  const [visible, setVisible] = useState(false)

  return (
    <div className={className}>
      <Label htmlFor={id} className="text-[13px] font-medium text-muted-foreground">
        {label}
      </Label>
      <div className="relative mt-1.5">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
          className="h-11 pr-12 text-base md:text-sm"
          {...props}
        />
        <button
          type="button"
          className="password-toggle"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
        >
          {visible ? (
            <EyeOff className="size-4" aria-hidden="true" />
          ) : (
            <Eye className="size-4" aria-hidden="true" />
          )}
        </button>
      </div>
      <p className="mt-1 min-h-[1.125rem] text-[13px] text-destructive" role="alert">
        {error ?? ""}
      </p>
    </div>
  )
}
