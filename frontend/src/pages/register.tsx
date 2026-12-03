import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BrandMark } from "@/components/brand-mark"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { apiErrorMessage, authApi } from "@/lib/api"
import { useAuthStore } from "@/store/auth"
import { useInspectDepth } from "@/lib/use-inspect-depth"

const schema = z
  .object({
    name: z.string().min(2, "Name must be at least 2 characters"),
    email: z.string().min(1, "Enter your email").email("Enter a valid email"),
    password: z.string().min(6, "Password must be at least 6 characters"),
    confirm: z.string().min(6, "Re-enter your password"),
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
  const cardRef = useInspectDepth<HTMLDivElement>(0.35)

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

  return (
    <div className="flex min-h-svh items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-[420px]">
        <div className="mb-6 flex items-center gap-2.5 px-1">
          <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-primary to-[color-mix(in_oklab,var(--mint)_80%,var(--primary))] text-primary-foreground">
            <BrandMark />
          </span>
          <div className="leading-tight">
            <p className="font-heading text-[14px] font-semibold tracking-tight">MoneyFlow</p>
            <p className="text-[11.5px] text-muted-foreground">Personal Finance</p>
          </div>
        </div>

        <div ref={cardRef} className="glass-card inspect-depth p-6">
          <h1 className="font-heading text-[19px] font-semibold tracking-tight">Create account</h1>
          <p className="mt-1 text-[12.5px] text-muted-foreground">
            Default categories are added for you after sign up.
          </p>

          <form onSubmit={submit} className="mt-5 flex flex-col gap-4">
            <div>
              <Label htmlFor="name" className="text-[11px] text-muted-foreground">
                Name
              </Label>
              <Input id="name" className="mt-1.5 h-10" {...form.register("name")} />
              {form.formState.errors.name && (
                <p className="mt-1 text-[11px] text-destructive">
                  {form.formState.errors.name.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="email" className="text-[11px] text-muted-foreground">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                className="mt-1.5 h-10"
                {...form.register("email")}
              />
              {form.formState.errors.email && (
                <p className="mt-1 text-[11px] text-destructive">
                  {form.formState.errors.email.message}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="password" className="text-[11px] text-muted-foreground">
                  Password
                </Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  className="mt-1.5 h-10"
                  {...form.register("password")}
                />
                {form.formState.errors.password && (
                  <p className="mt-1 text-[11px] text-destructive">
                    {form.formState.errors.password.message}
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="confirm" className="text-[11px] text-muted-foreground">
                  Confirm
                </Label>
                <Input
                  id="confirm"
                  type="password"
                  autoComplete="new-password"
                  className="mt-1.5 h-10"
                  {...form.register("confirm")}
                />
                {form.formState.errors.confirm && (
                  <p className="mt-1 text-[11px] text-destructive">
                    {form.formState.errors.confirm.message}
                  </p>
                )}
              </div>
            </div>

            {error && <p className="text-[12px] text-destructive">{error}</p>}

            <Button type="submit" className="mt-1" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting && <Loader2 className="size-4 animate-spin" />}
              Create account
            </Button>
          </form>

          <p className="mt-4 text-center text-[12px] text-muted-foreground">
            Already have an account?{" "}
            <Link to="/login" className="text-foreground underline-offset-4 hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
