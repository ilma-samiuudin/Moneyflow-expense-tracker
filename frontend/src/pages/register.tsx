import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { LoaderCircle } from "lucide-react"
import { AuthShell } from "@/components/auth/auth-shell"
import { PasswordField } from "@/components/auth/password-field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { apiErrorMessage, authApi } from "@/lib/api"
import { useAuthStore } from "@/store/auth"

const schema = z
  .object({
    name: z.string().min(2, "Name must be at least 2 characters"),
    email: z.string().min(1, "Enter your email").email("Enter a valid email"),
    password: z
      .string()
      .min(8, "Use at least 8 characters")
      .max(72, "Use 72 characters or fewer"),
    confirm: z.string().min(8, "Re-enter your password"),
  })
  .refine((values) => values.password === values.confirm, {
    path: ["confirm"],
    message: "Passwords do not match",
  })

type Values = z.infer<typeof schema>

export function RegisterPage() {
  const navigate = useNavigate()
  const setSession = useAuthStore((state) => state.setSession)
  const [error, setError] = useState<string | null>(null)

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", password: "", confirm: "" },
  })

  const submit = form.handleSubmit(async (values) => {
    setError(null)
    try {
      await authApi.register(values.name, values.email, values.password)
      const token = await authApi.login(values.email, values.password)
      useAuthStore.setState({ token: token.access_token })
      const user = await authApi.me()
      setSession(token.access_token, user)
      navigate("/", { replace: true })
    } catch (caught) {
      setError(apiErrorMessage(caught, "Registration failed"))
    }
  })

  const pending = form.formState.isSubmitting

  return (
    <AuthShell heading="Create account" description="Default categories are added for you after sign up.">
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <div>
          <Label htmlFor="name" className="text-[13px] font-medium text-muted-foreground">
            Name
          </Label>
          <Input
            id="name"
            autoComplete="name"
            aria-invalid={Boolean(form.formState.errors.name)}
            className="mt-1.5 h-11 text-base md:text-sm"
            {...form.register("name")}
          />
          <p className="mt-1 min-h-[1.125rem] text-[13px] text-destructive" role="alert">
            {form.formState.errors.name?.message ?? ""}
          </p>
        </div>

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
          autoComplete="new-password"
          error={form.formState.errors.password?.message}
          {...form.register("password")}
        />

        <PasswordField
          id="confirm"
          label="Confirm password"
          autoComplete="new-password"
          error={form.formState.errors.confirm?.message}
          {...form.register("confirm")}
        />

        <p className="-mt-1 text-[12.5px] text-muted-foreground">
          Password needs at least 8 characters.
        </p>

        {error ? (
          <p className="rounded-lg bg-destructive/10 px-3 py-2 text-[13px] text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        <Button type="submit" className="h-11 w-full" disabled={pending}>
          {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
          {pending ? "Creating account…" : "Create account"}
        </Button>

        <p className="flex flex-wrap items-center justify-center gap-x-1 text-[13px] text-muted-foreground">
          <span>Already have an account?</span>
          <Link
            to="/login"
            className="inline-flex min-h-11 items-center px-1 font-medium text-foreground underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  )
}
