import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { ArrowRight, LoaderCircle } from "lucide-react"
import { AuthShell } from "@/components/auth/auth-shell"
import { PasswordField } from "@/components/auth/password-field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { apiErrorMessage, authApi } from "@/lib/api"
import { useAuthStore } from "@/store/auth"

const schema = z.object({
  email: z.string().min(1, "Enter your email").email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
})

type Values = z.infer<typeof schema>

export function LoginPage() {
  const navigate = useNavigate()
  const setSession = useAuthStore((state) => state.setSession)
  const [error, setError] = useState<string | null>(null)

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  })

  const submit = form.handleSubmit(async (values) => {
    setError(null)
    try {
      const token = await authApi.login(values.email, values.password)
      useAuthStore.setState({ token: token.access_token })
      const user = await authApi.me()
      setSession(token.access_token, user)
      navigate("/", { replace: true })
    } catch (caught) {
      setError(apiErrorMessage(caught, "Login failed"))
    }
  })

  const pending = form.formState.isSubmitting

  return (
    <AuthShell heading="Sign in" description="Use your email to reach your dashboard.">
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <div>
          <Label htmlFor="email" className="text-[13px] font-medium text-muted-foreground">
            Email
          </Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            aria-invalid={Boolean(form.formState.errors.email)}
            className="mt-1.5 h-11 text-base md:text-sm"
            {...form.register("email")}
          />
          <p className="mt-1 min-h-[1.125rem] text-[13px] text-destructive" role="alert">
            {form.formState.errors.email?.message ?? ""}
          </p>
        </div>

        <PasswordField
          id="password"
          label="Password"
          autoComplete="current-password"
          error={form.formState.errors.password?.message}
          {...form.register("password")}
        />

        {error ? (
          <p className="rounded-lg bg-destructive/10 px-3 py-2 text-[13px] text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        <Button type="submit" className="auth-primary-button h-11 w-full" disabled={pending}>
          {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
          <span>{pending ? "Signing in…" : "Sign in"}</span>
          {!pending ? <ArrowRight className="auth-button-arrow size-4" aria-hidden="true" /> : null}
        </Button>

        <div className="auth-switch">
          <span className="auth-switch-copy">New to MoneyFlow?</span>
          <Link
            to="/register"
            className="auth-switch-link"
          >
            <span>Create account</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </form>
    </AuthShell>
  )
}
