import { Component, type ErrorInfo, type ReactNode } from "react"
import { RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"

type Props = { children: ReactNode }
type State = { error: Error | null }

/**
 * Last line of defence: if a render throws, the app shows a recovery card with
 * the error kept for the console, instead of a blank white page. Data is never
 * touched here — the session is intact, the user just retries or reloads.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Unhandled UI error:", error, info.componentStack)
  }

  private reset = () => this.setState({ error: null })

  private reload = () => window.location.reload()

  render() {
    const { error } = this.state
    if (!error) return this.props.children

    return (
      <div className="flex min-h-svh items-center justify-center bg-background px-4 py-10">
        <div className="glass-card w-full max-w-[460px] p-5">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
            MoneyFlow
          </p>
          <h1 className="mt-2 font-heading text-[19px] font-semibold leading-tight">
            This screen could not be drawn
          </h1>
          <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
            Your data is safe and nothing was saved twice. Try the screen again, or
            reload the app if it keeps happening.
          </p>
          {error.message ? (
            <p className="tabular mt-3 max-h-24 overflow-auto rounded-lg border border-border/60 bg-secondary/50 px-3 py-2 text-[11px] text-muted-foreground">
              {error.message}
            </p>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" onClick={this.reset} className="gap-1.5">
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Try again
            </Button>
            <Button size="sm" variant="secondary" onClick={this.reload}>
              Reload app
            </Button>
          </div>
        </div>
      </div>
    )
  }
}
