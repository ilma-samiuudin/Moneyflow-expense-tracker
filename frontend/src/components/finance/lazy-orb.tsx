import { Suspense, lazy } from "react"

const Orb = lazy(() =>
  import("@/components/finance/orb").then((module) => ({ default: module.GlassOrb })),
)

export function GlassOrb({ className }: { className?: string }) {
  return (
    <Suspense fallback={<div className={className} aria-hidden="true" />}>
      <Orb className={className} />
    </Suspense>
  )
}
