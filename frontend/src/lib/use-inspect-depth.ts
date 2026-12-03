import { useCallback, useEffect, useRef } from "react"
import gsap from "gsap"

const HOVER_INTENT_MS = 80
const DEFAULT_MAX_TILT = 0.45

function supportsPointerDepth() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false
  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) return true
  // Some desktop environments report coarse pointers; only opt in when no touch exists.
  return navigator.maxTouchPoints === 0 && window.innerWidth >= 768
}

/**
 * Inspection depth: a panel turns dimensional only while the pointer is genuinely on it.
 * Adds a single shine sweep, an edge light that follows the pointer, and a small lift.
 * Disabled for touch input and reduced-motion users. Interactive children keep working:
 * focusing a field settles the surface flat so typing never happens on a tilted plane.
 *
 * Returns a callback ref, so panels that mount after data loads still get wired up.
 */
export function useInspectDepth<T extends HTMLElement>(maxTilt = DEFAULT_MAX_TILT) {
  const teardown = useRef<(() => void) | null>(null)

  const attach = useCallback(
    (element: T | null) => {
      teardown.current?.()
      teardown.current = null
      if (!element || !supportsPointerDepth()) return

      gsap.set(element, { transformPerspective: 1100, transformStyle: "preserve-3d" })

      const rotateX = gsap.quickTo(element, "rotationX", { duration: 0.4, ease: "power2.out" })
      const rotateY = gsap.quickTo(element, "rotationY", { duration: 0.4, ease: "power2.out" })
      const lift = gsap.quickTo(element, "y", { duration: 0.28, ease: "power2.out" })

      let intentTimer: number | undefined

      const clearIntent = () => {
        if (intentTimer !== undefined) window.clearTimeout(intentTimer)
        intentTimer = undefined
      }

      const handleEnter = (event: PointerEvent) => {
        if (event.pointerType !== "mouse") return
        clearIntent()
        intentTimer = window.setTimeout(() => {
          element.dataset.inspecting = "true"
        }, HOVER_INTENT_MS)
        lift(-2)
      }

      const handleMove = (event: PointerEvent) => {
        if (event.pointerType !== "mouse") return
        const rect = element.getBoundingClientRect()
        if (!rect.width || !rect.height) return
        const x = (event.clientX - rect.left) / rect.width
        const y = (event.clientY - rect.top) / rect.height
        rotateX(-(y - 0.5) * maxTilt * 2)
        rotateY((x - 0.5) * maxTilt * 2)
        element.style.setProperty("--mx", `${(x * 100).toFixed(2)}%`)
        element.style.setProperty("--my", `${(y * 100).toFixed(2)}%`)
      }

      const handleLeave = () => {
        clearIntent()
        delete element.dataset.inspecting
        rotateX(0)
        rotateY(0)
        lift(0)
      }

      const settle = () => {
        clearIntent()
        delete element.dataset.inspecting
        rotateX(0)
        rotateY(0)
      }

      element.addEventListener("pointerenter", handleEnter)
      element.addEventListener("pointermove", handleMove)
      element.addEventListener("pointerleave", handleLeave)
      element.addEventListener("focusin", settle)

      teardown.current = () => {
        clearIntent()
        element.removeEventListener("pointerenter", handleEnter)
        element.removeEventListener("pointermove", handleMove)
        element.removeEventListener("pointerleave", handleLeave)
        element.removeEventListener("focusin", settle)
        gsap.killTweensOf(element)
        element.style.removeProperty("transform")
        element.style.removeProperty("--mx")
        element.style.removeProperty("--my")
        delete element.dataset.inspecting
      }
    },
    [maxTilt],
  )

  useEffect(() => () => {
    teardown.current?.()
    teardown.current = null
  }, [])

  return attach
}
